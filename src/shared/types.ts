/** Shared between the server (Electron main process) and the web UI. */

export interface Bar {
  id: string;
  name: string;
  current: number;
  max: number;
  /** #rrggbb */
  color: string;
  /** Off: kept in the list but not on the stream. New bars start off, so they can be set up first. */
  visible: boolean;
  /** Show "current / max" next to the bar. */
  showValues: boolean;
  /** How many parts the frame divides the bar into (1 = no dividers). */
  segments: number;
}

export type Corner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

/**
 * row: bars side by side, each filling vertically.
 * column: bars under each other, each filling horizontally.
 */
export type Stack = 'row' | 'column';

/** The frame metal, the same for every bar. */
export type Frame = 'gold' | 'silver';

export interface Layout {
  corner: Corner;
  frame: Frame;
  stack: Stack;
  /** Bars fill away from the screen edge of their corner; this flips that. */
  reverseFill: boolean;
}

export interface BarsState {
  bars: Bar[];
  layout: Layout;
  overlayHidden: boolean;
}

export type BarsEvent = { type: 'state' } & BarsState;

export const CORNERS: Corner[] = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];

export const DEFAULT_LAYOUT: Layout = { corner: 'top-left', frame: 'gold', stack: 'column', reverseFill: false };

export const MAX_BARS = 16;
export const MAX_VALUE = 99999;
export const NAME_MAX = 30;
export const MAX_SEGMENTS = 20;
export const DEFAULT_SEGMENTS = 4;

export const DEFAULT_PORT = 4546;

/** Which way a bar fills: towards the given side. */
export type FillDirection = 'up' | 'down' | 'left' | 'right';

export function fillDirection({ corner, stack, reverseFill }: Pick<Layout, 'corner' | 'stack' | 'reverseFill'>): FillDirection {
  const top = corner.startsWith('top');
  const left = corner.endsWith('left');
  // Away from the screen edge: bottom corners grow up, top corners down; left corners grow right, right ones left.
  const dir: FillDirection = stack === 'row' ? (top ? 'down' : 'up') : left ? 'right' : 'left';
  if (!reverseFill) return dir;
  return ({ up: 'down', down: 'up', left: 'right', right: 'left' } as const)[dir];
}
