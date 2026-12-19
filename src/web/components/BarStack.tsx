import { useEffect, useRef } from 'react';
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

  const name = <span className="sb-name">{bar.name}</span>;
  const value = (
    <span className="sb-val">
      {bar.current}
      <span className="sb-max"> / {bar.max}</span>
    </span>
  );
  const track = (
    <div className="sb-track">
      <div className={`sb-fill to-${dir}`} style={fill} />
    </div>
  );

  return (
    <div ref={ref} className={`sb ${vertical ? 'sb-v' : 'sb-h'}`} style={{ '--bar': bar.color } as React.CSSProperties}>
      {vertical ? (
        <>
          <div className="sb-label">
            {name}
            {value}
          </div>
          {track}
        </>
      ) : (
        <>
          {name}
          {track}
          {value}
        </>
      )}
    </div>
  );
}

/** The visible bars, stacked in the chosen corner. Used by the overlay (and so by the preview, which embeds it). */
export default function BarStack({ bars, layout, hidden }: { bars: Bar[]; layout: Layout; hidden: boolean }) {
  return (
    <div className={`stack ${layout.stack} ${layout.corner} ${hidden ? 'hidden' : ''}`}>
      {bars
        .filter((b) => b.visible)
        .map((b) => (
          <BarView key={b.id} bar={b} layout={layout} />
        ))}
    </div>
  );
}
