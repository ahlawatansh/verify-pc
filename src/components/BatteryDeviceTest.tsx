import { useEffect, useState } from 'react';
import { BatteryCharging, Battery, Cpu, Monitor, Globe, Layers, HardDrive } from 'lucide-react';
import { gatherDeviceStats, type DeviceStats } from '../lib/deviceStats';
import type { ManualInspectionItem } from '../types';

interface BatteryDeviceTestProps {
  manualChecks: ManualInspectionItem[];
  onToggleManual: (id: string) => void;
  stats?: DeviceStats | null;
}

export function BatteryDeviceTest({
  manualChecks,
  onToggleManual,
  stats: propStats,
}: BatteryDeviceTestProps) {
  const [localStats, setLocalStats] = useState<DeviceStats | null>(null);

  useEffect(() => {
    if (propStats) return;
    gatherDeviceStats().then(setLocalStats).catch(() => {});
  }, [propStats]);

  const s = propStats || localStats;

  const cards = s
    ? [
        {
          icon: s.charging ? (
            <BatteryCharging className="h-3.5 w-3.5 text-blue-400" />
          ) : (
            <Battery className="h-3.5 w-3.5 text-blue-400" />
          ),
          label: 'Battery Status',
          value: s.batteryText,
        },
        {
          icon: <Cpu className="h-3.5 w-3.5 text-blue-400" />,
          label: 'CPU Threads',
          value: s.cpuThreads,
        },
        {
          icon: <HardDrive className="h-3.5 w-3.5 text-blue-400" />,
          label: 'Memory (Approx)',
          value: s.ram,
        },
        {
          icon: <Layers className="h-3.5 w-3.5 text-blue-400" />,
          label: 'Graphics (GPU)',
          value: s.gpu,
        },
        {
          icon: <Monitor className="h-3.5 w-3.5 text-blue-400" />,
          label: 'Display & Range',
          value: `${s.screen} · ${s.hdr}`,
        },
        {
          icon: <Globe className="h-3.5 w-3.5 text-blue-400" />,
          label: 'OS & Browser',
          value: `${s.os} · ${s.browser}`,
        },
      ]
    : [];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
        {cards.map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-white/10 bg-[#050811]/80 p-3.5 space-y-1"
          >
            <div className="flex items-center gap-1.5 text-zinc-400">
              {item.icon}
              <span>{item.label}</span>
            </div>
            <div className="font-semibold text-zinc-100 truncate" title={item.value}>
              {item.value}
            </div>
          </div>
        ))}
      </div>

      <div className="space-y-2.5">
        <div className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
          Physical Inspection Checklist
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {manualChecks.map((item) => (
            <label
              key={item.id}
              className={`flex items-start gap-2.5 rounded-xl border p-3 cursor-pointer transition ${
                item.checked
                  ? 'border-blue-500/40 bg-blue-500/10'
                  : 'border-white/10 bg-[#050811]/60 hover:border-white/20'
              }`}
            >
              <input
                type="checkbox"
                checked={item.checked}
                onChange={() => onToggleManual(item.id)}
                className="mt-0.5 h-4 w-4 accent-blue-500 rounded cursor-pointer"
              />
              <div>
                <div className="text-xs font-medium text-zinc-100">{item.label}</div>
                <div className="text-[11px] text-zinc-500">{item.hint}</div>
              </div>
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}
