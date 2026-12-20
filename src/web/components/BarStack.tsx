import { useEffect, useLayoutEffect, useRef } from 'react';
import { fillDirection, type Bar, type Layout } from '../../shared/types';

/** The bar slides to its new value; meanwhile the whole bar dips down and comes back so you see which one changed. */
const DIP = [
  { transform: 'translateY(0)' },
  { transform: 'translateY(14px)', offset: 0.35 },
  { transform: 'translateY(0)' },
];
const DIP_MS = 520;

function percent(bar: Bar): number {
  return bar.max > 0 ? Math.max(0, Math.min(100, (bar.current / bar.max) * 100)) : 0;
}

function BarView({ bar, layout }: { bar: Bar; layout: Layout }) {
  const ref = useRef<HTMLDivElement>(null);
  const last = useRef(bar.current);

  useEffect(() => {
    if (last.current !== bar.current) ref.current?.animate(DIP, { duration: DIP_MS, easing: 'ease-out' });
    last.current = bar.current;
  }, [bar.current]);

  const dir = fillDirection(layout);
  const vertical = dir === 'up' || dir === 'down';
  const pct = `${percent(bar)}%`;
  const fill = vertical ? { height: pct } : { width: pct };

  // The inner spans are measured by BarStack, so every bar's name and value columns get the widest one's width.
  const name = (
    <span className="sb-name">
      <span className="sb-measure">{bar.name}</span>
    </span>
  );
  const value = (
    <span className="sb-val">
      <span className="sb-measure">
        {bar.current}
        <span className="sb-max"> / {bar.max}</span>
      </span>
    </span>
  );
  // Sean's mock-up: a metal frame shaped like a long hexagon (pointed ends), stone inside, and thin metal pins
  // between the segments that stick out past the frame. The middle pin (even segment counts) has pointed tips.
  const along = vertical ? 'top' : 'left';
  const pins = Array.from({ length: Math.max(0, bar.segments - 1) }, (_, i) => (i + 1) / bar.segments);
  const middle = (at: number) => Math.abs(at - 0.5) < 1e-9;
  const track = (
    <div className="sb-track">
      <div className="fb-frame">
        <div className="fb-inner">
          <div className={`sb-fill to-${dir}`} style={fill} />
        </div>
      </div>
      {pins.map((at) => (
        <span
          key={at}
          className={`fb-pin ${middle(at) ? 'mid' : ''}`}
          style={{ [along]: `calc(var(--tip) + (100% - 2 * var(--tip)) * ${at})` }}
        />
      ))}
    </div>
  );

  return (
    <div ref={ref} className={`sb ${vertical ? 'sb-v' : 'sb-h'}`} style={{ '--bar': bar.color } as React.CSSProperties}>
      {vertical ? (
        <>
          <div className="sb-label">
            {name}
            {/* Hidden numbers keep their space here, so this bar stays in line with the others. */}
            {bar.showValues ? value : <span className="sb-val-space">{value}</span>}
          </div>
          {track}
        </>
      ) : (
        <>
          {name}
          {track}
          {bar.showValues && value}
        </>
      )}
    </div>
  );
}

/** The visible bars, stacked in the chosen corner. Used by the overlay (and so by the preview, which embeds it). */
/** Column mode: names (and values) line up, and their column is as wide as the longest one. */
function useColumnWidths(ref: React.RefObject<HTMLDivElement | null>, deps: unknown[]) {
  useLayoutEffect(() => {
    const stack = ref.current;
    if (!stack) return;
    const measure = () => {
      // Back to natural widths first: a fixed column would cap the text inside it and never let it grow.
      stack.style.removeProperty('--name-w');
      stack.style.removeProperty('--val-w');
      // offsetWidth is layout size, so the stage's scale() doesn't skew it.
      const widest = (sel: string) => Math.max(0, ...[...stack.querySelectorAll<HTMLElement>(sel)].map((el) => el.offsetWidth));
      stack.style.setProperty('--name-w', `${Math.ceil(widest('.sb-name > .sb-measure'))}px`);
      stack.style.setProperty('--val-w', `${Math.ceil(widest('.sb-val > .sb-measure'))}px`);
    };
    measure();
    // Measure again once the web font is in, in case it arrived after the first layout.
    void document.fonts?.ready.then(measure);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

/** The visible bars, stacked in the chosen corner. Used by the overlay (and so by the preview, which embeds it). */
export default function BarStack({ bars, layout, hidden }: { bars: Bar[]; layout: Layout; hidden: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const visible = bars.filter((b) => b.visible);
  useColumnWidths(ref, [visible.map((b) => `${b.name}|${b.current}|${b.max}`).join('\n'), layout.stack, layout.corner, layout.reverseFill, visible.map((b) => b.showValues).join()]);
  return (
    <div ref={ref} className={`stack ${layout.stack} ${layout.corner} frame-${layout.frame} ${hidden ? 'hidden' : ''}`}>
      {visible.map((b) => (
        <BarView key={b.id} bar={b} layout={layout} />
      ))}
    </div>
  );
}
