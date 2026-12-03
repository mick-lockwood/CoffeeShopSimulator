import type { PourOverStationState, StationState } from '../core/types';
import { getBeanById } from '../data/beans';

export function createInitialPourOverState(): PourOverStationState {
  return {
    filterPlaced: false,
    filterRinsed: false,
    rinseWaterMl: 0,
    beanId: null,
    doseGrams: 0,
    grindSetting: 62,
    waterPouredGrams: 0,
    yieldGrams: 0,
    slurryLevelMl: 0,
    bloomProgress: 0,
    concentricCoverage: 0,
    elapsedSec: 0,
    isPouring: false,
    kettleTempC: 94.0,
    completed: false,
  };
}

export function placePaperFilter(state: StationState): boolean {
  const po = state.pourOverStation;
  if (po.filterPlaced || state.stock.paperFilters <= 0) return false;
  state.stock.paperFilters -= 1;
  po.filterPlaced = true;
  po.filterRinsed = false;
  po.rinseWaterMl = 0;
  po.completed = false;
  return true;
}

export function dosePourOverGrounds(state: StationState): boolean {
  const po = state.pourOverStation;
  if (!po.filterPlaced || po.doseGrams > 0.5) return false;
  const beanId = state.grinder.activeBeanId;
  const available = state.stock.beansGrams[beanId] ?? 0;
  const dose = Math.min(15.0, available);
  if (dose < 10) return false;

  state.stock.beansGrams[beanId] = Math.max(0, available - dose);
  po.beanId = beanId;
  po.doseGrams = dose;
  po.grindSetting = state.grinder.grindSetting;
  po.waterPouredGrams = 0;
  po.yieldGrams = 0;
  po.slurryLevelMl = 0;
  po.bloomProgress = 0;
  po.concentricCoverage = 0.25;
  po.elapsedSec = 0;
  po.completed = false;
  return true;
}

export function resetPourOver(state: StationState): void {
  state.pourOverStation = createInitialPourOverState();
}

/**
 * Steps gooseneck kettle pouring at normalised dripper coordinates (-1..1).
 * Before dosing: rinses the paper filter.
 * After dosing: pours hot water, builds CO2 bloom, and tracks concentric swirl evenness.
 */
export function applyKettlePourStep(
  state: StationState,
  dt: number,
  normX: number,
  normY: number,
  speedNorm: number,
): void {
  const po = state.pourOverStation;
  if (!po.filterPlaced || po.completed) return;

  const radius = Math.hypot(normX, normY);
  if (radius > 1.15) return;

  po.isPouring = true;

  // Stage 1: Paper filter pre-wet rinse (before grounds are added)
  if (po.doseGrams < 1) {
    po.rinseWaterMl = Math.min(60, po.rinseWaterMl + 48 * dt);
    if (po.rinseWaterMl >= 35) {
      po.filterRinsed = true;
    }
    return;
  }

  // Stage 2: Active pour-over brewing (~11 g/s gooseneck stream)
  const pourRate = 11.5;
  const deltaWater = pourRate * dt;
  po.waterPouredGrams += deltaWater;
  po.slurryLevelMl = Math.min(130, po.slurryLevelMl + deltaWater);

  // Reward steady concentric circles in the 0.2–0.85 radial band
  const inRing = radius >= 0.18 && radius <= 0.88;
  const movingSmoothly = speedNorm >= 0.15 && speedNorm <= 1.6;
  const coverageDelta = inRing && movingSmoothly ? 0.22 * dt : -0.05 * dt;
  po.concentricCoverage = Math.max(0.1, Math.min(1, po.concentricCoverage + coverageDelta));
}

export function stepPourOverDrawdown(state: StationState, dt: number): void {
  const po = state.pourOverStation;
  if (!po.filterPlaced || po.doseGrams < 1 || po.completed) return;

  if (po.waterPouredGrams > 1) {
    po.elapsedSec += dt;
  }

  // CO2 bloom progresses once initial ~30–45g wets the bed
  if (po.waterPouredGrams >= 25 && po.bloomProgress < 1) {
    const bloomSpeed = po.slurryLevelMl > 85 ? 0.045 : 0.095; // flooding early slows proper bloom
    po.bloomProgress = Math.min(1, po.bloomProgress + bloomSpeed * dt);
  }

  // Gravity drawdown governed by grind setting relative to bean's ideal pour-over setting (~62)
  if (po.slurryLevelMl > 0.2) {
    const bean = getBeanById(po.beanId ?? state.grinder.activeBeanId);
    const grindDelta = po.grindSetting - bean.idealGrindSetting['pour-over'];
    // Coarser -> faster drawdown; finer -> chokes/stalls
    const permeability = Math.max(0.28, Math.min(2.4, Math.pow(2, grindDelta / 18)));
    const headPressure = 0.45 + (po.slurryLevelMl / 120) * 1.1;
    const drainRate = 2.65 * permeability * headPressure;
    const drained = Math.min(po.slurryLevelMl, drainRate * dt);
    po.slurryLevelMl = Math.max(0, po.slurryLevelMl - drained);
    po.yieldGrams += drained * 0.88; // grounds retain ~2x their weight in water
  }

  po.isPouring = false;
}
