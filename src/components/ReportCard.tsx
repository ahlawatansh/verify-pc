import { useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import {
  Download,
  Copy,
  Check,
  X,
  RotateCcw,
  Mic,
  Camera,
  Volume2,
  Wifi,
  Monitor,
  Keyboard,
  BatteryCharging,
} from 'lucide-react';
import { LogoMark } from './LogoMark';
import type { DeviceStats } from '../lib/deviceStats';
import type { CheckId, CheckMeta, ResultsMap } from '../types';

interface ReportCardProps {
  visibleChecks: CheckMeta[];
  results: ResultsMap;
  stats: DeviceStats | null;
  onRerun: () => void;
  onGoHome: () => void;
}

const ICON_MAP: Record<CheckId, React.ReactNode> = {
  mic: <Mic className="h-4 w-4 text-blue-400" />,
  camera: <Camera className="h-4 w-4 text-blue-400" />,
  speaker: <Volume2 className="h-4 w-4 text-blue-400" />,
  network: <Wifi className="h-4 w-4 text-blue-400" />,
  screen: <Monitor className="h-4 w-4 text-blue-400" />,
  keyboard: <Keyboard className="h-4 w-4 text-blue-400" />,
  battery: <BatteryCharging className="h-4 w-4 text-blue-400" />,
};

export function ReportCard({
  visibleChecks,
  results,
  stats,
  onRerun,
  onGoHome,
}: ReportCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [copied, setCopied] = useState(false);

  const passed = visibleChecks.filter((c) => results[c.id].status === 'pass').length;
  const failed = visibleChecks.filter((c) => results[c.id].status === 'fail').length;

  const downloadPng = async () => {
    if (!cardRef.current) return;
    setDownloading(true);
    try {
      const dataUrl = await toPng(cardRef.current, {
        cacheBust: true,
        pixelRatio: 2,
        backgroundColor: '#020308',
      });
      const link = document.createElement('a');
      link.download = 'onetabcheck-report.png';
      link.href = dataUrl;
      link.click();
    } finally {
      setDownloading(false);
    }
  };

  const copySummary = async () => {
    const lines = [
      'OneTabCheck Report',
      `Date: ${new Date().toLocaleDateString()}`,
      `Score: ${passed}/${visibleChecks.length} passed${failed ? `, ${failed} issues` : ''}`,
      ...(stats
        ? [
            '',
            `System: ${stats.os} · ${stats.browser}`,
            `CPU / Memory: ${stats.cpuThreads} · ${stats.ram}`,
            `Graphics: ${stats.gpu}`,
            `Display: ${stats.screen} · ${stats.hdr}`,
            `Battery: ${stats.batteryText}`,
          ]
        : []),
      '',
      ...visibleChecks.map((c) => {
        const s = results[c.id].status;
        const badge = s === 'pass' ? 'OK' : 'ISSUE';
        const note = results[c.id].note ? ` — ${results[c.id].note}` : '';
        return `[${badge}] ${c.title}${note}`;
      }),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="w-full space-y-6">
      <div ref={cardRef} className="space-y-7 py-2">
        {/* Report Title Row — no outer box */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
          <button
            type="button"
            onClick={onGoHome}
            className="flex items-center gap-3.5 text-left hover:opacity-85 transition cursor-pointer"
          >
            <LogoMark size={40} />
            <div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                OneTabCheck Report
              </h1>
              <p className="text-xs sm:text-sm text-zinc-400">
                Full System Diagnostic · {new Date().toLocaleDateString()}
              </p>
            </div>
          </button>

          <div className="flex items-center gap-2 text-sm font-semibold tabular-nums">
            <span className="rounded-xl bg-blue-500/15 px-3.5 py-1.5 text-blue-300">
              {passed}/{visibleChecks.length} Healthy
            </span>
            {failed > 0 && (
              <span className="rounded-xl bg-rose-500/15 px-3.5 py-1.5 text-rose-300">
                {failed} Issue{failed > 1 ? 's' : ''}
              </span>
            )}
          </div>
        </div>

        {/* Auto-detected Hardware Stats */}
        {stats && (
          <div className="space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Detected System Specifications
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
              <div className="rounded-xl bg-white/[0.04] px-3.5 py-3">
                <div className="text-zinc-500">System</div>
                <div className="mt-0.5 font-semibold text-zinc-100 truncate">
                  {stats.os}
                </div>
              </div>
              <div className="rounded-xl bg-white/[0.04] px-3.5 py-3">
                <div className="text-zinc-500">Browser</div>
                <div className="mt-0.5 font-semibold text-zinc-100 truncate">
                  {stats.browser}
                </div>
              </div>
              <div className="rounded-xl bg-white/[0.04] px-3.5 py-3">
                <div className="text-zinc-500">Battery</div>
                <div className="mt-0.5 font-semibold text-zinc-100 truncate tabular-nums">
                  {stats.batteryText}
                </div>
              </div>
              <div className="rounded-xl bg-white/[0.04] px-3.5 py-3">
                <div className="text-zinc-500">CPU / RAM</div>
                <div className="mt-0.5 font-semibold text-zinc-100 truncate tabular-nums">
                  {stats.cpuThreads} · {stats.ram}
                </div>
              </div>
              <div className="rounded-xl bg-white/[0.04] px-3.5 py-3">
                <div className="text-zinc-500">Display</div>
                <div className="mt-0.5 font-semibold text-zinc-100 truncate tabular-nums">
                  {stats.screen}
                </div>
              </div>
              <div className="rounded-xl bg-white/[0.04] px-3.5 py-3">
                <div className="text-zinc-500">Graphics (GPU)</div>
                <div
                  className="mt-0.5 font-semibold text-zinc-100 truncate"
                  title={stats.gpu}
                >
                  {stats.gpu}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* All 7 Automatic Test Results */}
        <div className="space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Diagnostic Breakdown
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {visibleChecks.map((c) => {
              const st = results[c.id].status;
              const note = results[c.id].note;
              const ok = st === 'pass';
              return (
                <div
                  key={c.id}
                  className={`flex items-start justify-between gap-3 rounded-2xl p-4 transition ${
                    ok ? 'bg-blue-500/[0.06]' : 'bg-rose-500/[0.08]'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        ok ? 'bg-blue-500/15' : 'bg-rose-500/15'
                      }`}
                    >
                      {ICON_MAP[c.id]}
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-sm font-semibold text-white">
                        {c.title}
                      </div>
                      <div className="text-xs text-zinc-300 tabular-nums break-words">
                        {note || c.description}
                      </div>
                    </div>
                  </div>
                  {ok ? (
                    <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-blue-500/15 px-2.5 py-1 text-[11px] font-semibold text-blue-300">
                      <Check className="h-3 w-3" /> OK
                    </span>
                  ) : (
                    <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2.5 py-1 text-[11px] font-semibold text-rose-300">
                      <X className="h-3 w-3" /> Issue
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center gap-3 pt-2">
        <button
          type="button"
          onClick={downloadPng}
          disabled={downloading}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-b from-blue-400 via-blue-500 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/30 hover:brightness-110 disabled:opacity-60 transition cursor-pointer"
        >
          <Download className="h-4 w-4" />
          {downloading ? 'Generating PNG…' : 'Download Report PNG'}
        </button>
        <button
          type="button"
          onClick={copySummary}
          className="inline-flex items-center gap-2 rounded-xl bg-white/[0.06] px-5 py-2.5 text-sm font-medium text-zinc-200 hover:bg-white/[0.1] transition cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 text-blue-300" /> Copied Summary
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" /> Copy Summary
            </>
          )}
        </button>
        <button
          type="button"
          onClick={onRerun}
          className="inline-flex items-center gap-2 rounded-xl bg-white/[0.04] px-5 py-2.5 text-sm font-medium text-zinc-300 hover:bg-white/[0.09] hover:text-white transition cursor-pointer"
        >
          <RotateCcw className="h-4 w-4" /> Run Again
        </button>
      </div>
    </div>
  );
}
