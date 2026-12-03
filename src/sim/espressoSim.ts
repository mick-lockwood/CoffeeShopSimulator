import { BREW_CONSTANTS } from '../core/constants';
import type { ShotTastingSlip, StationState, StreamPhase } from '../core/types';
import { getBeanById } from '../data/beans';
import { getRecipeById } from '../data/recipes';
import { computeGrindResistance } from './grinderSim';

export function startEspressoShot(state: StationState): boolean {
  const { portafilter, dripTrayScale, extraction } = state;
  if (extraction.isActive) return false;
  if (portafilter.location !== 'group-head' || !portafilter.lockedInGroupHead) return false;
  if (portafilter.puck.doseGrams < 4 || portafilter.puck.isSpent) return false;
  if (!dripTrayScale.cupPresent) return false;

  extraction.method = 'espresso';
  extraction.isActive = true;
  extraction.elapsedSec = 0;
  extraction.pressureBar = 0;
  extraction.waterTempC = state.boilerTempC;
  extraction.flowRateGramsPerSec = 0;
  extraction.yieldGrams = 0;
  extraction.streamPhase = 'pre-infusion';
  extraction.channellingIntensity = 0;
  extraction.extractionYieldPct = 0;
  extraction.flavourBalance = -1;
  extraction.pourOver = null;

  // Auto-tare drip tray to cup weight when shot starts
  dripTrayScale.grossGrams = BREW_CONSTANTS.cupTareGrams;
  dripTrayScale.tareOffsetGrams = BREW_CONSTANTS.cupTareGrams;
  return true;
}

export function stepEspressoExtraction(state: StationState, dt: number): void {
  const { extraction, portafilter, dripTrayScale } = state;
  if (!extraction.isActive) {
    // Decay group-head pressure smoothly back to 0 when paddle is closed
    extraction.pressureBar = Math.max(0, extraction.pressureBar - dt * 14);
    extraction.flowRateGramsPerSec = 0;
    return;
  }

  const puck = portafilter.puck;
  const bean = getBeanById(puck.beanId ?? state.grinder.activeBeanId);
  extraction.elapsedSec += dt;

  // 1. Pressure ramp: gentle 3-bar pre-infusion, then climb to 9 bar
  const preInfusion = BREW_CONSTANTS.preInfusionSec;
  const targetP =
    extraction.elapsedSec < preInfusion
      ? 2.8 * (extraction.elapsedSec / preInfusion)
      : BREW_CONSTANTS.targetBoilerPressureBar;

  const grindResistance = computeGrindResistance(bean.id, puck.grindSetting);
  const doseFactor = Math.max(0.65, puck.doseGrams / 18.0);
  const tampFactor = 0.55 + puck.tampCompression * 0.45;
  const totalResistance = grindResistance * doseFactor * tampFactor;

  // Low resistance (too coarse / untamped) cannot build full 9 bar
  const achievableP = Math.min(targetP, targetP * Math.min(1.12, 0.35 + totalResistance * 0.72));
  extraction.pressureBar += (achievableP - extraction.pressureBar) * Math.min(1, dt * 4.5);

  // 2. Channelling develops once full pressure hits an uneven/clumped puck
  const pressureRatio = extraction.pressureBar / BREW_CONSTANTS.targetBoilerPressureBar;
  const targetChannel =
    extraction.elapsedSec > preInfusion
      ? Math.max(0, puck.channellingRisk - 0.16) * pressureRatio
      : 0;
  extraction.channellingIntensity += (targetChannel - extraction.channellingIntensity) * Math.min(1, dt * 2.5);

  // 3. Flow rate (g/s): tuned so 18g @ ideal grind & clean prep yields ~36g in 28.5s
  if (extraction.elapsedSec < preInfusion * 0.85) {
    extraction.flowRateGramsPerSec = 0;
  } else {
    const baseIdealFlow = 1.48; // ~36g across ~24.5s post-pre-infusion (~28.5s total)
    const channelBoost = 1 + extraction.channellingIntensity * 1.15;
    // Puck erodes slightly late in the shot, accelerating flow subtly
    const erosionBoost = 1 + Math.min(0.28, extraction.yieldGrams / 160);
    const rawFlow = (baseIdealFlow * pressureRatio * channelBoost * erosionBoost) / Math.max(0.22, totalResistance);
    extraction.flowRateGramsPerSec = Math.max(0.12, Math.min(6.2, rawFlow));
    const deltaGrams = extraction.flowRateGramsPerSec * dt;
    extraction.yieldGrams += deltaGrams;
    dripTrayScale.grossGrams += deltaGrams;
  }

  // 4. Stream phase progression (dark syrup -> tiger-striping -> honey -> blonding)
  extraction.streamPhase = computeStreamPhase(
    extraction.elapsedSec,
    extraction.yieldGrams,
    puck.doseGrams,
    extraction.channellingIntensity,
  );

  // 5. Extraction yield % & flavour balance (-1 sour to +1 bitter)
  const ratio = extraction.yieldGrams / Math.max(1, puck.doseGrams);
  const contactBonus = Math.min(1.25, extraction.elapsedSec / 28);
  const channelLoss = extraction.channellingIntensity * 3.4;
  const ey = (12.2 + ratio * 3.55 + contactBonus * 1.4) * bean.solubility - channelLoss;
  extraction.extractionYieldPct = Math.max(8, Math.min(27, ey));

  // Ideal extraction yield ~19.5–21.0% maps to flavourBalance ~0
  extraction.flavourBalance = Math.max(-1, Math.min(1, (extraction.extractionYieldPct - 20.2) / 3.8));

  // Auto-cutoff if cup overflows (90g)
  if (extraction.yieldGrams >= 90) {
    stopEspressoShot(state);
  }
}

function computeStreamPhase(
  elapsedSec: number,
  yieldGrams: number,
  doseGrams: number,
  channelling: number,
): StreamPhase {
  if (elapsedSec < BREW_CONSTANTS.preInfusionSec * 0.9 || yieldGrams < 0.8) {
    return 'pre-infusion';
  }
  const ratio = yieldGrams / Math.max(1, doseGrams);
  // Channelling causes premature blonding
  const adjustedRatio = ratio + channelling * 0.55;
  if (adjustedRatio < 0.45) return 'dark-syrup';
  if (adjustedRatio < 1.55) return 'tiger-stripe';
  if (adjustedRatio < 2.25) return 'honey';
  return 'blonding';
}

export function stopEspressoShot(state: StationState): ShotTastingSlip | null {
  const { extraction, portafilter } = state;
  if (!extraction.isActive) return null;

  extraction.isActive = false;
  extraction.streamPhase = 'stopped';
  extraction.flowRateGramsPerSec = 0;
  portafilter.puck.isSpent = true;

  const slip = evaluateEspressoShot(state);
  state.lastTastingSlip = slip;
  return slip;
}

export function evaluateEspressoShot(state: StationState): ShotTastingSlip {
  const recipe = getRecipeById('double-espresso');
  const puck = state.portafilter.puck;
  const bean = getBeanById(puck.beanId ?? state.grinder.activeBeanId);
  const ext = state.extraction;

  const doseErr = Math.abs(puck.doseGrams - recipe.targetDoseGrams);
  const yieldErr = Math.abs(ext.yieldGrams - recipe.targetYieldGrams);
  const [minT, maxT] = recipe.targetTimeSec;
  const timeErr = ext.elapsedSec < minT ? minT - ext.elapsedSec : ext.elapsedSec > maxT ? ext.elapsedSec - maxT : 0;

  let score = 100;
  score -= Math.min(20, Math.max(0, doseErr - recipe.doseToleranceGrams) * 10);
  score -= Math.min(28, Math.max(0, yieldErr - recipe.yieldToleranceGrams) * 2.4);
  score -= Math.min(26, timeErr * 3.1);
  score -= ext.channellingIntensity * 28;
  const qualityScore = Math.round(Math.max(5, Math.min(100, score)));

  const channellingDetected = ext.channellingIntensity > 0.24;
  const ratioVal = ext.yieldGrams / Math.max(1, puck.doseGrams);

  let verdict = 'Balanced & Syrupy';
  if (channellingDetected) {
    verdict = 'Channelled — Hollow & Astringent';
  } else if (ext.flavourBalance < -0.35) {
    verdict = 'Under-Extracted — Sharp & Sour';
  } else if (ext.flavourBalance > 0.35) {
    verdict = 'Over-Extracted — Dry & Bitter';
  } else if (qualityScore >= 90) {
    verdict = 'Dialled In — God Shot';
  }

  const notes: string[] = [];
  if (qualityScore >= 82 && !channellingDetected) {
    notes.push(...bean.tastingNotes);
  } else {
    if (ext.flavourBalance < -0.25) notes.push('Bright lemon acidity', 'Thin body');
    if (ext.flavourBalance > 0.25) notes.push('Roasty bitterness', 'Dry finish');
    if (channellingDetected) notes.push('Uneven puck (WDT / level tamp)');
    if (notes.length === 0) notes.push(bean.tastingNotes[0], 'Clean finish');
  }

  return {
    beanName: bean.name,
    doseGrams: Number(puck.doseGrams.toFixed(1)),
    yieldGrams: Number(ext.yieldGrams.toFixed(1)),
    elapsedSec: Number(ext.elapsedSec.toFixed(1)),
    ratioLabel: `1:${ratioVal.toFixed(1)}`,
    extractionYieldPct: Number(ext.extractionYieldPct.toFixed(1)),
    flavourBalance: Number(ext.flavourBalance.toFixed(2)),
    qualityScore,
    verdict,
    notes,
    channellingDetected,
  };
}
