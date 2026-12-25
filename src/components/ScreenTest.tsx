import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Maximize2, X } from 'lucide-react';

interface ColorSlide {
  name: string;
  css: string;
  hint: string;
  textDark?: boolean;
}

const SLIDES: ColorSlide[] = [
  { name: 'Pure Black', css: '#000000', hint: 'Look for stuck bright pixels or backlight bleed around edges.' },
  { name: 'Pure White', css: '#ffffff', hint: 'Look for dead dark pixels, yellow tint, or dark spots.', textDark: true },
  { name: 'Pure Red', css: '#ff0000', hint: 'Check red sub-pixels across the whole panel.' },
  { name: 'Pure Green', css: '#00ff00', hint: 'Check green sub-pixels (most noticeable for defects).', textDark: true },
  { name: 'Pure Blue', css: '#0000ff', hint: 'Check blue sub-pixels and uneven patches.' },
  { name: '50% Gray', css: '#808080', hint: 'Spot vertical banding, image retention, or dirty screen effect.' },
];

export function ScreenTest() {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const openFullscreen = async (index: number) => {
    setActiveIndex(index);
    try {
      await document.documentElement.requestFullscreen?.();
    } catch {
      // Fallback: overlay still covers viewport cleanly
    }
  };

  const closeFullscreen = () => {
    setActiveIndex(null);
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  };

  useEffect(() => {
    if (activeIndex === null) return;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeFullscreen();
      } else if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        setActiveIndex((prev) => (prev === null ? 0 : (prev + 1) % SLIDES.length));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setActiveIndex((prev) =>
          prev === null ? 0 : (prev - 1 + SLIDES.length) % SLIDES.length,
        );
      }
    };

    const onFsChange = () => {
      if (!document.fullscreenElement) {
        setActiveIndex(null);
      }
    };

    window.addEventListener('keydown', onKey);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('fullscreenchange', onFsChange);
    };
  }, [activeIndex]);

  const current = activeIndex !== null ? SLIDES[activeIndex] : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => openFullscreen(0)}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-500 to-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 hover:brightness-110 transition cursor-pointer"
        >
          <Maximize2 className="h-4 w-4" />
          Launch Fullscreen Test
        </button>
        <span className="text-xs text-zinc-500">
          Use Arrow keys / Space / Tap to cycle · Esc to exit
        </span>
      </div>

      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
        {SLIDES.map((s, idx) => (
          <button
            key={s.name}
            type="button"
            onClick={() => openFullscreen(idx)}
            className="group rounded-xl border border-white/10 bg-[#050811]/80 p-2 text-left hover:border-blue-400/50 transition cursor-pointer"
          >
            <div
              className="h-10 w-full rounded-lg border border-white/10"
              style={{ backgroundColor: s.css }}
            />
            <div className="mt-1.5 text-[11px] font-medium text-zinc-300 group-hover:text-white truncate">
              {s.name}
            </div>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
        <div className="rounded-xl border border-white/10 bg-[#050811]/80 p-3">
          <div className="text-zinc-500">Screen Resolution</div>
          <div className="mt-0.5 font-semibold tabular-nums text-zinc-100">
            {window.screen.width} × {window.screen.height}
          </div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#050811]/80 p-3">
          <div className="text-zinc-500">Pixel Ratio (DPR)</div>
          <div className="mt-0.5 font-semibold tabular-nums text-zinc-100">
            {window.devicePixelRatio.toFixed(2)}×
          </div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#050811]/80 p-3 col-span-2 sm:col-span-1">
          <div className="text-zinc-500">Color Depth</div>
          <div className="mt-0.5 font-semibold tabular-nums text-zinc-100">
            {window.screen.colorDepth}-bit
          </div>
        </div>
      </div>

      {current &&
        activeIndex !== null &&
        createPortal(
          <div
            onClick={() => setActiveIndex((activeIndex + 1) % SLIDES.length)}
            style={{ backgroundColor: current.css }}
            className="fixed inset-0 z-[100] flex flex-col items-center justify-end p-8 cursor-pointer select-none"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`flex flex-wrap items-center gap-3 rounded-2xl px-4 py-2.5 text-xs font-medium backdrop-blur-md border ${
                current.textDark
                  ? 'bg-black/70 text-white border-white/15'
                  : 'bg-white/15 text-white border-white/20'
              }`}
            >
              <span className="font-semibold">
                {activeIndex + 1}/{SLIDES.length} · {current.name}
              </span>
              <span className="opacity-80 hidden sm:inline">{current.hint}</span>
              <span className="opacity-70">Click or → next</span>
              <button
                type="button"
                onClick={closeFullscreen}
                className="ml-1 inline-flex items-center gap-1 rounded-lg bg-white/20 px-2.5 py-1 hover:bg-white/30 transition cursor-pointer"
              >
                <X className="h-3.5 w-3.5" /> Exit
              </button>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
