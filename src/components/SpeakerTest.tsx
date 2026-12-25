import { useRef, useState } from 'react';
import { Volume2, Radio } from 'lucide-react';

type ToneMode = 'left' | 'right' | 'stereo' | 'sweep';

export function SpeakerTest() {
  const [playing, setPlaying] = useState<ToneMode | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const stopTimerRef = useRef<number | null>(null);

  const stopAudio = () => {
    if (stopTimerRef.current) {
      window.clearTimeout(stopTimerRef.current);
      stopTimerRef.current = null;
    }
    if (ctxRef.current) {
      ctxRef.current.close().catch(() => {});
      ctxRef.current = null;
    }
    setPlaying(null);
  };

  const playTone = (mode: ToneMode) => {
    stopAudio();
    const ctx = new AudioContext();
    ctxRef.current = ctx;
    setPlaying(mode);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const panner = ctx.createStereoPanner();

    osc.connect(gain);
    gain.connect(panner);
    panner.connect(ctx.destination);

    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.22, now + 0.08);

    let duration = 1.4;
    if (mode === 'left') {
      panner.pan.value = -1;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, now);
    } else if (mode === 'right') {
      panner.pan.value = 1;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, now);
    } else if (mode === 'stereo') {
      panner.pan.value = 0;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(392, now);
      osc.frequency.setValueAtTime(523.25, now + 0.45);
      osc.frequency.setValueAtTime(659.25, now + 0.9);
    } else {
      duration = 2.6;
      panner.pan.value = 0;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(80, now);
      osc.frequency.exponentialRampToValueAtTime(4000, now + duration - 0.1);
    }

    gain.gain.setValueAtTime(0.22, now + duration - 0.12);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.start(now);
    osc.stop(now + duration);

    stopTimerRef.current = window.setTimeout(() => {
      stopAudio();
    }, duration * 1000 + 80);
  };

  const buttons: { id: ToneMode; label: string; sub: string }[] = [
    { id: 'left', label: 'Left Channel', sub: '440 Hz · Pan L' },
    { id: 'right', label: 'Right Channel', sub: '523 Hz · Pan R' },
    { id: 'stereo', label: 'Stereo Chime', sub: 'Both speakers' },
    { id: 'sweep', label: 'Frequency Sweep', sub: '80 Hz → 4 kHz' },
  ];

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {buttons.map((b) => {
          const isPlaying = playing === b.id;
          return (
            <button
              key={b.id}
              type="button"
              onClick={() => (isPlaying ? stopAudio() : playTone(b.id))}
              className={`rounded-xl border p-3.5 text-left transition cursor-pointer ${
                isPlaying
                  ? 'border-blue-400/60 bg-blue-500/15 text-blue-100'
                  : 'border-white/10 bg-[#050811]/80 text-zinc-200 hover:border-blue-400/40'
              }`}
            >
              <div className="flex items-center justify-between">
                {b.id === 'sweep' ? (
                  <Radio className={`h-4 w-4 ${isPlaying ? 'animate-pulse text-blue-400' : 'text-zinc-400'}`} />
                ) : (
                  <Volume2 className={`h-4 w-4 ${isPlaying ? 'animate-pulse text-blue-400' : 'text-zinc-400'}`} />
                )}
                {isPlaying && (
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-blue-300">
                    Playing
                  </span>
                )}
              </div>
              <div className="mt-2 text-sm font-semibold">{b.label}</div>
              <div className="text-[11px] text-zinc-500">{b.sub}</div>
            </button>
          );
        })}
      </div>
      <p className="text-xs text-zinc-500">
        Generated live with the Web Audio API — zero audio files downloaded. Listen for crackling or rattling during the frequency sweep.
      </p>
    </div>
  );
}
