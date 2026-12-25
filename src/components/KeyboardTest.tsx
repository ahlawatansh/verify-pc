import { useEffect, useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';

interface KeyDef {
  code: string;
  label: string;
  flex?: number;
}

const KEY_ROWS: KeyDef[][] = [
  [
    { code: 'Escape', label: 'Esc' },
    { code: 'F1', label: 'F1' },
    { code: 'F2', label: 'F2' },
    { code: 'F3', label: 'F3' },
    { code: 'F4', label: 'F4' },
    { code: 'F5', label: 'F5' },
    { code: 'F6', label: 'F6' },
    { code: 'F7', label: 'F7' },
    { code: 'F8', label: 'F8' },
    { code: 'F9', label: 'F9' },
    { code: 'F10', label: 'F10' },
    { code: 'F11', label: 'F11' },
    { code: 'F12', label: 'F12' },
  ],
  [
    { code: 'Backquote', label: '`' },
    { code: 'Digit1', label: '1' },
    { code: 'Digit2', label: '2' },
    { code: 'Digit3', label: '3' },
    { code: 'Digit4', label: '4' },
    { code: 'Digit5', label: '5' },
    { code: 'Digit6', label: '6' },
    { code: 'Digit7', label: '7' },
    { code: 'Digit8', label: '8' },
    { code: 'Digit9', label: '9' },
    { code: 'Digit0', label: '0' },
    { code: 'Minus', label: '-' },
    { code: 'Equal', label: '=' },
    { code: 'Backspace', label: 'Bksp', flex: 2 },
  ],
  [
    { code: 'Tab', label: 'Tab', flex: 1.5 },
    { code: 'KeyQ', label: 'Q' },
    { code: 'KeyW', label: 'W' },
    { code: 'KeyE', label: 'E' },
    { code: 'KeyR', label: 'R' },
    { code: 'KeyT', label: 'T' },
    { code: 'KeyY', label: 'Y' },
    { code: 'KeyU', label: 'U' },
    { code: 'KeyI', label: 'I' },
    { code: 'KeyO', label: 'O' },
    { code: 'KeyP', label: 'P' },
    { code: 'BracketLeft', label: '[' },
    { code: 'BracketRight', label: ']' },
    { code: 'Backslash', label: '\\', flex: 1.5 },
  ],
  [
    { code: 'CapsLock', label: 'Caps', flex: 1.75 },
    { code: 'KeyA', label: 'A' },
    { code: 'KeyS', label: 'S' },
    { code: 'KeyD', label: 'D' },
    { code: 'KeyF', label: 'F' },
    { code: 'KeyG', label: 'G' },
    { code: 'KeyH', label: 'H' },
    { code: 'KeyJ', label: 'J' },
    { code: 'KeyK', label: 'K' },
    { code: 'KeyL', label: 'L' },
    { code: 'Semicolon', label: ';' },
    { code: 'Quote', label: "'" },
    { code: 'Enter', label: 'Enter', flex: 2.25 },
  ],
  [
    { code: 'ShiftLeft', label: 'Shift', flex: 2.25 },
    { code: 'KeyZ', label: 'Z' },
    { code: 'KeyX', label: 'X' },
    { code: 'KeyC', label: 'C' },
    { code: 'KeyV', label: 'V' },
    { code: 'KeyB', label: 'B' },
    { code: 'KeyN', label: 'N' },
    { code: 'KeyM', label: 'M' },
    { code: 'Comma', label: ',' },
    { code: 'Period', label: '.' },
    { code: 'Slash', label: '/' },
    { code: 'ShiftRight', label: 'Shift', flex: 2.75 },
  ],
  [
    { code: 'ControlLeft', label: 'Ctrl', flex: 1.25 },
    { code: 'MetaLeft', label: 'Win/⌘', flex: 1.25 },
    { code: 'AltLeft', label: 'Alt', flex: 1.25 },
    { code: 'Space', label: 'Space', flex: 6 },
    { code: 'AltRight', label: 'Alt', flex: 1.25 },
    { code: 'ControlRight', label: 'Ctrl', flex: 1.25 },
    { code: 'ArrowLeft', label: '←' },
    { code: 'ArrowUp', label: '↑' },
    { code: 'ArrowDown', label: '↓' },
    { code: 'ArrowRight', label: '→' },
  ],
];

export function KeyboardTest({ resetSignal = 0 }: { resetSignal?: number }) {
  const [tested, setTested] = useState<Set<string>>(new Set());
  const [active, setActive] = useState<Set<string>>(new Set());
  const [lastKey, setLastKey] = useState<string>('—');
  const [listening, setListening] = useState(true);

  useEffect(() => {
    if (resetSignal === 0) return;
    setTested(new Set());
    setActive(new Set());
    setLastKey('—');
  }, [resetSignal]);

  const totalKeys = useMemo(
    () => KEY_ROWS.reduce((sum, row) => sum + row.length, 0),
    [],
  );

  useEffect(() => {
    if (!listening) return;

    const onDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) {
        e.preventDefault();
      }
      setLastKey(`${e.key === ' ' ? 'Space' : e.key} (${e.code})`);
      setActive((prev) => new Set(prev).add(e.code));
      setTested((prev) => {
        if (prev.has(e.code)) return prev;
        const next = new Set(prev);
        next.add(e.code);
        return next;
      });
    };

    const onUp = (e: KeyboardEvent) => {
      setActive((prev) => {
        if (!prev.has(e.code)) return prev;
        const next = new Set(prev);
        next.delete(e.code);
        return next;
      });
    };

    const onBlur = () => setActive(new Set());

    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [listening]);

  const testedCount = KEY_ROWS.flat().filter((k) => tested.has(k.code)).length;
  const pct = Math.round((testedCount / totalKeys) * 100);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setListening((l) => !l)}
            className={`rounded-lg border px-3 py-1.5 font-medium transition cursor-pointer ${
              listening
                ? 'border-blue-400/40 bg-blue-500/15 text-blue-200'
                : 'border-white/10 bg-white/5 text-zinc-300'
            }`}
          >
            {listening ? '● Listening to keys' : 'Paused — Click to resume'}
          </button>
          <span className="font-medium text-zinc-400">
            Last: <strong className="text-zinc-100">{lastKey}</strong>
          </span>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <span className="font-semibold tabular-nums text-zinc-200">
            {testedCount}/{totalKeys} ({pct}%)
          </span>
          <button
            type="button"
            onClick={() => {
              setTested(new Set());
              setActive(new Set());
              setLastKey('—');
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-zinc-300 hover:text-white transition cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" /> Reset
          </button>
        </div>
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="min-w-[600px] space-y-1.5 rounded-xl border border-white/10 bg-[#050811] p-3">
          {KEY_ROWS.map((row, rIdx) => (
            <div key={rIdx} className="flex gap-1.5">
              {row.map((k) => {
                const isActive = active.has(k.code);
                const isTested = tested.has(k.code);
                return (
                  <div
                    key={k.code}
                    style={{ flex: k.flex ?? 1 }}
                    className={`flex h-9 items-center justify-center rounded-lg border text-[11px] font-semibold select-none transition-all duration-75 ${
                      isActive
                        ? 'border-blue-300 bg-blue-500 text-white scale-[0.95]'
                        : isTested
                          ? 'border-blue-400/45 bg-blue-500/20 text-blue-200'
                          : 'border-white/10 bg-white/[0.03] text-zinc-400'
                    }`}
                  >
                    {k.label}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <p className="text-xs text-zinc-500">
        On mobile devices, use an external keyboard to test keys or focus on Screen, Mic, Speaker, and Network tests.
      </p>
    </div>
  );
}
