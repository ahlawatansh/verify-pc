import { useEffect, useRef } from 'react';
import {
  Volume2,
  Mic,
  Camera,
  Monitor,
  Keyboard,
  Cpu,
  AlertTriangle,
  Maximize2,
  MousePointer2,
  HardDrive,
  Gauge,
  Check,
} from 'lucide-react';
import type { StagePhase } from '../lib/autoCheck';

interface LiveStageProps {
  phase: StagePhase;
  label: string;
  detail: string;
}

const KEY_ROWS: Array<Array<{ code: string; label: string; wide?: boolean }>> = [
  [
    { code: 'KeyQ', label: 'Q' },
    { code: 'KeyW', label: 'W' },
    { code: 'KeyE', label: 'E' },
    { code: 'KeyR', label: 'R' },
    { code: 'KeyT', label: 'T' },
    { code: 'KeyY', label: 'Y' },
    { code: 'KeyU', label: 'U' },
    { code: 'KeyI', label: 'I' },
    { code: 'KeyO', label: 'O' },
    { code: 'KeyP', label: 'P' },
  ],
  [
    { code: 'KeyA', label: 'A' },
    { code: 'KeyS', label: 'S' },
    { code: 'KeyD', label: 'D' },
    { code: 'KeyF', label: 'F' },
    { code: 'KeyG', label: 'G' },
    { code: 'KeyH', label: 'H' },
    { code: 'KeyJ', label: 'J' },
    { code: 'KeyK', label: 'K' },
    { code: 'KeyL', label: 'L' },
  ],
  [
    { code: 'KeyZ', label: 'Z' },
    { code: 'KeyX', label: 'X' },
    { code: 'KeyC', label: 'C' },
    { code: 'KeyV', label: 'V' },
    { code: 'KeyB', label: 'B' },
    { code: 'KeyN', label: 'N' },
    { code: 'KeyM', label: 'M' },
  ],
  [{ code: 'Space', label: 'Space', wide: true }],
];

export function LiveStage({ phase, label, detail }: LiveStageProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (phase.kind === 'camera' && videoRef.current) {
      videoRef.current.srcObject = phase.stream;
      if (phase.stream) {
        videoRef.current.play().catch(() => {});
      }
    }
  }, [phase]);

  if (phase.kind === 'idle') return null;

  return (
    <div className="w-full max-w-2xl mx-auto space-y-7">
      <div className="text-center space-y-2">
        <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
          {label}
        </h2>
        <p className="text-sm text-zinc-400 max-w-lg mx-auto">{detail}</p>
      </div>

      {/* 1. Network Ping Wave */}
      {phase.kind === 'network' && (
        <div className="flex items-end gap-3 h-36 px-2">
          {Array.from({ length: phase.total }).map((_, idx) => {
            const sample = phase.samples[idx];
            const h =
              sample !== undefined ? Math.max(24, Math.min(100, sample * 0.85)) : 12;
            return (
              <div
                key={idx}
                className="flex-1 flex flex-col items-center justify-end h-full gap-2"
              >
                <div
                  className={`w-full max-w-[72px] rounded-xl transition-all duration-300 ${
                    sample !== undefined
                      ? 'bg-gradient-to-t from-blue-600 to-blue-400 shadow-[0_0_24px_rgba(59,130,246,0.45)]'
                      : 'bg-white/8'
                  }`}
                  style={{ height: `${h}%` }}
                />
                <span className="text-xs font-medium tabular-nums text-zinc-300">
                  {sample !== undefined ? `${sample} ms` : '…'}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* 2. Display Refresh Rate + Pixel Sweep */}
      {phase.kind === 'screen' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs px-1">
            <span className="font-semibold text-blue-300 tabular-nums">
              {phase.refreshHz !== null
                ? `Measured Panel: ${phase.refreshHz} Hz`
                : 'Measuring refresh rate…'}
            </span>
            <button
              type="button"
              onClick={() => document.documentElement.requestFullscreen?.().catch(() => {})}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.06] px-2.5 py-1 text-zinc-300 hover:bg-white/[0.12] hover:text-white transition cursor-pointer"
            >
              <Maximize2 className="h-3 w-3" /> Fullscreen
            </button>
          </div>
          <div
            className="relative h-40 w-full overflow-hidden rounded-2xl transition-colors duration-500 flex items-center justify-center shadow-[0_16px_50px_-12px_rgba(0,0,0,0.65)]"
            style={{ backgroundColor: phase.colorHex }}
          >
            <div className="relative rounded-full bg-black/65 backdrop-blur-md px-5 py-2 text-sm font-semibold text-white flex items-center gap-2 tabular-nums">
              <Monitor className="h-4 w-4 text-blue-300" />
              {phase.colorName} ({phase.step}/{phase.total})
            </div>
          </div>
          <div className="grid grid-cols-6 gap-1.5">
            {['#020617', '#dc2626', '#16a34a', '#2563eb', '#64748b', '#f8fafc'].map(
              (hex, i) => (
                <div
                  key={hex}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    i < phase.step ? 'opacity-100 ring-1 ring-white/40' : 'opacity-25'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ),
            )}
          </div>
        </div>
      )}

      {/* 3 & 4. Combined Speakers + Sweep + Centered Live Microphone FFT */}
      {phase.kind === 'audio' && (() => {
        const leftActive =
          phase.channel === 'left' ||
          phase.channel === 'stereo' ||
          phase.channel === 'sweep';
        const rightActive =
          phase.channel === 'right' ||
          phase.channel === 'stereo' ||
          phase.channel === 'sweep';
        const noSignal = phase.micActive && !phase.micDetectedTone;
        return (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <div
              className={`rounded-2xl p-5 transition-all duration-300 ${
                leftActive
                  ? noSignal
                    ? 'bg-rose-500/16 shadow-[0_0_32px_-8px_rgba(244,63,94,0.48)]'
                    : 'bg-blue-500/18 shadow-[0_0_32px_-8px_rgba(59,130,246,0.55)]'
                  : 'bg-white/[0.03] opacity-40'
              }`}
            >
              <div className="flex items-center justify-between mb-4">
                <span className="inline-flex items-center gap-2 text-sm font-semibold text-white">
                  <Volume2
                    className={`h-4 w-4 ${leftActive && noSignal ? 'text-rose-400' : 'text-blue-400'}`}
                  />{' '}
                  Left Speaker
                </span>
                <span
                  className={`text-xs font-medium ${leftActive && noSignal ? 'text-rose-300' : 'text-blue-300'}`}
                >
                  {phase.channel === 'sweep'
                    ? 'Sweep'
                    : leftActive
                      ? noSignal
                        ? 'No signal'
                        : 'Playing'
                      : 'Standby'}
                </span>
              </div>
              <div className="flex items-end justify-center gap-1.5 h-14">
                {Array.from({ length: 14 }).map((_, i) => (
                  <span
                    key={i}
                    className={`w-1.5 rounded-full transition-all ${
                      leftActive
                        ? noSignal
                          ? 'bg-gradient-to-t from-rose-600 to-rose-300 animate-eq'
                          : 'bg-gradient-to-t from-blue-600 to-blue-300 animate-eq'
                        : 'bg-white/10 h-2'
                    }`}
                    style={{
                      height: leftActive ? '100%' : '18%',
                      animationDelay: leftActive ? `${(i % 5) * 0.09}s` : undefined,
                      animationDuration: leftActive ? `${0.48 + (i % 4) * 0.1}s` : undefined,
                    }}
                  />
                ))}
              </div>
            </div>

            <div
              className={`rounded-2xl p-5 transition-all duration-300 ${
                rightActive
                  ? noSignal
                    ? 'bg-rose-500/16 shadow-[0_0_32px_-8px_rgba(244,63,94,0.48)]'
                    : 'bg-blue-500/18 shadow-[0_0_32px_-8px_rgba(59,130,246,0.55)]'
                  : 'bg-white/[0.03] opacity-40'
              }`}
            >
              <div className="flex items-center justify-between mb-4">
                <span className="inline-flex items-center gap-2 text-sm font-semibold text-white">
                  <Volume2
                    className={`h-4 w-4 ${rightActive && noSignal ? 'text-rose-400' : 'text-blue-400'}`}
                  />{' '}
                  Right Speaker
                </span>
                <span
                  className={`text-xs font-medium ${rightActive && noSignal ? 'text-rose-300' : 'text-blue-300'}`}
                >
                  {phase.channel === 'sweep'
                    ? 'Sweep'
                    : rightActive
                      ? noSignal
                        ? 'No signal'
                        : 'Playing'
                      : 'Standby'}
                </span>
              </div>
              <div className="flex items-end justify-center gap-1.5 h-14">
                {Array.from({ length: 14 }).map((_, i) => (
                  <span
                    key={i}
                    className={`w-1.5 rounded-full transition-all ${
                      rightActive
                        ? noSignal
                          ? 'bg-gradient-to-t from-rose-600 to-rose-300 animate-eq'
                          : 'bg-gradient-to-t from-blue-600 to-blue-300 animate-eq'
                        : 'bg-white/10 h-2'
                    }`}
                    style={{
                      height: rightActive ? '100%' : '18%',
                      animationDelay: rightActive ? `${(i % 5) * 0.09}s` : undefined,
                      animationDuration: rightActive ? `${0.48 + (i % 4) * 0.1}s` : undefined,
                    }}
                  />
                ))}
              </div>
            </div>
          </div>

          <div
            className={`space-y-3 rounded-2xl p-4 transition-colors duration-300 ${
              noSignal ? 'bg-rose-500/[0.08]' : 'bg-transparent'
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors ${
                    noSignal
                      ? 'bg-rose-500/25 text-rose-300'
                      : phase.micDetectedTone
                        ? 'bg-blue-500/35 text-blue-100'
                        : 'bg-blue-500/20 text-blue-300'
                  }`}
                >
                  {phase.micActive && (
                    <span
                      className={`absolute inset-0 rounded-full animate-pulse-ring ${
                        noSignal ? 'bg-rose-400/35' : 'bg-blue-400/40'
                      }`}
                    />
                  )}
                  <Mic className="relative h-4 w-4" />
                </div>
                <span className="text-sm font-medium text-zinc-200 truncate">
                  {phase.micNote}
                </span>
              </div>
              <span
                className={`text-xs font-semibold tabular-nums whitespace-nowrap ${
                  noSignal ? 'text-rose-300' : 'text-blue-300'
                }`}
              >
                {phase.micActive
                  ? `Level ${phase.micLevel}%\u2003Peak ${phase.micPeak}%`
                  : phase.freq}
              </span>
            </div>

            <div className="flex items-center justify-center gap-1 h-16 px-1">
              {phase.micBands.map((amp, i) => (
                <span
                  key={i}
                  className={`w-2 rounded-full transition-all duration-75 ${
                    phase.micActive
                      ? noSignal
                        ? 'bg-rose-500/45'
                        : amp > 40
                          ? 'bg-gradient-to-b from-blue-200 via-blue-400 to-blue-600 shadow-[0_0_12px_rgba(96,165,250,0.65)]'
                          : 'bg-blue-500/45'
                      : 'bg-white/10'
                  }`}
                  style={{ height: `${Math.max(12, amp)}%` }}
                />
              ))}
            </div>
          </div>
        </div>
        );
      })()}

      {/* Dedicated Fallback Microphone Check (isolates Speaker vs Mic fault) */}
      {phase.kind === 'micOnly' && (
        <div
          className={`space-y-5 max-w-xl mx-auto rounded-2xl p-5 transition-colors duration-300 ${
            phase.heard ? 'bg-blue-500/10' : 'bg-rose-500/10'
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                  phase.heard
                    ? 'bg-blue-500/35 text-blue-100'
                    : 'bg-rose-500/25 text-rose-300'
                }`}
              >
                <span
                  className={`absolute inset-0 rounded-full animate-pulse-ring ${
                    phase.heard ? 'bg-blue-400/35' : 'bg-rose-400/35'
                  }`}
                />
                <Mic className="relative h-4 w-4" />
              </div>
              <span className="text-sm font-medium text-zinc-200 truncate">
                {phase.heard
                  ? `Voice detected on ${phase.micLabel}`
                  : 'Say "Hello" or clap loudly…'}
              </span>
            </div>
            <span
              className={`text-xs font-semibold tabular-nums whitespace-nowrap ${
                phase.heard ? 'text-blue-300' : 'text-rose-300'
              }`}
            >
              {phase.secondsLeft}s left{'\u2003'}Peak {phase.micPeak}%
            </span>
          </div>

          <div className="flex items-center justify-center gap-1 h-20 px-1">
            {phase.micBands.map((amp, i) => (
              <span
                key={i}
                className={`w-2 rounded-full transition-all duration-75 ${
                  phase.heard
                    ? amp > 38
                      ? 'bg-gradient-to-b from-blue-200 via-blue-400 to-blue-600 shadow-[0_0_12px_rgba(96,165,250,0.65)]'
                      : 'bg-blue-500/45'
                    : 'bg-gradient-to-b from-rose-300 to-rose-600/60'
                }`}
                style={{ height: `${Math.max(12, amp)}%` }}
              />
            ))}
          </div>
        </div>
      )}

      {/* 5. Live Camera Preview */}
      {phase.kind === 'camera' && (
        <div
          className={`relative overflow-hidden rounded-2xl bg-[#050811] aspect-video max-h-72 w-full mx-auto flex items-center justify-center shadow-[0_16px_50px_-12px_rgba(0,0,0,0.7)] ${
            phase.blocked ? 'ring-2 ring-rose-500/60' : ''
          }`}
        >
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={`h-full w-full object-cover -scale-x-100 ${phase.stream ? 'opacity-100' : 'opacity-0'}`}
          />
          <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-blue-400/35 to-transparent animate-scan" />
          <div className="absolute bottom-3 left-3 inline-flex items-center gap-2 rounded-full bg-black/70 backdrop-blur-md px-3.5 py-1.5 text-xs font-medium text-white tabular-nums">
            <Camera className="h-3.5 w-3.5 text-blue-400" />
            {phase.resolution}
            {phase.brightness !== null ? `\u2003${phase.brightness}% light` : ''}
          </div>
          {phase.blocked && (
            <div className="absolute top-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-rose-500/90 px-3 py-1 text-xs font-semibold text-white">
              <AlertTriangle className="h-3.5 w-3.5" /> Lens blocked / dark
            </div>
          )}
        </div>
      )}

      {/* 6. Real Interactive 27-Key Keyboard Verification */}
      {phase.kind === 'keyboard' && (
        <div className="space-y-6">
          <div className="flex items-center justify-center gap-2.5 text-xs font-semibold text-blue-300 tabular-nums">
            <Keyboard className="h-4 w-4" />
            {phase.pressedCodes.length}/{phase.totalKeys} pressed{'\u2003'}Press selected key
          </div>

          <div className="space-y-2">
            {KEY_ROWS.map((row, rIdx) => (
              <div key={rIdx} className="flex justify-center gap-1.5">
                {row.map((k) => {
                  const isPressed = phase.pressedCodes.includes(k.code);
                  const isTarget = !isPressed && phase.targetKey === k.code;
                  return (
                    <div
                      key={k.code}
                      className={`flex h-11 items-center justify-center rounded-xl text-xs font-semibold transition-all duration-150 ${
                        k.wide ? 'w-56' : 'w-10 sm:w-12'
                      } ${
                        isPressed
                          ? 'bg-blue-500 text-white shadow-[0_0_20px_-2px_rgba(59,130,246,0.8)]'
                          : isTarget
                            ? 'bg-blue-400/20 text-blue-200 ring-1 ring-blue-300/60 animate-pulse'
                            : 'bg-white/[0.04] text-zinc-500'
                      }`}
                    >
                      {k.label}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          <div className="flex justify-center pt-1">
            <button
              type="button"
              onClick={() => phase.onFinish(true)}
              className="rounded-xl bg-rose-500/12 px-4 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/22 transition cursor-pointer"
            >
              Mark issue
            </button>
          </div>
        </div>
      )}

      {/* 7. Real Interactive Trackpad & Mouse Pad */}
      {phase.kind === 'trackpad' && (
        <div className="space-y-4">
          <div
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const x = ((e.clientX - rect.left) / rect.width) * 100;
              const y = ((e.clientY - rect.top) / rect.height) * 100;
              phase.onUpdate({}, { x, y });
            }}
            onClick={() => phase.onUpdate({ leftClick: true })}
            onDoubleClick={() => phase.onUpdate({ doubleClick: true })}
            onContextMenu={(e) => {
              e.preventDefault();
              phase.onUpdate({ rightClick: true });
            }}
            onWheel={() => phase.onUpdate({ scrolled: true })}
            className="relative h-52 w-full rounded-2xl bg-white/[0.03] border border-white/10 overflow-hidden cursor-crosshair select-none flex items-center justify-center"
          >
            <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
              {phase.state.movedPoints.length > 1 && (
                <polyline
                  fill="none"
                  stroke="#60a5fa"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity="0.85"
                  points={phase.state.movedPoints.map((p) => `${p.x},${p.y}`).join(' ')}
                />
              )}
            </svg>
            <div className="pointer-events-none flex flex-col items-center gap-1.5 text-zinc-400">
              <MousePointer2 className="h-5 w-5 text-blue-400" />
              <span className="text-xs font-medium">
                Move cursor, Left-click, Right-click, Double-click &amp; Scroll here
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            {[
              { label: 'Left Click', ok: phase.state.leftClick },
              { label: 'Right Click', ok: phase.state.rightClick },
              { label: 'Double Click', ok: phase.state.doubleClick },
              { label: 'Scroll Wheel', ok: phase.state.scrolled },
            ].map((item) => (
              <div
                key={item.label}
                className={`rounded-xl px-3 py-2 flex items-center justify-between font-medium transition ${
                  item.ok
                    ? 'bg-blue-500/20 text-blue-200'
                    : 'bg-white/[0.04] text-zinc-500'
                }`}
              >
                <span>{item.label}</span>
                {item.ok && <Check className="h-3.5 w-3.5 text-blue-300" />}
              </div>
            ))}
          </div>

          <div className="flex justify-center pt-1">
            <button
              type="button"
              onClick={() => phase.onFinish(true)}
              className="rounded-xl bg-rose-500/12 px-4 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/22 transition cursor-pointer"
            >
              Mark issue
            </button>
          </div>
        </div>
      )}

      {/* 8. Storage Speed Benchmark */}
      {phase.kind === 'storage' && (
        <div className="flex flex-col items-center gap-5 py-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-500/15 text-blue-400">
            <HardDrive className={`h-7 w-7 ${phase.stage !== 'done' ? 'animate-pulse' : ''}`} />
          </div>
          <div className="grid grid-cols-3 gap-3 w-full max-w-md text-center">
            <div className="rounded-xl bg-white/[0.04] p-3">
              <div className="text-[11px] text-zinc-500">Write (2 MB)</div>
              <div className="mt-1 text-sm font-bold text-white tabular-nums">
                {phase.writeMs !== null ? `${phase.writeMs} ms` : 'Writing…'}
              </div>
            </div>
            <div className="rounded-xl bg-white/[0.04] p-3">
              <div className="text-[11px] text-zinc-500">Read (2 MB)</div>
              <div className="mt-1 text-sm font-bold text-white tabular-nums">
                {phase.readMs !== null ? `${phase.readMs} ms` : phase.stage === 'read' ? 'Reading…' : '—'}
              </div>
            </div>
            <div className="rounded-xl bg-blue-500/15 p-3">
              <div className="text-[11px] text-blue-300">Speed</div>
              <div className="mt-1 text-sm font-bold text-blue-200 tabular-nums">
                {phase.mbps !== null ? `~${phase.mbps} MB/s` : '—'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 9. Live CPU/GPU Stress & Drain Benchmark */}
      {phase.kind === 'stress' && (
        <div className="space-y-5 max-w-lg mx-auto">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span className="inline-flex items-center gap-1.5 font-medium text-blue-300">
                <Gauge className="h-4 w-4" /> Stress Load Progress
              </span>
              <span className="font-semibold text-white tabular-nums">
                {phase.progressPct}%
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-gradient-to-r from-blue-600 to-blue-300 transition-all duration-100"
                style={{ width: `${phase.progressPct}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-2xl bg-white/[0.04] p-4">
              <div className="text-[11px] text-zinc-500">Live FPS</div>
              <div className="mt-1 text-2xl font-bold text-white tabular-nums">
                {phase.fps}
              </div>
            </div>
            <div className="rounded-2xl bg-white/[0.04] p-4">
              <div className="text-[11px] text-zinc-500">Avg / Min FPS</div>
              <div className="mt-1 text-lg font-bold text-blue-300 tabular-nums">
                {phase.avgFps} / {phase.minFps}
              </div>
            </div>
            <div className="rounded-2xl bg-white/[0.04] p-4">
              <div className="text-[11px] text-zinc-500">CPU Ops/s</div>
              <div className="mt-1 text-lg font-bold text-white tabular-nums">
                {(phase.opsPerSec / 1_000_000).toFixed(2)}M
              </div>
            </div>
          </div>

          {phase.batteryStart !== null && (
            <div className="text-center text-xs text-zinc-400 tabular-nums">
              Battery monitor: {phase.batteryStart}% start
              {phase.batteryNow !== null ? ` → ${phase.batteryNow}% now` : ''}
            </div>
          )}
        </div>
      )}

      {/* 10. Auto Hardware Detection */}
      {phase.kind === 'battery' && (
        <div className="flex flex-col items-center text-center gap-4 py-6">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-500/15 text-blue-400">
            <Cpu className="h-7 w-7 animate-pulse" />
          </div>
          <div className="space-y-1.5 max-w-md">
            <div className="text-base font-semibold text-white">
              {phase.stats ? 'Hardware profile detected' : 'Reading system sensors…'}
            </div>
            <div className="text-sm text-zinc-400">
              {phase.stats
                ? `${phase.stats.os}\u2003${phase.stats.browser}\u2003${phase.stats.gpu}\u2003${phase.stats.cpuThreads}`
                : 'CPU threads, memory, WebGL graphics, battery, display & OS.'}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
