import { useEffect, useRef, useState } from 'react';

const PRESETS = [
  '#e2574c', '#e27a4c', '#e2b84c', '#c9e24c', '#47b66a', '#4cc7d0',
  '#4c8de2', '#5a5ee2', '#a66ee2', '#e24c9a', '#f2f2f2', '#8a93a6',
];

const HEX = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i;

/** "#abc", "abc", "AABBCC" → "#aabbcc"; anything else → null. */
export function normalizeHex(raw: string): string | null {
  const m = HEX.exec(raw.trim());
  if (!m) return null;
  const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join('') : m[1];
  return `#${h.toLowerCase()}`;
}

/**
 * Swatch button with a popover that opens on a hex field (the browser's own picker defaults to RGB).
 * Presets below it; the full picker is still there under "More colours".
 */
export default function ColorPicker({ value, label, onChange }: { value: string; label: string; onChange: (hex: string) => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(value);
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setText(value);
    requestAnimationFrame(() => input.current?.select());
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
    // Only when it opens: while typing, the field keeps what's typed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const pick = (hex: string) => {
    setText(hex);
    onChange(hex);
  };
  const valid = normalizeHex(text);

  return (
    <div className="cp" ref={root} onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
      <button
        type="button"
        className="swatch"
        style={{ background: value }}
        aria-label={label}
        aria-expanded={open}
        title={`${label}: ${value}`}
        onClick={() => setOpen((o) => !o)}
      />
      {open && (
        <div className="cp-pop" role="dialog" aria-label={label}>
          <label className="cp-hex">
            <span className="cp-chip" style={{ background: valid ?? value }} />
            <span className="sr-only">Hex colour</span>
            <input
              ref={input}
              value={text}
              spellCheck={false}
              maxLength={7}
              className={valid ? '' : 'bad'}
              onChange={(e) => {
                setText(e.target.value);
                const hex = normalizeHex(e.target.value);
                if (hex && hex.length === 7 && e.target.value.replace('#', '').length === 6) onChange(hex);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && valid) {
                  onChange(valid);
                  setOpen(false);
                }
              }}
            />
          </label>
          <div className="cp-presets">
            {PRESETS.map((p) => (
              <button
                key={p}
                type="button"
                className={`cp-preset ${p === value ? 'on' : ''}`}
                style={{ background: p }}
                aria-label={p}
                title={p}
                onClick={() => pick(p)}
              />
            ))}
          </div>
          <label className="cp-more">
            <input type="color" value={value} onChange={(e) => pick(e.target.value)} />
            More colours…
          </label>
        </div>
      )}
    </div>
  );
}
