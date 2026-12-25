import type { DeviceStats } from './deviceStats';
import type { CheckId, ResultsMap } from '../types';
import { CHECK_LIST } from '../types';

export interface BuyScoreResult {
  score: number;
  verdict: string;
  tone: 'good' | 'warn' | 'bad';
  summary: string;
}

export interface HistorySnapshot {
  id: string;
  timestamp: string;
  score: number;
  passed: number;
  total: number;
  avgFps: number | null;
  refreshHz: number | null;
  pingMs: number | null;
  batteryPct: number | null;
  results: ResultsMap;
  stats: DeviceStats | null;
}

const HISTORY_KEY = 'onetabcheck_v2_history';
const MAX_HISTORY = 8;

const WEIGHTS: Record<CheckId, number> = {
  network: 8,
  screen: 12,
  speaker: 10,
  mic: 10,
  camera: 10,
  keyboard: 12,
  trackpad: 10,
  storage: 8,
  stress: 12,
  battery: 8,
};

export function computeBuyScore(results: ResultsMap): BuyScoreResult {
  let score = 0;
  let failed = 0;

  for (const c of CHECK_LIST) {
    const st = results[c.id]?.status;
    if (st === 'pass') score += WEIGHTS[c.id];
    else if (st === 'fail') failed++;
  }

  if (score >= 90 && failed <= 1) {
    return {
      score,
      verdict: 'Ready to Buy',
      tone: 'good',
      summary: 'Hardware passed real-time checks with strong overall health.',
    };
  }
  if (score >= 70) {
    return {
      score,
      verdict: 'Check Issues First',
      tone: 'warn',
      summary: 'Most checks look good, but verify flagged items before paying.',
    };
  }
  return {
    score,
    verdict: 'Negotiate / Caution',
    tone: 'bad',
    summary: 'Multiple hardware checks failed or were skipped. Inspect closely.',
  };
}

export function saveHistorySnapshot(entry: Omit<HistorySnapshot, 'id' | 'timestamp'>): HistorySnapshot[] {
  const nextItem: HistorySnapshot = {
    ...entry,
    id: `${Date.now()}`,
    timestamp: new Date().toISOString(),
  };
  try {
    const prev = loadHistory();
    const updated = [nextItem, ...prev].slice(0, MAX_HISTORY);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
    return updated;
  } catch {
    return [nextItem];
  }
}

export function loadHistory(): HistorySnapshot[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function clearHistory(): void {
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch {
    // ignore
  }
}

export interface SharedProofPayload {
  v: 2;
  d: string;
  s: number;
  r: Record<CheckId, { st: 'pass' | 'fail' | 'pending'; n?: string }>;
  hw?: DeviceStats | null;
}

export function encodeProofUrl(
  results: ResultsMap,
  stats: DeviceStats | null,
  score: number,
): string {
  const compact: SharedProofPayload['r'] = {} as SharedProofPayload['r'];
  for (const c of CHECK_LIST) {
    compact[c.id] = {
      st: results[c.id].status,
      ...(results[c.id].note ? { n: results[c.id].note } : {}),
    };
  }
  const payload: SharedProofPayload = {
    v: 2,
    d: new Date().toISOString(),
    s: score,
    r: compact,
    hw: stats,
  };
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  const b64 = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${window.location.origin}${window.location.pathname}#proof=${b64}`;
}

export function decodeProofFromHash(): {
  results: ResultsMap;
  stats: DeviceStats | null;
  date: string;
} | null {
  try {
    const hash = window.location.hash;
    if (!hash.startsWith('#proof=')) return null;
    const raw = hash.slice('#proof='.length).replace(/-/g, '+').replace(/_/g, '/');
    const padded = raw + '='.repeat((4 - (raw.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as SharedProofPayload;
    if (!parsed || parsed.v !== 2 || !parsed.r) return null;

    const results: ResultsMap = {} as ResultsMap;
    for (const c of CHECK_LIST) {
      const entry = parsed.r[c.id];
      results[c.id] = {
        status: entry?.st ?? 'pending',
        note: entry?.n,
      };
    }
    return {
      results,
      stats: parsed.hw ?? null,
      date: parsed.d,
    };
  } catch {
    return null;
  }
}

export function parseFirstNumber(text: string | undefined): number | null {
  if (!text) return null;
  const m = text.match(/(\d+(\.\d+)?)/);
  return m ? Number(m[1]) : null;
}
