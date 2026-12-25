import { createClient } from '@supabase/supabase-js';
import type { DeviceStats } from './deviceStats';
import type { ResultsMap } from '../types';
import type { ReportMeta } from './v2Utils';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const supabase =
  supabaseUrl && supabaseKey
    ? createClient(supabaseUrl, supabaseKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;

export interface DbReportRow {
  id: string;
  device_id: string;
  score: number;
  results: ResultsMap;
  stats: DeviceStats | null;
  public_ip: string | null;
  integrity_hash: string;
  created_at: string;
}

export function buildShortReportUrl(reportId: string): string {
  return `${window.location.origin}${window.location.pathname}?report=${encodeURIComponent(reportId)}`;
}

export async function saveReportToDb(params: {
  meta: ReportMeta;
  score: number;
  results: ResultsMap;
  stats: DeviceStats | null;
}): Promise<{ saved: boolean; row: DbReportRow | null }> {
  if (!supabase) return { saved: false, row: null };

  const { data, error } = await supabase
    .from('reports')
    .insert({
      id: params.meta.reportId,
      device_id: params.meta.deviceId,
      score: params.score,
      results: params.results,
      stats: params.stats,
      public_ip: params.meta.publicIp,
      integrity_hash: params.meta.hash,
      created_at: params.meta.timestamp,
    })
    .select()
    .single();

  if (error) {
    return { saved: false, row: null };
  }
  return { saved: true, row: data as DbReportRow };
}

export async function fetchReportById(reportId: string): Promise<DbReportRow | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('reports')
    .select('*')
    .eq('id', reportId)
    .maybeSingle();

  if (error || !data) return null;
  return data as DbReportRow;
}

export async function fetchDeviceReports(
  deviceId: string,
  limit = 10,
): Promise<DbReportRow[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('reports')
    .select('*')
    .eq('device_id', deviceId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error || !data) return [];
  return data as DbReportRow[];
}
