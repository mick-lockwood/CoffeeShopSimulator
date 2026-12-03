import type { Bean } from '../core/types';

export const BEANS: readonly Bean[] = [
  {
    id: 'house-hills',
    name: 'Hills House Blend',
    origin: 'Brazil / Colombia',
    process: 'washed',
    roast: 'medium',
    tastingNotes: ['Dark Chocolate', 'Toasted Hazelnut', 'Caramel'],
    idealGrindSetting: { espresso: 24, 'pour-over': 64 },
    solubility: 1.0,
    costPerKgCents: 3800,
    unlockCostCents: 0,
  },
  {
    id: 'ethiopia-guji',
    name: 'Guji Highland',
    origin: 'Ethiopia, Guji',
    process: 'natural',
    roast: 'light',
    tastingNotes: ['Bergamot', 'White Peach', 'Honeyed Florals'],
    idealGrindSetting: { espresso: 19, 'pour-over': 60 },
    solubility: 0.91,
    costPerKgCents: 5600,
    unlockCostCents: 6500,
  },
  {
    id: 'colombia-huila',
    name: 'Finca El Paraiso',
    origin: 'Colombia, Huila',
    process: 'honey',
    roast: 'medium-light',
    tastingNotes: ['Blood Orange', 'Panela', 'Milk Chocolate'],
    idealGrindSetting: { espresso: 22, 'pour-over': 62 },
    solubility: 0.97,
    costPerKgCents: 4900,
    unlockCostCents: 4500,
  },
];

export function getBeanById(id: string): Bean {
  return BEANS.find((b) => b.id === id) ?? BEANS[0];
}
