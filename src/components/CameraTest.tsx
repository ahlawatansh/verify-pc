import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, FlipHorizontal, Sun, AlertCircle } from 'lucide-react';

interface CameraTestProps {
  onAutoNote?: (note: string) => void;
}

export function CameraTest({ onAutoNote }: CameraTestProps) {
  const [active, setActive] = useState(false);
  const [mirrored, setMirrored] = useState(true);
  const [resolution, setResolution] = useState<string>('');
  const [fps, setFps] = useState<number | null>(null);
  const [brightness, setBrightness] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState('');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const sampleTimerRef = useRef<number | null>(null);

  const stopCamera = useCallback(() => {
    if (sampleTimerRef.current) {
      window.clearInterval(sampleTimerRef.current);
      sampleTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setActive(false);
    setBrightness(null);
  }, []);

  useEffect(() => stopCamera, [stopCamera]);

  const startCamera = async (overrideDeviceId?: string) => {
    setError(null);
    stopCamera();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: overrideDeviceId
          ? { deviceId: { exact: overrideDeviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
          : { width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      streamRef.current = stream;

      const track = stream.getVideoTracks()[0];
      const settings = track?.getSettings();
      if (settings?.width && settings?.height) {
        const res = `${settings.width}×${settings.height}`;
        setResolution(res);
        setFps(settings.frameRate ? Math.round(settings.frameRate) : null);
        onAutoNote?.(`${res}${settings.frameRate ? ` @ ${Math.round(settings.frameRate)}fps` : ''}`);
      }

      const allDevices = await navigator.mediaDevices.enumerateDevices();
      const cams = allDevices.filter((d) => d.kind === 'videoinput');
      setDevices(cams);
      if (!overrideDeviceId && settings?.deviceId) {
        setSelectedDeviceId(settings.deviceId);
      }

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setActive(true);

      // Periodic lighting check using a tiny offscreen canvas
      const probe = document.createElement('canvas');
      probe.width = 64;
      probe.height = 36;
      const pCtx = probe.getContext('2d', { willReadFrequently: true });

      sampleTimerRef.current = window.setInterval(() => {
        const v = videoRef.current;
        if (!v || !pCtx || v.readyState < 2) return;
        pCtx.drawImage(v, 0, 0, probe.width, probe.height);
        const { data } = pCtx.getImageData(0, 0, probe.width, probe.height);
        let lum = 0;
        for (let i = 0; i < data.length; i += 4) {
          lum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        }
        const avg = Math.round((lum / (data.length / 4) / 255) * 100);
        setBrightness(avg);
        if (v.videoWidth && v.videoHeight) {
          setResolution(`${v.videoWidth}×${v.videoHeight}`);
        }
      }, 600);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Camera access was denied or unavailable.';
      setError(
        msg.toLowerCase().includes('denied') || msg.toLowerCase().includes('permission')
          ? 'Permission denied. Allow camera access in your browser address bar and try again.'
          : msg,
      );
      setActive(false);
    }
  };

  const lightingLabel =
    brightness === null
      ? '—'
      : brightness < 25
        ? 'Too dark'
        : brightness > 82
          ? 'Overexposed'
          : 'Good lighting';

  const lightingColor =
    brightness === null
      ? 'text-zinc-400'
      : brightness < 25 || brightness > 82
        ? 'text-amber-400'
        : 'text-blue-300';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2.5">
        {!active ? (
          <button
            type="button"
            onClick={() => startCamera(selectedDeviceId || undefined)}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-500 to-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 hover:brightness-110 transition cursor-pointer"
          >
            <Camera className="h-4 w-4" />
            Start Camera Test
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={stopCamera}
              className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-zinc-200 hover:bg-white/10 transition cursor-pointer"
            >
              <CameraOff className="h-4 w-4" />
              Stop Camera
            </button>
            <button
              type="button"
              onClick={() => setMirrored((m) => !m)}
              className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition cursor-pointer ${
                mirrored
                  ? 'border-blue-400/40 bg-blue-500/15 text-blue-200'
                  : 'border-white/10 bg-white/5 text-zinc-300'
              }`}
            >
              <FlipHorizontal className="h-4 w-4" />
              Mirror
            </button>
          </>
        )}

        {devices.length > 1 && (
          <select
            value={selectedDeviceId}
            onChange={(e) => {
              const id = e.target.value;
              setSelectedDeviceId(id);
              if (active) startCamera(id);
            }}
            className="rounded-xl border border-white/10 bg-[#050811] px-3 py-2 text-xs text-zinc-200 focus:border-blue-400 focus:outline-none"
          >
            {devices.map((d, idx) => (
              <option key={d.deviceId || idx} value={d.deviceId}>
                {d.label || `Camera ${idx + 1}`}
              </option>
            ))}
          </select>
        )}
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-white/10 bg-[#050811] flex items-center justify-center">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className={`h-full w-full object-cover transition-transform ${
            mirrored ? '-scale-x-100' : ''
          } ${active ? 'opacity-100' : 'opacity-0'}`}
        />
        {!active && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-zinc-500">
            <Camera className="h-8 w-8 opacity-60" />
            <p className="text-xs">Camera preview stays 100% local in your browser</p>
          </div>
        )}
      </div>

      {active && (
        <div className="grid grid-cols-3 gap-2.5 text-xs">
          <div className="rounded-xl border border-white/10 bg-[#050811]/80 p-3">
            <div className="text-zinc-500">Resolution</div>
            <div className="mt-0.5 font-semibold tabular-nums text-zinc-100">
              {resolution || '—'}
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#050811]/80 p-3">
            <div className="text-zinc-500">Frame Rate</div>
            <div className="mt-0.5 font-semibold tabular-nums text-zinc-100">
              {fps ? `${fps} fps` : 'Auto'}
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#050811]/80 p-3">
            <div className="flex items-center gap-1 text-zinc-500">
              <Sun className="h-3 w-3" /> Lighting
            </div>
            <div className={`mt-0.5 font-semibold ${lightingColor}`}>
              {lightingLabel} {brightness !== null ? `(${brightness}%)` : ''}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
