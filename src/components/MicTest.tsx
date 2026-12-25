import { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Play, Square, AlertCircle } from 'lucide-react';

interface MicTestProps {
  onAutoNote?: (note: string) => void;
}

export function MicTest({ onAutoNote }: MicTestProps) {
  const [active, setActive] = useState(false);
  const [recording, setRecording] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [deviceLabel, setDeviceLabel] = useState<string>('');
  const [level, setLevel] = useState(0);
  const [peak, setPeak] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');

  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordTimerRef = useRef<number | null>(null);

  const stopMic = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (recordTimerRef.current) {
      window.clearTimeout(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    recorderRef.current = null;
    setRecording(false);

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setActive(false);
    setLevel(0);
  }, []);

  useEffect(() => {
    return () => {
      stopMic();
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [stopMic, audioUrl]);

  const startMic = async (overrideDeviceId?: string) => {
    setError(null);
    stopMic();
    try {
      const constraints: MediaStreamConstraints = {
        audio: overrideDeviceId
          ? { deviceId: { exact: overrideDeviceId } }
          : { echoCancellation: true, noiseSuppression: true },
      };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;

      const track = stream.getAudioTracks()[0];
      const label = track?.label || 'Default Microphone';
      setDeviceLabel(label);
      onAutoNote?.(label);

      const allDevices = await navigator.mediaDevices.enumerateDevices();
      const mics = allDevices.filter((d) => d.kind === 'audioinput');
      setDevices(mics);
      if (!overrideDeviceId && track?.getSettings().deviceId) {
        setSelectedDeviceId(track.getSettings().deviceId || '');
      }

      const audioCtx = new AudioContext();
      audioCtxRef.current = audioCtx;
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      setActive(true);
      setPeak(0);

      const draw = () => {
        if (!canvasRef.current) return;
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        analyser.getByteTimeDomainData(dataArray);
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) {
          const val = (dataArray[i] - 128) / 128;
          sum += val * val;
        }
        const rms = Math.sqrt(sum / dataArray.length);
        const pct = Math.min(100, Math.round(rms * 280));
        setLevel(pct);
        setPeak((prev) => Math.max(prev, pct));

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#050811';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Center guide line
        ctx.strokeStyle = 'rgba(148,163,184,0.22)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, canvas.height / 2);
        ctx.lineTo(canvas.width, canvas.height / 2);
        ctx.stroke();

        // Waveform
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = pct > 88 ? '#fb7185' : '#60a5fa';
        ctx.beginPath();

        const sliceWidth = canvas.width / dataArray.length;
        let x = 0;
        for (let i = 0; i < dataArray.length; i++) {
          const v = dataArray[i] / 128.0;
          const y = (v * canvas.height) / 2;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
          x += sliceWidth;
        }
        ctx.lineTo(canvas.width, canvas.height / 2);
        ctx.stroke();

        rafRef.current = requestAnimationFrame(draw);
      };
      rafRef.current = requestAnimationFrame(draw);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Microphone access was denied or unavailable.';
      setError(
        msg.toLowerCase().includes('denied') || msg.toLowerCase().includes('permission')
          ? 'Permission denied. Allow microphone access in your browser address bar and try again.'
          : msg,
      );
      setActive(false);
    }
  };

  const recordClip = () => {
    if (!streamRef.current || recording) return;
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      setAudioUrl(null);
    }

    const chunks: BlobPart[] = [];
    const recorder = new MediaRecorder(streamRef.current);
    recorderRef.current = recorder;

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
      const url = URL.createObjectURL(blob);
      setAudioUrl(url);
      setRecording(false);
    };

    setRecording(true);
    recorder.start();
    recordTimerRef.current = window.setTimeout(() => {
      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
    }, 3000);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2.5">
        {!active ? (
          <button
            type="button"
            onClick={() => startMic(selectedDeviceId || undefined)}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-500 to-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 hover:brightness-110 transition cursor-pointer"
          >
            <Mic className="h-4 w-4" />
            Start Mic Test
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={stopMic}
              className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-zinc-200 hover:bg-white/10 transition cursor-pointer"
            >
              <MicOff className="h-4 w-4" />
              Stop Mic
            </button>
            <button
              type="button"
              onClick={recordClip}
              disabled={recording}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition cursor-pointer ${
                recording
                  ? 'border border-rose-500/50 bg-rose-500/20 text-rose-300'
                  : 'border border-white/10 bg-white/5 text-zinc-200 hover:border-blue-400/50'
              }`}
            >
              {recording ? (
                <>
                  <Square className="h-3.5 w-3.5 fill-current animate-pulse" />
                  Recording 3s…
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  Record 3s Playback
                </>
              )}
            </button>
          </>
        )}

        {devices.length > 1 && (
          <select
            value={selectedDeviceId}
            onChange={(e) => {
              const id = e.target.value;
              setSelectedDeviceId(id);
              if (active) startMic(id);
            }}
            className="rounded-xl border border-white/10 bg-[#050811] px-3 py-2 text-xs text-zinc-200 focus:border-blue-400 focus:outline-none"
          >
            {devices.map((d, idx) => (
              <option key={d.deviceId || idx} value={d.deviceId}>
                {d.label || `Microphone ${idx + 1}`}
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

      <div className="rounded-xl border border-white/10 bg-[#050811] p-3">
        <canvas
          ref={canvasRef}
          width={640}
          height={96}
          className="h-24 w-full rounded-lg bg-[#050811]"
        />
        <div className="mt-3 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>{active ? deviceLabel : 'Say something after starting to see waveform'}</span>
            <span className="font-semibold tabular-nums text-zinc-200">
              Level {level}% · Peak {peak}%
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className={`h-full transition-all duration-75 ${
                level > 88
                  ? 'bg-rose-500'
                  : level > 65
                    ? 'bg-amber-400'
                    : 'bg-gradient-to-r from-blue-600 to-blue-400'
              }`}
              style={{ width: `${level}%` }}
            />
          </div>
        </div>
      </div>

      {audioUrl && (
        <div className="rounded-xl border border-white/10 bg-[#050811]/80 p-3">
          <p className="mb-2 text-xs font-medium text-zinc-300">
            3-second playback check (verify your voice sounds crisp, no static):
          </p>
          <audio src={audioUrl} controls className="w-full h-9" />
        </div>
      )}
    </div>
  );
}
