import type { ShotTastingSlip, StationState } from '../core/types';
import { getBeanById } from '../data/beans';
import { evaluateEspressoShot } from './espressoSim';

/**
 * Evaluates a finished milk coffee (Flat White / Latte / Cappuccino)
 * combining the pulled espresso shot with steamed milk temperature & microfoam texture.
 */
export function evaluateMilkDrink(state: StationState): ShotTastingSlip {
  const base = state.lastTastingSlip ?? evaluateEspressoShot(state);
  const sw = state.steamWand;

  const temp = sw.milkTempC;
  const foam = sw.microfoamQuality;
  const tempErr = temp < 60 ? 60 - temp : temp > 65 ? temp - 65 : 0;

  let milkScore = 100;
  milkScore -= Math.min(45, tempErr * 3.2);
  if (sw.scorched) milkScore -= 30;
  if (!sw.purgedRecently) milkScore -= 10;
  milkScore -= Math.max(0, 0.72 - foam) * 40;
  milkScore = Math.max(10, Math.min(100, milkScore));

  const drinkTitle =
    foam >= 0.72 ? 'Cappuccino' : foam >= 0.42 ? 'Latte' : 'Flat White';

  const combined = Math.round(base.qualityScore * 0.55 + milkScore * 0.45);
  let verdict = `Silky ${drinkTitle}`;
  if (sw.scorched) verdict = `Scorched Milk (${Math.round(temp)}°C)`;
  else if (temp < 52) verdict = `Lukewarm ${drinkTitle} (${Math.round(temp)}°C)`;
  else if (combined >= 90) verdict = `Cafe-Grade ${drinkTitle}`;

  const notes: string[] = [...base.notes.slice(0, 2)];
  notes.push(`Milk ${Math.round(temp)}°C • Foam ${Math.round(foam * 100)}%`);
  if (!sw.purgedRecently) notes.push('Unpurged wand (watery)');

  return {
    ...base,
    drinkTitle,
    qualityScore: combined,
    verdict,
    notes,
  };
}

/**
 * Evaluates a finished Long Black (espresso topped with hot water).
 */
export function evaluateLongBlack(state: StationState): ShotTastingSlip {
  const base = state.lastTastingSlip ?? evaluateEspressoShot(state);
  return {
    ...base,
    drinkTitle: 'Long Black',
    verdict: base.qualityScore >= 85 ? 'Clean & Aromatic Long Black' : base.verdict,
    notes: [...base.notes.slice(0, 2), 'Lengthened with 93°C water'],
  };
}

/**
 * Evaluates a completed V60 Pour-Over brew (target: 15g dose -> ~240g yield in 140–185s).
 */
export function evaluatePourOver(state: StationState): ShotTastingSlip {
  const po = state.pourOverStation;
  const bean = getBeanById(po.beanId ?? state.grinder.activeBeanId);

  const ratio = po.yieldGrams / Math.max(1, po.doseGrams);
  const grindDelta = Math.abs(po.grindSetting - bean.idealGrindSetting['pour-over']);

  let score = 100;
  if (!po.filterRinsed) score -= 12;
  score -= Math.min(24, Math.abs(po.yieldGrams - 235) * 0.35);
  score -= Math.min(20, grindDelta * 0.9);
  score -= (1 - po.bloomProgress) * 18;
  score -= (1 - po.concentricCoverage) * 22;
  const qualityScore = Math.round(Math.max(10, Math.min(100, score)));

  const ey = Math.max(14, Math.min(25, (15.8 + (ratio / 16) * 4.4) * bean.solubility));
  const balance = Number(Math.max(-1, Math.min(1, (ey - 20.2) / 3.4)).toFixed(2));

  let verdict = 'Tea-Like & Balanced';
  if (!po.filterRinsed) verdict = 'Papery — Rinse Filter First';
  else if (po.grindSetting < 42) verdict = 'Too Fine — Muddy & Bitter';
  else if (qualityScore >= 90) verdict = 'Clarity Bomb — Sweet & Bright';
  else if (balance < -0.3) verdict = 'Thin & Under-Extracted';
  else if (balance > 0.3) verdict = 'Astringent & Over-Extracted';

  const notes: string[] = [];
  if (qualityScore >= 80) notes.push(...bean.tastingNotes.slice(0, 2));
  else notes.push(`Bloom ${Math.round(po.bloomProgress * 100)}%`, `Swirl ${Math.round(po.concentricCoverage * 100)}%`);
  if (!po.filterRinsed) notes.push('Unrinsed paper taste');

  return {
    beanName: bean.name,
    drinkTitle: 'V60 Pour-Over',
    doseGrams: Number(po.doseGrams.toFixed(1)),
    yieldGrams: Number(po.yieldGrams.toFixed(1)),
    elapsedSec: Number(po.elapsedSec.toFixed(1)),
    ratioLabel: `1:${ratio.toFixed(1)}`,
    extractionYieldPct: Number(ey.toFixed(1)),
    flavourBalance: balance,
    qualityScore,
    verdict,
    notes,
    channellingDetected: po.concentricCoverage < 0.45,
  };
}
