import type { Ticker } from 'pixi.js';
import { FIXED_DT } from './constants';

export interface LoopCallbacks {
  fixedUpdate: (dt: number) => void;
  renderUpdate: (dt: number) => void;
}

/**
 * Fixed-timestep accumulator (60 Hz) for deterministic extraction & physics maths,
 * paired with variable-rate render updates for smooth animations and particles.
 */
export function attachGameLoop(ticker: Ticker, callbacks: LoopCallbacks): () => void {
  let accumulator = 0;

  const step = (t: Ticker): void => {
    // Clamp frame delta to prevent spiral-of-death after tab switch
    const frameDt = Math.min(t.deltaMS / 1000, 0.1);
    accumulator += frameDt;

    while (accumulator >= FIXED_DT) {
      callbacks.fixedUpdate(FIXED_DT);
      accumulator -= FIXED_DT;
    }

    callbacks.renderUpdate(frameDt);
  };

  ticker.add(step);
  return () => ticker.remove(step);
}
