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
  Cloud,
  Lock,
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
import { computeBuyScore, encodeProofUrl, type ReportMeta } from '../lib/v2Utils';
import { buildShortReportUrl, type DbReportRow } from '../lib/supabase';
import type { DeviceStats } from '../lib/deviceStats';
import type { CheckId, CheckMeta, ResultsMap } from '../types';

interface ReportCardProps {
  visibleChecks: CheckMeta[];
  results: ResultsMap;
  stats: DeviceStats | null;
  meta: ReportMeta | null;
  deviceHistory: DbReportRow[];
  cloudSaved: boolean;
  isSharedView?: boolean;
  onSelectReport: (row: DbReportRow) => void;
  onRerun: () => void;
  onGoHome: () => void;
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
  deviceHistory,
  cloudSaved,
  isSharedView = false,
  onSelectReport,
  onRerun,
  onGoHome,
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

  // Short clean read-only database URL when saved to Supabase; fallback to encoded hash if offline
  const shareUrl =
    meta && (cloudSaved || isSharedView)
      ? buildShortReportUrl(meta.reportId)
      : encodeProofUrl(results, stats, buyScore.score, meta);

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
      link.download = `verifypc-${meta?.reportId || buyScore.score}.png`;
      link.href = dataUrl;
      link.click();
    } finally {
      setDownloading(false);
    }
  };

  const shareReport = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `VerifyPC Report (${buyScore.score}/100)`,
          text: `Read-only diagnostic report for ${meta?.deviceId || 'this system'}.`,
          url: shareUrl,
        });
        return;
      } catch {
        // user cancelled or unavailable — fallback to copy
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setShared(true);
      setTimeout(() => setShared(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div className="w-full space-y-7">
      <div ref={cardRef} className="space-y-7 py-2">
        {/* Report Title + Score */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
          <button
            type="button"
            onClick={onGoHome}
            className="flex items-center gap-3.5 text-left hover:opacity-85 transition cursor-pointer"
          >
            <LogoMark size={40} />
            <div>
              <h1 className="text-xl sm:text-2xl tracking-tight font-display flex items-center gap-2">
                <span className="inline-flex items-center gap-1">
                  <span className="font-medium text-zinc-100">Verify</span>
                  <span className="inline-flex items-center justify-center rounded-md border border-blue-400/50 bg-blue-500/15 px-1.5 py-0.5 text-[0.78em] leading-none font-extrabold text-blue-400 shadow-[inset_0_-1px_0_rgba(59,130,246,0.35)]">
                    PC
                  </span>
                </span>
                <span className="font-semibold text-zinc-300">Report</span>
              </h1>
              <p className="text-xs sm:text-sm text-zinc-400">
                {isSharedView ? 'Read-Only Stored Report' : 'Full System Diagnostic'}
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

        {/* Authenticity Seal: Fixed Device ID, Report ID, Public IP, SHA-256 + Clean Scannable QR */}
        {meta && (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-white/[0.03] px-4 py-3.5 text-xs">
            <div className="flex-1 min-w-[220px] space-y-2">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-zinc-300 tabular-nums">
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
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    meta.verified
                      ? 'bg-blue-500/15 text-blue-300'
                      : 'bg-rose-500/15 text-rose-300'
                  }`}
                >
                  <Lock className="h-3 w-3" />
                  {meta.verified ? 'Read-Only Verified' : 'Link Modified'}
                </span>

                {cloudSaved && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] px-2.5 py-0.5 text-[11px] font-medium text-zinc-300">
                    <Cloud className="h-3 w-3 text-blue-400" />
                    Saved to DB
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-zinc-400 tabular-nums">
                <span title="Unique ID for this stored report">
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

            <ReportQr value={shareUrl} size={96} />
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

      {/* Compact Actions */}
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

      {/* Per-PC Previous Reports fetched live from Supabase Postgres */}
      {deviceHistory.length > 1 && (
        <div className="space-y-3 border-t border-white/10 pt-6">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
            <History className="h-3.5 w-3.5 text-blue-400" />
            Previous Reports for {meta?.deviceId} ({deviceHistory.length})
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
            {deviceHistory.slice(0, 8).map((row) => {
              const isCurrent = row.id === meta?.reportId;
              return (
                <button
                  key={row.id}
                  type="button"
                  onClick={() => onSelectReport(row)}
                  className={`rounded-xl px-3.5 py-2.5 text-left space-y-1 transition cursor-pointer ${
                    isCurrent
                      ? 'bg-blue-500/18 ring-1 ring-blue-400/40'
                      : 'bg-white/[0.03] hover:bg-white/[0.07]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-white tabular-nums">
                      {row.score}/100
                    </span>
                    <span className="text-[11px] text-zinc-400 tabular-nums">
                      {isCurrent
                        ? 'Viewing'
                        : new Date(row.created_at).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="text-[11px] text-zinc-400 truncate tabular-nums">
                    {row.id}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
