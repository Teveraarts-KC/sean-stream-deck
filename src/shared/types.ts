/** Shared between the server (Electron main process) and the web UI. */

export interface Bar {
  id: string;
  name: string;
  current: number;
  max: number;
  /** #rrggbb */
  color: string;
  /** Off: kept in the list but not on the stream. */
  visible: boolean;
}

export type Corner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

/**
 * row: bars side by side, each filling vertically.
 * column: bars under each other, each filling horizontally.
 */
export type Stack = 'row' | 'column';

export interface Layout {
  corner: Corner;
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

export const DEFAULT_LAYOUT: Layout = { corner: 'top-left', stack: 'column', reverseFill: false };

export const MAX_BARS = 16;
export const MAX_VALUE = 99999;
export const NAME_MAX = 30;

export const DEFAULT_PORT = 4546;

/** Which way a bar fills: towards the given side. */
export type FillDirection = 'up' | 'down' | 'left' | 'right';

export function fillDirection({ corner, stack, reverseFill }: Layout): FillDirection {
  const top = corner.startsWith('top');
  const left = corner.endsWith('left');
  // Away from the screen edge: bottom corners grow up, top corners down; left corners grow right, right ones left.
  const dir: FillDirection = stack === 'row' ? (top ? 'down' : 'up') : left ? 'right' : 'left';
  if (!reverseFill) return dir;
  return ({ up: 'down', down: 'up', left: 'right', right: 'left' } as const)[dir];
}
