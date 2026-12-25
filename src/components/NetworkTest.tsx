import { useState } from 'react';
import { Wifi, Activity, RefreshCw } from 'lucide-react';

interface NetworkInfo {
  effectiveType?: string;
  downlink?: number;
  rtt?: number;
}

interface NetworkTestProps {
  onAutoNote?: (note: string) => void;
}

function getBrowserNetworkInfo(): NetworkInfo {
  const nav = navigator as Navigator & { connection?: NetworkInfo };
  return {
    effectiveType: nav.connection?.effectiveType,
    downlink: nav.connection?.downlink,
    rtt: nav.connection?.rtt,
  };
}

export function NetworkTest({ onAutoNote }: NetworkTestProps) {
  const [testing, setTesting] = useState(false);
  const [pings, setPings] = useState<number[]>([]);
  const [avgPing, setAvgPing] = useState<number | null>(null);
  const [jitter, setJitter] = useState<number | null>(null);
  const [info] = useState<NetworkInfo>(getBrowserNetworkInfo);
  const [online] = useState<boolean>(navigator.onLine);
  const [error, setError] = useState<string | null>(null);

  const runProbe = async () => {
    setTesting(true);
    setError(null);
    setPings([]);
    setAvgPing(null);
    setJitter(null);

    const samples: number[] = [];
    const targetUrl = 'https://www.cloudflare.com/cdn-cgi/trace';

    try {
      for (let i = 0; i < 6; i++) {
        const start = performance.now();
        await fetch(`${targetUrl}?t=${Date.now()}-${i}`, {
          mode: 'no-cors',
          cache: 'no-store',
        });
        const elapsed = Math.round(performance.now() - start);
        // Discard first warm-up sample if we have enough samples
        samples.push(elapsed);
        setPings([...samples]);
      }

      const valid = samples.length > 2 ? samples.slice(1) : samples;
      const avg = Math.round(valid.reduce((a, b) => a + b, 0) / valid.length);
      let jitSum = 0;
      for (let i = 1; i < valid.length; i++) {
        jitSum += Math.abs(valid[i] - valid[i - 1]);
      }
      const jit = valid.length > 1 ? Math.round(jitSum / (valid.length - 1)) : 0;

      setAvgPing(avg);
      setJitter(jit);
      onAutoNote?.(`${avg}ms avg · ${jit}ms jitter`);
    } catch {
      setError('Could not reach probe endpoint. Check your internet connection or ad blocker.');
    } finally {
      setTesting(false);
    }
  };

  const quality =
    avgPing === null
      ? null
      : avgPing < 60 && (jitter ?? 0) < 20
        ? { label: 'Great for calls & gaming', color: 'text-blue-300' }
        : avgPing < 140
          ? { label: 'Good for video calls', color: 'text-amber-400' }
          : { label: 'High latency — expect lag', color: 'text-rose-400' };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={runProbe}
          disabled={testing}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-500 to-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 hover:brightness-110 disabled:opacity-60 transition cursor-pointer"
        >
          <RefreshCw className={`h-4 w-4 ${testing ? 'animate-spin' : ''}`} />
          {testing ? 'Measuring Ping…' : 'Run Latency Check'}
        </button>
        {quality && (
          <span className={`text-xs font-medium ${quality.color}`}>
            {quality.label}
          </span>
        )}
      </div>

      {error && (
        <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
          {error}
        </p>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
        <div className="rounded-xl border border-white/10 bg-[#050811]/80 p-3">
          <div className="flex items-center gap-1 text-zinc-500">
            <Wifi className="h-3 w-3" /> Status
          </div>
          <div className={`mt-0.5 font-semibold ${online ? 'text-blue-300' : 'text-rose-400'}`}>
            {online ? 'Online' : 'Offline'}
            {info.effectiveType ? ` · ${info.effectiveType.toUpperCase()}` : ''}
          </div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#050811]/80 p-3">
          <div className="flex items-center gap-1 text-zinc-500">
            <Activity className="h-3 w-3" /> Avg Ping
          </div>
          <div className="mt-0.5 font-semibold tabular-nums text-zinc-100">
            {avgPing !== null ? `${avgPing} ms` : info.rtt ? `~${info.rtt} ms` : '—'}
          </div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#050811]/80 p-3">
          <div className="text-zinc-500">Jitter</div>
          <div className="mt-0.5 font-semibold tabular-nums text-zinc-100">
            {jitter !== null ? `${jitter} ms` : '—'}
          </div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#050811]/80 p-3">
          <div className="text-zinc-500">Browser Est. Downlink</div>
          <div className="mt-0.5 font-semibold tabular-nums text-zinc-100">
            {info.downlink ? `~${info.downlink} Mbps` : 'N/A'}
          </div>
        </div>
      </div>

      {pings.length > 0 && (
        <div className="flex items-end gap-1.5 h-12 rounded-xl border border-white/10 bg-[#050811]/80 px-3 py-2">
          {pings.map((p, idx) => {
            const max = Math.max(...pings, 100);
            const h = Math.max(18, Math.round((p / max) * 100));
            return (
              <div key={idx} className="flex-1 flex flex-col items-center justify-end h-full gap-1">
                <div
                  className={`w-full max-w-[36px] rounded-t ${
                    p > 150 ? 'bg-rose-500' : p > 75 ? 'bg-amber-400' : 'bg-gradient-to-t from-blue-600 to-blue-400'
                  }`}
                  style={{ height: `${h}%` }}
                  title={`${p} ms`}
                />
              </div>
            );
          })}
          <span className="ml-2 text-[11px] font-medium tabular-nums text-zinc-500 self-center">
            {pings.length}/6 samples
          </span>
        </div>
      )}
    </div>
  );
}
