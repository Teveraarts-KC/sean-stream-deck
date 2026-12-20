import { randomUUID } from 'node:crypto';
import path from 'node:path';
import {
  CORNERS,
  DEFAULT_LAYOUT,
  DEFAULT_SEGMENTS,
  MAX_SEGMENTS,
  MAX_BARS,
  MAX_VALUE,
  NAME_MAX,
  type Bar,
  type BarsEvent,
  type BarsState,
  type Layout,
} from '../shared/types.js';
import { readJson, writeJson } from './jsonFile.js';

export class InputError extends Error {}

function int(value: unknown, min: number, max: number): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return Math.min(max, Math.max(min, Math.round(value)));
}

/** The API rejects a max below 1 instead of quietly making it 1. */
function validMax(value: unknown): boolean {
  return typeof value === 'number' && Number.isFinite(value) && value >= 1;
}

function cleanName(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  return value.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
}

function cleanColor(value: unknown): string | null {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : null;
}

/** A bar as stored or sent; anything unusable is dropped (on load) or rejected (from the API). */
function cleanBar(raw: Partial<Bar> | null | undefined): Bar | null {
  const max = int(raw?.max, 1, MAX_VALUE);
  const color = cleanColor(raw?.color);
  const name = cleanName(raw?.name);
  if (max === null || color === null || name === null) return null;
  return {
    id: typeof raw?.id === 'string' && raw.id ? raw.id : randomUUID(),
    name,
    max,
    current: int(raw?.current, 0, max) ?? max,
    color,
    visible: raw?.visible !== false,
    showValues: raw?.showValues !== false,
    segments: int(raw?.segments, 1, MAX_SEGMENTS) ?? DEFAULT_SEGMENTS,
  };
}

function cleanLayout(raw: Partial<Layout> | null | undefined, base: Layout): Layout {
  return {
    frame: raw?.frame === 'gold' || raw?.frame === 'silver' ? raw.frame : base.frame,
    corner: CORNERS.includes(raw?.corner as Layout['corner']) ? (raw!.corner as Layout['corner']) : base.corner,
    stack: raw?.stack === 'row' || raw?.stack === 'column' ? raw.stack : base.stack,
    reverseFill: typeof raw?.reverseFill === 'boolean' ? raw.reverseFill : base.reverseFill,
  };
}

/** Live state, written to state.json on every change so a restart picks up where the stream was. */
export class StateStore {
  private state: BarsState;
  private readonly file: string;
  private readonly listeners = new Set<(event: BarsEvent) => void>();

  constructor(dataDir: string) {
    this.file = path.join(dataDir, 'state.json');
    const saved = readJson<Partial<BarsState>>(this.file);
    const bars = (Array.isArray(saved?.bars) ? saved.bars : []).map(cleanBar).filter((b): b is Bar => b !== null);
    this.state = {
      bars: bars.slice(0, MAX_BARS),
      layout: cleanLayout(saved?.layout, DEFAULT_LAYOUT),
      overlayHidden: saved?.overlayHidden === true,
    };
  }

  get(): BarsState {
    return { bars: this.state.bars.map((b) => ({ ...b })), layout: { ...this.state.layout }, overlayHidden: this.state.overlayHidden };
  }

  subscribe(listener: (event: BarsEvent) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  addBar(raw: Partial<Bar>): Bar {
    if (this.state.bars.length >= MAX_BARS) throw new InputError(`At most ${MAX_BARS} bars`);
    const bar = validMax(raw.max) && cleanName(raw.name) ? cleanBar({ ...raw, id: undefined, visible: raw.visible === true }) : null;
    if (!bar) throw new InputError('A bar needs a name, a max of at least 1 and a #rrggbb colour');
    this.state.bars = [...this.state.bars, bar];
    this.changed();
    return { ...bar };
  }

  /** Name, max, colour and visibility. Lowering max also lowers current if needed. */
  editBar(id: string, raw: Partial<Bar>): Bar {
    const bar = this.find(id);
    const next: Bar = { ...bar };
    if (raw.name !== undefined) {
      const name = cleanName(raw.name);
      if (!name) throw new InputError('A bar needs a name');
      next.name = name;
    }
    if (raw.max !== undefined) {
      const max = validMax(raw.max) ? int(raw.max, 1, MAX_VALUE) : null;
      if (max === null) throw new InputError('Max must be a number of at least 1');
      next.max = max;
      next.current = Math.min(next.current, max);
    }
    if (raw.color !== undefined) {
      const color = cleanColor(raw.color);
      if (color === null) throw new InputError('Colour must look like #ff8800');
      next.color = color;
    }
    if (raw.visible !== undefined) next.visible = raw.visible === true;
    if (raw.showValues !== undefined) next.showValues = raw.showValues === true;
    if (raw.segments !== undefined) {
      const segments = int(raw.segments, 1, MAX_SEGMENTS);
      if (segments === null) throw new InputError('Segments must be a number');
      next.segments = segments;
    }
    this.replace(next);
    return { ...next };
  }

  /** Sets current (clamped to 0..max), either absolutely or by a delta. */
  setValue(id: string, { current, delta }: { current?: unknown; delta?: unknown }): Bar {
    const bar = this.find(id);
    const target = typeof delta === 'number' && Number.isFinite(delta) ? bar.current + delta : current;
    const value = int(target, 0, bar.max);
    if (value === null) throw new InputError('Send current or delta as a number');
    if (value !== bar.current) this.replace({ ...bar, current: value });
    return { ...bar, current: value };
  }

  removeBar(id: string): void {
    this.find(id);
    this.state.bars = this.state.bars.filter((b) => b.id !== id);
    this.changed();
  }

  /** New order: must name every bar exactly once. */
  reorder(ids: unknown): void {
    const current = this.state.bars;
    if (!Array.isArray(ids) || ids.length !== current.length || new Set(ids).size !== ids.length) {
      throw new InputError('Send every bar id once');
    }
    const byId = new Map(current.map((b) => [b.id, b]));
    const next = ids.map((id) => byId.get(String(id)));
    if (next.some((b) => !b)) throw new InputError('Unknown bar id');
    this.state.bars = next as Bar[];
    this.changed();
  }

  setLayout(raw: Partial<Layout>): Layout {
    this.state.layout = cleanLayout(raw, this.state.layout);
    this.changed();
    return { ...this.state.layout };
  }

  setHidden(on: boolean): void {
    this.state.overlayHidden = on;
    this.changed();
  }

  private find(id: string): Bar {
    const bar = this.state.bars.find((b) => b.id === id);
    if (!bar) throw new NotFoundError('No such bar');
    return bar;
  }

  private replace(bar: Bar): void {
    this.state.bars = this.state.bars.map((b) => (b.id === bar.id ? bar : b));
    this.changed();
  }

  private changed(): void {
    try {
      writeJson(this.file, this.state);
    } catch (err) {
      // Best effort: the overlay keeps working from memory.
      console.error('Failed to save state:', err);
    }
    const event: BarsEvent = { type: 'state', ...this.get() };
    for (const l of this.listeners) l(event);
  }
}

export class NotFoundError extends Error {}
