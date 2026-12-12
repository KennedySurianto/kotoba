import type { JapaneseInputMode } from "@/lib/japanese/input";

const shortcuts = { hiragana: 1, katakana: 2, kanji: 3 } as const;

export function JapaneseInputModes<Mode extends JapaneseInputMode>({ modes, value, onChange, disabled, tabIndex, onPointerDown }: {
  modes: readonly Mode[];
  value: JapaneseInputMode;
  onChange: (mode: Mode) => void;
  disabled: boolean;
  tabIndex?: number;
  onPointerDown?: () => void;
}) {
  return (
    <div className="japanese-input-modes" role="group" aria-label="Japanese input mode">
      {modes.map((mode) => (
        <button key={mode} type="button" tabIndex={tabIndex} disabled={disabled} aria-pressed={value === mode}
          onPointerDown={onPointerDown} onMouseDown={onPointerDown ? (event) => event.preventDefault() : undefined}
          aria-keyshortcuts={`Alt+${shortcuts[mode]}`} onClick={() => onChange(mode)}>
          {mode.toUpperCase()} <kbd>ALT+{shortcuts[mode]}</kbd>
        </button>
      ))}
    </div>
  );
}
