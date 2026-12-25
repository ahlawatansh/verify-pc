import type { DeviceStats } from './deviceStats';
import type { CheckId, ResultsMap } from '../types';
import { CHECK_LIST } from '../types';

export interface BuyScoreResult {
  score: number;
  verdict: string;
  tone: 'good' | 'warn' | 'bad';
  summary: string;
}

export interface ReportMeta {
  reportId: string;
  deviceId: string;
  timestamp: string;
  publicIp: string | null;
  hash: string;
  verified: boolean;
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

export async function fetchPublicIpSafe(): Promise<string | null> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 2500);
  try {
    const res = await fetch('https://api.ipify.org?format=json', {
      signal: controller.signal,
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { ip?: string };
    return data?.ip || null;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

function canonicalPayload(
  results: ResultsMap,
  stats: DeviceStats | null,
  timestamp: string,
  publicIp: string | null,
): string {
  const r = CHECK_LIST.map((c) => ({
    id: c.id,
    st: results[c.id]?.status ?? 'pending',
    n: results[c.id]?.note ?? '',
  }));
  return JSON.stringify({
    v: 2,
    t: timestamp,
    ip: publicIp ?? '',
    hw: stats
      ? {
          os: stats.os,
          br: stats.browser,
          cpu: stats.cpuThreads,
          ram: stats.ram,
          gpu: stats.gpu,
          scr: stats.screen,
        }
      : null,
    r,
  });
}

export async function computeIntegrityHash(
  results: ResultsMap,
  stats: DeviceStats | null,
  timestamp: string,
  publicIp: string | null,
): Promise<string> {
  const raw = canonicalPayload(results, stats, timestamp, publicIp);
  try {
    const data = new TextEncoder().encode(raw);
    const buf = await crypto.subtle.digest('SHA-256', data);
    const bytes = Array.from(new Uint8Array(buf));
    return bytes.map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 16).toUpperCase();
  } catch {
    // Fallback deterministic non-crypto checksum if SubtleCrypto unavailable
    let h = 2166136261;
    for (let i = 0; i < raw.length; i++) {
      h ^= raw.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(16).padStart(8, '0').toUpperCase();
  }
}

export async function computeDeviceId(stats: DeviceStats | null): Promise<string> {
  // Stable hardware-only signature (excludes timestamp, IP, and test results)
  // so every run on this same device generates the exact same Device ID.
  const stable = stats
    ? JSON.stringify({
        os: stats.os,
        cpu: stats.cpuThreads,
        ram: stats.ram,
        gpu: stats.gpu,
        scr: stats.screen,
        hdr: stats.hdr,
        tz: stats.timezone,
      })
    : JSON.stringify({
        ua: navigator.platform || '',
        cpu: navigator.hardwareConcurrency || 0,
        scr: `${window.screen.width}x${window.screen.height}x${window.screen.colorDepth}`,
        dpr: window.devicePixelRatio || 1,
      });

  try {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(stable));
    const hex = Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase();
    return `SYS-${hex.slice(0, 4)}-${hex.slice(4, 8)}`;
  } catch {
    let h = 2166136261;
    for (let i = 0; i < stable.length; i++) {
      h ^= stable.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const hex = (h >>> 0).toString(16).padStart(8, '0').toUpperCase();
    return `SYS-${hex.slice(0, 4)}-${hex.slice(4, 8)}`;
  }
}

export async function createReportMeta(
  results: ResultsMap,
  stats: DeviceStats | null,
  publicIp: string | null,
  timestamp = new Date().toISOString(),
): Promise<ReportMeta> {
  const [hash, deviceId] = await Promise.all([
    computeIntegrityHash(results, stats, timestamp, publicIp),
    computeDeviceId(stats),
  ]);
  const reportId = `VPC-${hash.slice(0, 4)}-${hash.slice(4, 8)}`;
  return {
    reportId,
    deviceId,
    timestamp,
    publicIp,
    hash,
    verified: true,
  };
}

export function saveHistorySnapshot(
  entry: Omit<HistorySnapshot, 'id' | 'timestamp'>,
): HistorySnapshot[] {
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
  ip?: string | null;
  h?: string;
  r: Record<CheckId, { st: 'pass' | 'fail' | 'pending'; n?: string }>;
  hw?: DeviceStats | null;
}

export function encodeProofUrl(
  results: ResultsMap,
  stats: DeviceStats | null,
  score: number,
  meta: ReportMeta | null,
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
    d: meta?.timestamp ?? new Date().toISOString(),
    s: score,
    ip: meta?.publicIp ?? null,
    h: meta?.hash,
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

export async function decodeProofFromHash(): Promise<{
  results: ResultsMap;
  stats: DeviceStats | null;
  meta: ReportMeta;
} | null> {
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

    const [expected, deviceId] = await Promise.all([
      computeIntegrityHash(
        results,
        parsed.hw ?? null,
        parsed.d,
        parsed.ip ?? null,
      ),
      computeDeviceId(parsed.hw ?? null),
    ]);
    const verified = parsed.h ? parsed.h === expected : false;
    const displayHash = parsed.h || expected;

    return {
      results,
      stats: parsed.hw ?? null,
      meta: {
        reportId: `VPC-${displayHash.slice(0, 4)}-${displayHash.slice(4, 8)}`,
        deviceId,
        timestamp: parsed.d,
        publicIp: parsed.ip ?? null,
        hash: displayHash,
        verified,
      },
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
