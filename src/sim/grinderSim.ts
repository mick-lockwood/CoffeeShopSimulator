import { BREW_CONSTANTS } from '../core/constants';
import type { StationState } from '../core/types';
import { getBeanById } from '../data/beans';

export function setGrindSetting(state: StationState, nextSetting: number): void {
  const clamped = Math.max(
    BREW_CONSTANTS.minGrindSetting,
    Math.min(BREW_CONSTANTS.maxGrindSetting, Math.round(nextSetting)),
  );
  state.grinder.grindSetting = clamped;
}

export function loadHopperFromBenchScale(state: StationState, netBeanGrams: number): boolean {
  if (netBeanGrams <= 0.1) return false;
  state.grinder.hopperGrams += netBeanGrams;
  return true;
}

/**
 * Steps the burr grinder when active and the portafilter sits on the dosing fork.
 * Returns grams freshly ground this tick so rendering can spawn falling grounds.
 */
export function stepGrinder(state: StationState, dt: number): { groundDelta: number; finished: boolean } {
  const { grinder, portafilter } = state;
  if (!grinder.isGrinding) return { groundDelta: 0, finished: false };

  if (portafilter.location !== 'grinder-fork' || portafilter.puck.isSpent) {
    grinder.isGrinding = false;
    return { groundDelta: 0, finished: false };
  }

  if (grinder.hopperGrams <= 0.01) {
    grinder.hopperGrams = 0;
    grinder.isGrinding = false;
    return { groundDelta: 0, finished: true };
  }

  // Finer grinds take slightly longer to pass through the burrs
  const fineFactor = 0.72 + (grinder.grindSetting / 100) * 0.55;
  const rate = BREW_CONSTANTS.grindRateGramsPerSec * fineFactor;
  const delta = Math.min(grinder.hopperGrams, rate * dt);

  grinder.hopperGrams = Math.max(0, grinder.hopperGrams - delta);
  portafilter.puck.beanId = grinder.activeBeanId;
  portafilter.puck.doseGrams += delta;
  portafilter.puck.grindSetting = grinder.grindSetting;

  const finished = grinder.hopperGrams <= 0.01;
  if (finished) {
    grinder.hopperGrams = 0;
    grinder.isGrinding = false;
  }

  return { groundDelta: delta, finished };
}

/**
 * Computes hydraulic resistance multiplier from grind size relative to the active bean's
 * ideal espresso dial-in point. Lower grindSetting = finer = higher resistance.
 */
export function computeGrindResistance(beanId: string, grindSetting: number): number {
  const bean = getBeanById(beanId);
  const delta = grindSetting - bean.idealGrindSetting.espresso;
  // Exponential resistance curve: +8 clicks coarser halves resistance, -8 clicks chokes
  return Math.pow(2, -delta / 9.5);
}
