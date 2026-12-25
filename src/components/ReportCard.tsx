import { useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import {
  Download,
  Check,
  X,
  RotateCcw,
  Share2,
  ShieldCheck,
  ShieldAlert,
  History,
  Trash2,
  Mic,
  Camera,
  Volume2,
  Wifi,
  Monitor,
  Keyboard,
  MousePointer2,
  HardDrive,
  Gauge,
  BatteryCharging,
} from 'lucide-react';
import { LogoMark } from './LogoMark';
import { ReportQr } from './ReportQr';
import {
  computeBuyScore,
  encodeProofUrl,
  type HistorySnapshot,
  type ReportMeta,
} from '../lib/v2Utils';
import type { DeviceStats } from '../lib/deviceStats';
import type { CheckId, CheckMeta, ResultsMap } from '../types';

interface ReportCardProps {
  visibleChecks: CheckMeta[];
  results: ResultsMap;
  stats: DeviceStats | null;
  meta: ReportMeta | null;
  history: HistorySnapshot[];
  isSharedView?: boolean;
  onRerun: () => void;
  onGoHome: () => void;
  onClearHistory: () => void;
}

const ICON_MAP: Record<CheckId, React.ReactNode> = {
  network: <Wifi className="h-4 w-4" />,
  screen: <Monitor className="h-4 w-4" />,
  speaker: <Volume2 className="h-4 w-4" />,
  mic: <Mic className="h-4 w-4" />,
  camera: <Camera className="h-4 w-4" />,
  keyboard: <Keyboard className="h-4 w-4" />,
  trackpad: <MousePointer2 className="h-4 w-4" />,
  storage: <HardDrive className="h-4 w-4" />,
  stress: <Gauge className="h-4 w-4" />,
  battery: <BatteryCharging className="h-4 w-4" />,
};

export function ReportCard({
  visibleChecks,
  results,
  stats,
  meta,
  history,
  isSharedView = false,
  onRerun,
  onGoHome,
  onClearHistory,
}: ReportCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [shared, setShared] = useState(false);

  const buyScore = computeBuyScore(results);
  const formattedTime = meta
    ? new Date(meta.timestamp).toLocaleString(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : new Date().toLocaleDateString();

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
      link.download = `onetabcheck-report-${buyScore.score}.png`;
      link.href = dataUrl;
      link.click();
    } finally {
      setDownloading(false);
    }
  };

  const proofUrl = encodeProofUrl(results, stats, buyScore.score, meta);

  const shareReport = async () => {
    const url = proofUrl;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `OneTabCheck Report (${buyScore.score}/100)`,
          text: `My device scored ${buyScore.score}/100 on OneTabCheck.`,
          url,
        });
        return;
      } catch {
        // user cancelled or share unavailable — fallback to copy
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setShared(true);
      setTimeout(() => setShared(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div className="w-full space-y-7">
      <div ref={cardRef} className="space-y-7 py-2">
        {/* Report Title + Score/100 Verdict */}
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
                {isSharedView ? 'Shared Proof Snapshot' : 'Full System Diagnostic'}
                {'\u2003'}
                {formattedTime}
              </p>
            </div>
          </button>

          <div className="text-3xl sm:text-4xl font-bold tracking-tight text-white tabular-nums leading-none">
            {buyScore.score}
            <span className="text-base font-medium text-zinc-500">/100</span>
          </div>
        </div>

        {/* Authenticity Seal: Fixed Device ID, Report ID, Public IP, SHA-256 Hash + Designer Blue QR */}
        {meta && (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-white/[0.03] px-4 py-3.5 text-xs">
            <div className="flex-1 min-w-[220px] space-y-2">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-zinc-300 tabular-nums">
                <span
                  className="inline-flex items-center gap-1.5 font-semibold text-white"
                  title="Fixed ID derived from this device's hardware signature (same every run)"
                >
                  {meta.verified ? (
                    <ShieldCheck className="h-4 w-4 text-blue-400" />
                  ) : (
                    <ShieldAlert className="h-4 w-4 text-rose-400" />
                  )}
                  {meta.deviceId}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    meta.verified
                      ? 'bg-blue-500/15 text-blue-300'
                      : 'bg-rose-500/15 text-rose-300'
                  }`}
                >
                  {meta.verified ? 'Integrity Verified' : 'Link Modified'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-zinc-400 tabular-nums">
                <span title="Unique ID for this specific report">
                  Report{'\u2003'}
                  <span className="text-zinc-200 font-medium">{meta.reportId}</span>
                </span>
                {meta.publicIp && (
                  <span title="Public internet IP address where this test ran">
                    IP{'\u2003'}
                    <span className="text-zinc-200 font-medium">{meta.publicIp}</span>
                  </span>
                )}
                <span title="SHA-256 tamper-check hash covering all results and hardware specs">
                  SHA-256{'\u2003'}
                  <span className="text-zinc-200 font-medium">{meta.hash}</span>
                </span>
              </div>
            </div>

            <ReportQr value={proofUrl} size={96} />
          </div>
        )}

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
                  {stats.cpuThreads}
                  {'\u2003'}
                  {stats.ram}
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

        {/* All 10 Diagnostic Results */}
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
                        ok
                          ? 'bg-blue-500/15 text-blue-400'
                          : 'bg-rose-500/15 text-rose-400'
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
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={downloadPng}
          disabled={downloading}
          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-blue-400 via-blue-500 to-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-blue-600/25 hover:brightness-110 disabled:opacity-60 transition cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" />
          {downloading ? 'Generating PNG…' : 'Download Report PNG'}
        </button>
        <button
          type="button"
          onClick={shareReport}
          className="inline-flex items-center gap-1.5 rounded-xl bg-blue-500/15 px-4 py-2 text-xs font-medium text-blue-200 hover:bg-blue-500/25 transition cursor-pointer"
        >
          {shared ? (
            <>
              <Check className="h-3.5 w-3.5 text-blue-300" /> Link Copied
            </>
          ) : (
            <>
              <Share2 className="h-3.5 w-3.5" /> Share
            </>
          )}
        </button>
        <button
          type="button"
          onClick={onRerun}
          className="inline-flex items-center gap-1.5 rounded-xl bg-white/[0.04] px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-white/[0.09] hover:text-white transition cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" /> Run Again
        </button>
      </div>

      {/* Local Check History */}
      {!isSharedView && history.length > 1 && (
        <div className="space-y-3 border-t border-white/10 pt-6">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
              <History className="h-3.5 w-3.5 text-blue-400" />
              Recent Runs ({history.length})
            </div>
            <button
              type="button"
              onClick={onClearHistory}
              className="inline-flex items-center gap-1 rounded-lg bg-white/[0.04] px-2.5 py-1 text-[11px] text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.08] transition cursor-pointer"
            >
              <Trash2 className="h-3 w-3" /> Clear
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
            {history.slice(0, 4).map((h, i) => (
              <div
                key={h.id}
                className={`rounded-xl px-3.5 py-2.5 space-y-1 ${
                  i === 0 ? 'bg-blue-500/12' : 'bg-white/[0.03]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-white tabular-nums">
                    {h.score}/100
                  </span>
                  <span className="text-[11px] text-zinc-500 tabular-nums">
                    {i === 0 ? 'Latest' : new Date(h.timestamp).toLocaleDateString()}
                  </span>
                </div>
                <div className="text-[11px] text-zinc-400 tabular-nums">
                  {h.passed}/{h.total} OK
                  {h.avgFps !== null ? `\u2003${h.avgFps} FPS` : ''}
                  {h.pingMs !== null ? `\u2003${h.pingMs} ms` : ''}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
