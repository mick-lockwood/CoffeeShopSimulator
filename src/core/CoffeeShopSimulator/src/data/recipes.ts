import type { DrinkRecipe } from '../core/types';

export const RECIPES: readonly DrinkRecipe[] = [
  {
    id: 'double-espresso',
    name: 'Double Espresso',
    method: 'espresso',
    defaultSize: 'small',
    supportsIced: true,
    requiresMilk: false,
    targetDoseGrams: 18.0,
    doseToleranceGrams: 0.2,
    targetYieldGrams: 36.0,
    yieldToleranceGrams: 2.0,
    targetTimeSec: [27, 30],
    basePriceCents: 450,
  },
  {
    id: 'long-black',
    name: 'Long Black',
    method: 'espresso',
    defaultSize: 'regular',
    supportsIced: true,
    requiresMilk: false,
    targetDoseGrams: 18.0,
    doseToleranceGrams: 0.3,
    targetYieldGrams: 36.0,
    yieldToleranceGrams: 2.5,
    targetTimeSec: [26, 31],
    basePriceCents: 480,
  },
  {
    id: 'flat-white',
    name: 'Flat White',
    method: 'espresso',
    defaultSize: 'regular',
    supportsIced: false,
    requiresMilk: true,
    targetDoseGrams: 18.0,
    doseToleranceGrams: 0.3,
    targetYieldGrams: 36.0,
    yieldToleranceGrams: 2.5,
    targetTimeSec: [26, 31],
    milkSpec: {
      targetTempC: [60, 65],
      targetMicrofoam: [0.35, 0.55],
      volumeMl: 140,
    },
    basePriceCents: 520,
  },
];

export function getRecipeById(id: string): DrinkRecipe {
  return RECIPES.find((r) => r.id === id) ?? RECIPES[0];
}
