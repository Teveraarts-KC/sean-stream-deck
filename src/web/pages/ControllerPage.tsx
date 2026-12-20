import { useEffect, useRef, useState } from 'react';
import { CORNERS, fillDirection, MAX_BARS, MAX_SEGMENTS, MAX_VALUE, NAME_MAX, type Bar, type BarsState, type Corner, type Layout } from '../../shared/types';
import { api } from '../api';
import ColorPicker from '../components/ColorPicker';
import UpdateButton from '../components/UpdateButton';
import VersionCard from '../components/VersionCard';
import { useBars } from '../useBars';

/** New bars cycle through these. */
const PALETTE = ['#e2574c', '#4c8de2', '#47b66a', '#e2b84c', '#a66ee2', '#e27a4c', '#4cc7d0', '#e24c9a'];

const FILL_WORDS = { up: 'upward', down: 'downward', left: 'to the left', right: 'to the right' } as const;
const CORNER_LABEL: Record<Corner, string> = {
  'top-left': 'Top left',
  'top-right': 'Top right',
  'bottom-left': 'Bottom left',
  'bottom-right': 'Bottom right',
};

/**
 * A field that shows the live value until you start typing, then saves on Enter or when you leave it.
 * Escape puts the live value back.
 */
function CommitInput({
  value,
  onCommit,
  type = 'text',
  label,
  className,
  inputRef,
}: {
  value: string | number;
  onCommit: (raw: string) => void;
  type?: 'text' | 'number';
  label: string;
  className?: string;
  inputRef?: React.Ref<HTMLInputElement>;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft !== null && draft !== String(value)) onCommit(draft);
    setDraft(null);
  };
  return (
    <input
      ref={inputRef}
      className={className}
      type={type}
      inputMode={type === 'number' ? 'numeric' : undefined}
      aria-label={label}
      title={label}
      min={type === 'number' ? 0 : undefined}
      max={type === 'number' ? MAX_VALUE : undefined}
      maxLength={type === 'text' ? NAME_MAX : undefined}
      value={draft ?? String(value)}
      onFocus={(e) => {
        setDraft(String(value));
        e.currentTarget.select();
      }}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
        if (e.key === 'Escape') {
          setDraft(null);
          requestAnimationFrame(() => (e.target as HTMLInputElement).blur());
        }
      }}
    />
  );
}

function useDebounced<T>(fn: (v: T) => void, ms: number): (v: T) => void {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);
  return (v: T) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => fnRef.current(v), ms);
  };
}

function BarCard({
  bar,
  index,
  count,
  onMove,
  onError,
  autoFocus,
}: {
  bar: Bar;
  index: number;
  count: number;
  onMove: (from: number, to: number) => void;
  onError: (err: unknown) => void;
  autoFocus: boolean;
}) {
  const [confirming, setConfirming] = useState(false);
  const [color, setColor] = useState<string | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const sendColor = useDebounced((c: string) => {
    api.editBar(bar.id, { color: c }).catch(onError).finally(() => setColor(null));
  }, 150);

  useEffect(() => {
    if (autoFocus) nameRef.current?.focus();
  }, [autoFocus]);

  const swatch = color ?? bar.color;
  const pct = bar.max > 0 ? (bar.current / bar.max) * 100 : 0;
  const change = (delta: number) => api.changeValue(bar.id, delta).catch(onError);
  const edit = (patch: Parameters<typeof api.editBar>[1]) => api.editBar(bar.id, patch).catch(onError);
  const number = (raw: string) => {
    const n = Number(raw.trim());
    return raw.trim() !== '' && Number.isFinite(n) ? n : null;
  };

  return (
    <li className={`card bar-card ${bar.visible ? '' : 'off'}`} style={{ '--bar': swatch } as React.CSSProperties}>
      <div className="bar-top">
        <ColorPicker
          value={swatch}
          label={`Colour of ${bar.name}`}
          onChange={(c) => {
            setColor(c);
            sendColor(c);
          }}
        />
        <CommitInput
          inputRef={nameRef}
          className="name-input"
          label="Name"
          value={bar.name}
          onCommit={(raw) => {
            if (raw.trim()) api.editBar(bar.id, { name: raw }).catch(onError);
          }}
        />
        <button
          type="button"
          className={`btn small toggle ${bar.visible ? 'on' : ''}`}
          aria-pressed={bar.visible}
          onClick={() => api.editBar(bar.id, { visible: !bar.visible }).catch(onError)}
          title={bar.visible ? 'On the stream: click to hide it' : 'Hidden from the stream: click to show it'}
        >
          {bar.visible ? 'Shown' : 'Hidden'}
        </button>
        <div className="move">
          <button type="button" className="icon-btn" disabled={index === 0} onClick={() => onMove(index, index - 1)} aria-label={`Move ${bar.name} up`} title="Move up">
            ▲
          </button>
          <button type="button" className="icon-btn" disabled={index === count - 1} onClick={() => onMove(index, index + 1)} aria-label={`Move ${bar.name} down`} title="Move down">
            ▼
          </button>
        </div>
        {confirming ? (
          <div className="confirm" role="group" aria-label={`Remove ${bar.name}?`}>
            <span>Remove?</span>
            <button type="button" className="btn small danger" onClick={() => api.removeBar(bar.id).catch(onError)}>
              Remove
            </button>
            <button type="button" className="btn small" onClick={() => setConfirming(false)}>
              Keep
            </button>
          </div>
        ) : (
          <button type="button" className="icon-btn" onClick={() => setConfirming(true)} aria-label={`Remove ${bar.name}`} title="Remove">
            ✕
          </button>
        )}
      </div>

      <div className="bar-values">
        <button type="button" className="btn step" onClick={() => change(-5)} disabled={bar.current === 0}>
          −5
        </button>
        <button type="button" className="btn step" onClick={() => change(-1)} disabled={bar.current === 0}>
          −1
        </button>
        <div className="value">
          <CommitInput
            type="number"
            className="num cur"
            label={`Current ${bar.name}`}
            value={bar.current}
            onCommit={(raw) => {
              const n = number(raw);
              if (n !== null) api.setValue(bar.id, n).catch(onError);
            }}
          />
          <span className="slash">/</span>
          <CommitInput
            type="number"
            className="num"
            label={`Max ${bar.name}`}
            value={bar.max}
            onCommit={(raw) => {
              const n = number(raw);
              if (n !== null && n >= 1) api.editBar(bar.id, { max: n }).catch(onError);
            }}
          />
        </div>
        <button type="button" className="btn step" onClick={() => change(1)} disabled={bar.current === bar.max}>
          +1
        </button>
        <button type="button" className="btn step" onClick={() => change(5)} disabled={bar.current === bar.max}>
          +5
        </button>
      </div>
      <div className="mini-track" aria-hidden="true">
        <div className="mini-fill" style={{ width: `${pct}%` }} />
      </div>

      <div className="bar-options">
        <div className="opt">
          <span className="label">Segments</span>
          <button type="button" className="icon-btn" disabled={bar.segments <= 1} onClick={() => edit({ segments: bar.segments - 1 })} aria-label={`Fewer segments for ${bar.name}`}>
            −
          </button>
          <CommitInput
            type="number"
            className="num small"
            label={`Segments of ${bar.name}`}
            value={bar.segments}
            onCommit={(raw) => {
              const n = number(raw);
              if (n !== null) edit({ segments: n });
            }}
          />
          <button type="button" className="icon-btn" disabled={bar.segments >= MAX_SEGMENTS} onClick={() => edit({ segments: bar.segments + 1 })} aria-label={`More segments for ${bar.name}`}>
            +
          </button>
        </div>
        <label className="check">
          <input type="checkbox" checked={bar.showValues} onChange={(e) => edit({ showValues: e.target.checked })} />
          <span>Show current / max</span>
        </label>
      </div>
    </li>
  );
}

function LayoutPanel({ state, onError }: { state: BarsState; onError: (err: unknown) => void }) {
  const { layout } = state;
  const set = (patch: Partial<Layout>) => api.setLayout(patch).catch(onError);
  const dir = fillDirection(layout);
  return (
    <section className="card layout" aria-labelledby="layout-h">
      <h2 id="layout-h">Layout</h2>

      <div className="field">
        <div className="label">Corner</div>
        <div className="corners" role="radiogroup" aria-label="Corner">
          {CORNERS.map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={layout.corner === c}
              className={`corner ${c} ${layout.corner === c ? 'on' : ''}`}
              onClick={() => set({ corner: c })}
              title={CORNER_LABEL[c]}
            >
              <span className="sr-only">{CORNER_LABEL[c]}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <div className="label">Stacking</div>
        <div className="seg" role="radiogroup" aria-label="Stacking">
          <button type="button" role="radio" aria-checked={layout.stack === 'row'} className={`seg-btn ${layout.stack === 'row' ? 'on' : ''}`} onClick={() => set({ stack: 'row' })}>
            <svg width="34" height="24" viewBox="0 0 34 24" aria-hidden="true">
              {[3, 13, 23].map((x) => (
                <rect key={x} x={x} y="2" width="8" height="20" rx="2" fill="none" stroke="currentColor" strokeWidth="1.5" />
              ))}
              {[3, 13, 23].map((x, i) => (
                <rect key={`f${x}`} x={x} y={8 + i * 4} width="8" height={14 - i * 4} rx="2" fill="currentColor" />
              ))}
            </svg>
            <span>
              <b>Row</b>
              <small>side by side, fill up/down</small>
            </span>
          </button>
          <button type="button" role="radio" aria-checked={layout.stack === 'column'} className={`seg-btn ${layout.stack === 'column' ? 'on' : ''}`} onClick={() => set({ stack: 'column' })}>
            <svg width="34" height="24" viewBox="0 0 34 24" aria-hidden="true">
              {[2, 9, 16].map((y) => (
                <rect key={y} x="2" y={y} width="30" height="6" rx="2" fill="none" stroke="currentColor" strokeWidth="1.5" />
              ))}
              {[2, 9, 16].map((y, i) => (
                <rect key={`f${y}`} x="2" y={y} width={24 - i * 7} height="6" rx="2" fill="currentColor" />
              ))}
            </svg>
            <span>
              <b>Column</b>
              <small>under each other, fill left/right</small>
            </span>
          </button>
        </div>
      </div>

      <div className="field">
        <div className="label">Frame</div>
        <div className="seg" role="radiogroup" aria-label="Frame">
          {(['gold', 'silver'] as const).map((f) => (
            <button key={f} type="button" role="radio" aria-checked={layout.frame === f} className={`seg-btn ${layout.frame === f ? 'on' : ''}`} onClick={() => set({ frame: f })}>
              <span className={`metal ${f}`} aria-hidden="true" />
              <span>
                <b>{f === 'gold' ? 'Gold' : 'Silver'}</b>
              </span>
            </button>
          ))}
        </div>
      </div>

      <label className="check">
        <input type="checkbox" checked={layout.reverseFill} onChange={(e) => set({ reverseFill: e.target.checked })} />
        <span>
          Reverse fill <small>· bars now fill {FILL_WORDS[dir]}</small>
        </span>
      </label>

      <label className="check">
        <input type="checkbox" checked={state.overlayHidden} onChange={(e) => api.setHidden(e.target.checked).catch(onError)} />
        <span>
          Hide all bars <small>· fades the whole overlay out</small>
        </span>
      </label>
    </section>
  );
}

function ObsPanel() {
  const url = `${location.origin}/overlay`;
  const [copied, setCopied] = useState(false);
  return (
    <section className="card obs" aria-labelledby="obs-h">
      <h2 id="obs-h">In OBS</h2>
      <div className="url-row">
        <code>{url}</code>
        <button
          type="button"
          className="btn small"
          onClick={() =>
            void navigator.clipboard.writeText(url).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            })
          }
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <ol>
        <li>In OBS, add a <b>Browser</b> source and paste this address as its URL.</li>
        <li>Set width <b>1920</b> and height <b>1080</b>, and put it above your camera.</li>
        <li>Keep this app open while streaming: the bars come from it.</li>
      </ol>
    </section>
  );
}

export default function ControllerPage() {
  const { state, connected } = useBars();
  const [error, setError] = useState<string | null>(null);
  const [newId, setNewId] = useState<string | null>(null);
  const onError = (err: unknown) => setError(err instanceof Error ? err.message : String(err));

  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(null), 5000);
    return () => clearTimeout(t);
  }, [error]);

  const bars = state?.bars ?? [];
  const addBar = () => {
    const color = PALETTE[bars.length % PALETTE.length];
    api
      .addBar({ name: `Bar ${bars.length + 1}`, max: 10, color })
      .then((b) => setNewId(b.id))
      .catch(onError);
  };
  const move = (from: number, to: number) => {
    const ids = bars.map((b) => b.id);
    const [id] = ids.splice(from, 1);
    ids.splice(to, 0, id);
    api.reorder(ids).catch(onError);
  };

  return (
    <div className="page">
      <header className="hdr">
        <h1>Stat Bars</h1>
        <div className="spacer" />
        <UpdateButton />
        <div className="pill" role="status">
          <span className={`led ${connected ? '' : 'lost'}`} />
          {connected ? 'Overlay live' : 'Reconnecting…'}
        </div>
      </header>

      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}

      <main className="cols">
        <section className="bars-col" aria-labelledby="bars-h">
          <div className="col-head">
            <h2 id="bars-h">Bars</h2>
            <span className="muted">
              {bars.length} of {MAX_BARS}
            </span>
          </div>
          {state && bars.length === 0 && (
            <p className="empty">No bars yet. Add one, set it up, then click Hidden to put it on the stream.</p>
          )}
          <ul className="bar-list">
            {bars.map((b, i) => (
              <BarCard key={b.id} bar={b} index={i} count={bars.length} onMove={move} onError={onError} autoFocus={b.id === newId} />
            ))}
          </ul>
          <button type="button" className="btn add" onClick={addBar} disabled={!state || bars.length >= MAX_BARS}>
            + Add bar
          </button>
        </section>

        <aside className="side-col">
          <section className="card preview-card" aria-label="Preview">
            <div className="preview">
              <iframe src="/overlay" title="Overlay preview" />
            </div>
          </section>
          {state && <LayoutPanel state={state} onError={onError} />}
          <ObsPanel />
          <VersionCard />
        </aside>
      </main>
    </div>
  );
}
