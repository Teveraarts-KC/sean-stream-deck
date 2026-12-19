import { useEffect, useState } from 'react';
import BarStack from '../components/BarStack';
import { useBars } from '../useBars';

/** The overlay is laid out on a 1920×1080 stage and scaled to whatever size OBS (or the preview) gives it. */
const STAGE_W = 1920;
const STAGE_H = 1080;

function useStageScale(): number {
  const [scale, setScale] = useState(() => Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H));
  useEffect(() => {
    const onResize = () => setScale(Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return scale;
}

export default function OverlayPage() {
  const scale = useStageScale();
  const { state } = useBars();

  useEffect(() => {
    document.body.classList.add('overlay-mode');
    return () => document.body.classList.remove('overlay-mode');
  }, []);

  return (
    <div className="stage" style={{ width: STAGE_W, height: STAGE_H, transform: `scale(${scale})` }}>
      {state && <BarStack bars={state.bars} layout={state.layout} hidden={state.overlayHidden} />}
    </div>
  );
}
