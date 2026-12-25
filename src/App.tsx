import { useEffect, useState } from 'react';
import {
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
  Zap,
  Loader2,
  Check,
  X,
} from 'lucide-react';
import {
  CHECK_LIST,
  DEFAULT_RESULTS,
  type CheckId,
  type ResultsMap,
} from './types';
import { runFullAutoCheck, type StagePhase } from './lib/autoCheck';
import {
  clearHistory,
  computeBuyScore,
  createReportMeta,
  decodeProofFromHash,
  fetchPublicIpSafe,
  loadHistory,
  parseFirstNumber,
  saveHistorySnapshot,
  type HistorySnapshot,
  type ReportMeta,
} from './lib/v2Utils';
import type { DeviceStats } from './lib/deviceStats';
import { LogoMark } from './components/LogoMark';
import { LiveStage } from './components/LiveStage';
import { ReportCard } from './components/ReportCard';

const SMALL_ICON_MAP: Record<CheckId, React.ReactNode> = {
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

export default function App() {
  const [results, setResults] = useState<ResultsMap>(DEFAULT_RESULTS);
  const [stats, setStats] = useState<DeviceStats | null>(null);
  const [reportMeta, setReportMeta] = useState<ReportMeta | null>(null);
  const [history, setHistory] = useState<HistorySnapshot[]>(() => loadHistory());
  const [running, setRunning] = useState(false);
  const [activeCheck, setActiveCheck] = useState<CheckId | null>(null);
  const [stageLabel, setStageLabel] = useState('');
  const [stageDetail, setStageDetail] = useState('');
  const [stagePhase, setStagePhase] = useState<StagePhase>({ kind: 'idle' });
  const [autoDone, setAutoDone] = useState(false);
  const [isSharedView, setIsSharedView] = useState(false);

  // Load shared proof link (#proof=...) automatically if opened
  useEffect(() => {
    void decodeProofFromHash().then((shared) => {
      if (shared) {
        setResults(shared.results);
        setStats(shared.stats);
        setReportMeta(shared.meta);
        setIsSharedView(true);
        setAutoDone(true);
      }
    });
  }, []);

  const goHome = () => {
    if (running) return;
    if (window.location.hash.startsWith('#proof=')) {
      window.history.replaceState(null, '', window.location.pathname);
    }
    setIsSharedView(false);
    setReportMeta(null);
    setAutoDone(false);
    setActiveCheck(null);
    setStagePhase({ kind: 'idle' });
    setResults(DEFAULT_RESULTS);
    setStats(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRunAll = async () => {
    if (running) return;
    if (window.location.hash.startsWith('#proof=')) {
      window.history.replaceState(null, '', window.location.pathname);
    }
    setIsSharedView(false);
    setReportMeta(null);
    setRunning(true);
    setAutoDone(false);
    setStats(null);
    setResults(DEFAULT_RESULTS);

    const latestResults: ResultsMap = { ...DEFAULT_RESULTS };
    const ipPromise = fetchPublicIpSafe();

    const detected = await runFullAutoCheck({
      onStart: (id, label, detail) => {
        setActiveCheck(id);
        setStageLabel(label);
        setStageDetail(detail);
      },
      onPhase: (phase) => setStagePhase(phase),
      onResult: ({ id, status, note }) => {
        latestResults[id] = { status, note };
        setResults((prev) => ({
          ...prev,
          [id]: { status, note },
        }));
      },
      onStats: (s) => setStats(s),
    });

    const publicIp = await ipPromise;
    const meta = await createReportMeta(latestResults, detected, publicIp);
    setReportMeta(meta);

    const buyScore = computeBuyScore(latestResults);
    const passed = CHECK_LIST.filter((c) => latestResults[c.id].status === 'pass').length;
    const saved = saveHistorySnapshot({
      score: buyScore.score,
      passed,
      total: CHECK_LIST.length,
      avgFps: parseFirstNumber(latestResults.stress.note),
      refreshHz: latestResults.screen.note?.match(/(\d+)\s*Hz/)
        ? Number(latestResults.screen.note.match(/(\d+)\s*Hz/)![1])
        : null,
      pingMs: parseFirstNumber(latestResults.network.note),
      batteryPct: detected.batteryLevel,
      results: latestResults,
      stats: detected,
    });
    setHistory(saved);

    setStats(detected);
    setActiveCheck(null);
    setStagePhase({ kind: 'idle' });
    setRunning(false);
    setAutoDone(true);
  };

  const handleClearHistory = () => {
    clearHistory();
    setHistory([]);
  };

  const completedCount = CHECK_LIST.filter(
    (c) => results[c.id].status !== 'pending',
  ).length;
  const progressPct = Math.round((completedCount / CHECK_LIST.length) * 100);

  return (
    <div className="min-h-screen flex flex-col relative overflow-x-hidden">
      {/* Ambient full-page blurry blue background orbs */}
      <div className="pointer-events-none fixed -top-40 left-1/2 -translate-x-1/2 h-[380px] w-[720px] rounded-full bg-blue-700/15 blur-[140px]" />
      <div className="pointer-events-none fixed top-[44%] left-1/2 -translate-x-1/2 h-[300px] w-[540px] rounded-full bg-blue-600/8 blur-[130px]" />

      <main className="relative z-10 flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 py-6 sm:py-8 flex flex-col">
        {/* STATE 1: IDLE — Clean start hero */}
        {!running && !autoDone && (
          <section className="flex-1 flex flex-col justify-between min-h-[calc(100vh-8rem)]">
            <div className="flex-1 flex flex-col items-center justify-center text-center max-w-2xl mx-auto space-y-6 pt-12 pb-4">
              <LogoMark size={56} />

              <h1 className="text-4xl sm:text-5xl md:text-[58px] font-bold tracking-tight text-white leading-[1.06]">
                Check your entire device in{' '}
                <span className="bg-gradient-to-b from-blue-200 to-blue-500 bg-clip-text text-transparent">
                  one click.
                </span>
              </h1>

              <p className="text-sm sm:text-base text-zinc-400 max-w-lg leading-relaxed">
                Real-time diagnostics for network, display Hz &amp; pixels, speakers,
                mic loopback, camera, keyboard, trackpad, storage, and CPU/GPU stress.
              </p>

              <div className="relative pt-6 w-full sm:w-auto">
                <div className="pointer-events-none absolute -inset-0.5 top-5 rounded-2xl bg-gradient-to-r from-blue-600/30 via-blue-400/25 to-blue-600/30 opacity-40 blur-sm" />
                <button
                  type="button"
                  onClick={handleRunAll}
                  className="group relative overflow-hidden inline-flex w-full sm:w-auto items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-b from-blue-400 via-blue-500 to-blue-600 px-10 py-4 text-base font-bold text-white shadow-[0_6px_18px_-6px_rgba(37,99,235,0.38)] hover:brightness-110 hover:-translate-y-0.5 active:translate-y-0 transition-all cursor-pointer"
                >
                  <span className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-btn-shimmer" />
                  <Zap className="relative h-5 w-5 fill-white" />
                  <span className="relative">Run Check</span>
                </button>
              </div>
            </div>

            {/* 10-Step Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-2 pt-2">
              {CHECK_LIST.map((c) => (
                <div
                  key={c.id}
                  className="rounded-xl bg-white/[0.03] px-2.5 py-2.5 flex items-center justify-center gap-1.5 text-zinc-400"
                >
                  <span>{SMALL_ICON_MAP[c.id]}</span>
                  <span className="text-[11px] font-medium text-zinc-300 truncate">
                    {c.shortTitle}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* STATE 2: CHECKING — Full-focus live animation stage */}
        {running && (
          <section className="flex-1 flex flex-col justify-between min-h-[calc(100vh-8rem)]">
            <div className="flex-1 flex items-center justify-center py-6">
              <LiveStage
                phase={stagePhase}
                label={stageLabel}
                detail={stageDetail}
              />
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span className="font-semibold uppercase tracking-wider">
                  Running Diagnostics
                </span>
                <span className="font-semibold text-zinc-200 tabular-nums">
                  {completedCount}/{CHECK_LIST.length} complete
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full bg-gradient-to-r from-blue-600 to-blue-400 transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-2 pt-1">
                {CHECK_LIST.map((c) => {
                  const st = results[c.id].status;
                  const isRunningThis =
                    activeCheck === c.id ||
                    (stagePhase.kind === 'audio' &&
                      (c.id === 'speaker' || c.id === 'mic'));
                  return (
                    <div
                      key={c.id}
                      className={`rounded-xl p-2.5 text-left transition-all ${
                        isRunningThis
                          ? 'bg-blue-500/20 shadow-[0_0_20px_-6px_rgba(59,130,246,0.55)]'
                          : st === 'pass'
                            ? 'bg-blue-500/10'
                            : st === 'fail'
                              ? 'bg-rose-500/12'
                              : 'bg-white/[0.03]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={
                            isRunningThis
                              ? 'text-blue-300'
                              : st === 'pass'
                                ? 'text-blue-400'
                                : st === 'fail'
                                  ? 'text-rose-400'
                                  : 'text-zinc-500'
                          }
                        >
                          {SMALL_ICON_MAP[c.id]}
                        </span>
                        {isRunningThis ? (
                          <Loader2 className="h-3 w-3 animate-spin text-blue-300" />
                        ) : st === 'pass' ? (
                          <Check className="h-3 w-3 text-blue-400" />
                        ) : st === 'fail' ? (
                          <X className="h-3 w-3 text-rose-400" />
                        ) : (
                          <span className="h-1.5 w-1.5 rounded-full bg-white/20" />
                        )}
                      </div>
                      <div className="mt-1.5 text-[11px] font-semibold text-zinc-100 truncate">
                        {c.shortTitle}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* STATE 3: REPORT — Score/100, Verdict, Proof Link, History */}
        {!running && autoDone && (
          <section className="flex-1 flex flex-col justify-center py-4">
            <ReportCard
              visibleChecks={CHECK_LIST}
              results={results}
              stats={stats}
              meta={reportMeta}
              history={history}
              isSharedView={isSharedView}
              onRerun={handleRunAll}
              onGoHome={goHome}
              onClearHistory={handleClearHistory}
            />
          </section>
        )}
      </main>

      {/* Minimal Footer */}
      <footer className="relative z-10 border-t border-white/6 bg-[#020308]/60 backdrop-blur-md">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-zinc-500">
          <button
            type="button"
            onClick={goHome}
            className="flex items-center gap-2 hover:opacity-85 transition cursor-pointer"
          >
            <LogoMark size={20} />
            <span className="font-medium text-zinc-300 font-display">OneTabCheck</span>
          </button>
          <span>Real-time browser diagnostics.</span>
        </div>
      </footer>
    </div>
  );
}
