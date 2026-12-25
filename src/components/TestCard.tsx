import type { ReactNode } from 'react';
import { Check, X, RotateCcw } from 'lucide-react';
import type { CheckStatus } from '../types';

interface TestCardProps {
  id: string;
  title: string;
  description: string;
  icon: ReactNode;
  status: CheckStatus;
  onStatusChange: (status: CheckStatus) => void;
  children: ReactNode;
  badge?: string;
}

export function TestCard({
  id,
  title,
  description,
  icon,
  status,
  onStatusChange,
  children,
  badge,
}: TestCardProps) {
  const borderClass =
    status === 'pass'
      ? 'border-blue-500/35 bg-[#080c18]/80 shadow-[0_0_24px_-12px_rgba(59,130,246,0.4)]'
      : status === 'fail'
        ? 'border-rose-500/40 bg-[#080c18]/80 shadow-[0_0_24px_-12px_rgba(244,63,94,0.4)]'
        : 'border-white/10 bg-[#080c18]/65';

  return (
    <section
      id={id}
      className={`scroll-mt-20 rounded-2xl border p-5 sm:p-6 transition-all duration-200 backdrop-blur-sm ${borderClass}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div className="flex items-start gap-3">
          <div
            className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
              status === 'pass'
                ? 'border-blue-400/30 bg-blue-500/15 text-blue-300'
                : status === 'fail'
                  ? 'border-rose-500/30 bg-rose-500/10 text-rose-400'
                  : 'border-white/10 bg-white/5 text-zinc-200'
            }`}
          >
            {icon}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-semibold tracking-tight text-zinc-100">
                {title}
              </h2>
              {badge && (
                <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[11px] font-medium text-zinc-300">
                  {badge}
                </span>
              )}
              {status === 'pass' && (
                <span className="inline-flex items-center gap-1 rounded-full bg-blue-500/15 border border-blue-400/25 px-2.5 py-0.5 text-[11px] font-medium text-blue-300">
                  <Check className="h-3 w-3" /> Passed
                </span>
              )}
              {status === 'fail' && (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2 py-0.5 text-[11px] font-medium text-rose-300">
                  <X className="h-3 w-3" /> Issue
                </span>
              )}
            </div>
            <p className="mt-0.5 text-sm text-zinc-400">{description}</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onStatusChange(status === 'pass' ? 'pending' : 'pass')}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
              status === 'pass'
                ? 'border-blue-400 bg-blue-500 text-white shadow-sm shadow-blue-500/30'
                : 'border-white/10 bg-white/5 text-zinc-300 hover:border-blue-400/50 hover:text-blue-300'
            }`}
          >
            <Check className="h-3.5 w-3.5" />
            Pass
          </button>
          <button
            type="button"
            onClick={() => onStatusChange(status === 'fail' ? 'pending' : 'fail')}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
              status === 'fail'
                ? 'border-rose-500 bg-rose-500 text-white'
                : 'border-white/10 bg-white/5 text-zinc-300 hover:border-rose-500/50 hover:text-rose-300'
            }`}
          >
            <X className="h-3.5 w-3.5" />
            Fail
          </button>
          {status !== 'pending' && (
            <button
              type="button"
              onClick={() => onStatusChange('pending')}
              title="Reset status"
              className="inline-flex items-center justify-center rounded-lg border border-white/10 bg-white/5 p-1.5 text-zinc-400 hover:text-zinc-200 transition cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <div>{children}</div>
    </section>
  );
}
