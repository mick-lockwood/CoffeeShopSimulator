export type RoastLevel = 'light' | 'medium-light' | 'medium' | 'medium-dark';
export type BrewMethod = 'espresso' | 'pour-over';
export type MilkType = 'full-cream' | 'oat' | 'soy' | 'almond' | 'none';
export type CupSize = 'small' | 'regular' | 'large';
export type DrinkTemperature = 'hot' | 'iced';

export interface Bean {
  readonly id: string;
  readonly name: string;
  readonly origin: string;
  readonly process: 'washed' | 'natural' | 'honey' | 'anaerobic';
  readonly roast: RoastLevel;
  readonly tastingNotes: readonly string[];
  /** Ideal grind dial position (1 = finest, 100 = coarsest). */
  readonly idealGrindSetting: Record<BrewMethod, number>;
  /** Solubility modifier affecting extraction speed (0.85–1.15). */
  readonly solubility: number;
  /** Wholesale cost per 1000g in cents (AUD). */
  readonly costPerKgCents: number;
  readonly unlockCostCents: number;
}

export interface DrinkRecipe {
  readonly id: string;
  readonly name: string;
  readonly method: BrewMethod;
  readonly defaultSize: CupSize;
  readonly supportsIced: boolean;
  readonly requiresMilk: boolean;
  readonly targetDoseGrams: number;
  readonly doseToleranceGrams: number;
  readonly targetYieldGrams: number;
  readonly yieldToleranceGrams: number;
  readonly targetTimeSec: readonly [min: number, max: number];
  readonly milkSpec?: {
    readonly targetTempC: readonly [min: number, max: number];
    readonly targetMicrofoam: readonly [min: number, max: number];
    readonly volumeMl: number;
  };
  readonly basePriceCents: number;
}

export interface Order {
  readonly id: string;
  readonly docketNumber: number;
  readonly customerId: string;
  readonly recipeId: string;
  readonly beanId: string;
  readonly size: CupSize;
  readonly milk: MilkType;
  readonly temperature: DrinkTemperature;
  readonly modifiers: readonly ('extra-hot' | 'decaf' | 'double-shot' | 'half-strength')[];
  readonly placedAtSec: number;
  readonly maxPatienceSec: number;
  readonly status: 'queuing' | 'rung-up' | 'pinned' | 'served' | 'abandoned';
  readonly priceCents: number;
}

export type StreamPhase =
  | 'pre-infusion'
  | 'dark-syrup'
  | 'tiger-stripe'
  | 'honey'
  | 'blonding'
  | 'stopped';

export interface PuckClump {
  readonly id: number;
  /** Normalised polar coordinates inside the basket (-1..1). */
  readonly x: number;
  readonly y: number;
  /** 0 = broken & level, 1 = dense clump. */
  severity: number;
  readonly radius: number;
}

export interface PuckState {
  beanId: string | null;
  doseGrams: number;
  grindSetting: number;
  /** 0 = heavily clumped, 1 = evenly distributed via WDT. */
  distributionScore: number;
  /** 0 = untamped, 1 = ideal tamp compression. */
  tampCompression: number;
  /** Degrees off-level (-15 to +15); magnitude drives channelling. */
  tampTiltDeg: number;
  /** Derived 0–1 probability/severity of channelling jets during pull. */
  channellingRisk: number;
  isSpent: boolean;
  clumps: PuckClump[];
}

export interface ExtractionState {
  method: BrewMethod;
  isActive: boolean;
  elapsedSec: number;
  pressureBar: number;
  waterTempC: number;
  flowRateGramsPerSec: number;
  yieldGrams: number;
  streamPhase: StreamPhase;
  channellingIntensity: number;
  /** Calculated extraction yield percentage (ideal ~18–22%). */
  extractionYieldPct: number;
  /** Balance score: -1 = sour/under-extracted, 0 = sweet spot, +1 = bitter/over-extracted. */
  flavourBalance: number;
  pourOver: {
    filterRinsed: boolean;
    bloomProgress: number;
    slurryLevelMl: number;
    concentricCoverage: number;
  } | null;
}

export type PortafilterLocation =
  | 'cradle'
  | 'grinder-fork'
  | 'prep-mat'
  | 'group-head'
  | 'knock-box';

export interface ShotTastingSlip {
  readonly beanName: string;
  readonly doseGrams: number;
  readonly yieldGrams: number;
  readonly elapsedSec: number;
  readonly ratioLabel: string;
  readonly extractionYieldPct: number;
  readonly flavourBalance: number;
  readonly qualityScore: number; // 0–100
  readonly verdict: string;
  readonly notes: readonly string[];
  readonly channellingDetected: boolean;
}

export interface StationState {
  dayNumber: number;
  phase: 'pre-open' | 'service' | 'closing' | 'end-of-day';
  doorSignOpen: boolean;
  boilerPressureBar: number;
  boilerTempC: number;
  benchScale: {
    grossGrams: number;
    tareOffsetGrams: number;
    timerSec: number;
    timerRunning: boolean;
    cupWeightGrams: number;
  };
  grinder: {
    activeBeanId: string;
    hopperGrams: number;
    grindSetting: number;
    isGrinding: boolean;
    groundBufferGrams: number;
  };
  portafilter: {
    location: PortafilterLocation;
    lockedInGroupHead: boolean;
    lockTwistProgress: number; // 0 = inserted, 1 = fully locked
    puck: PuckState;
  };
  dripTrayScale: {
    cupPresent: boolean;
    grossGrams: number;
    tareOffsetGrams: number;
  };
  steamWand: {
    purgedRecently: boolean;
    steamOpen: boolean;
    pitcherMilkType: MilkType;
    milkTempC: number;
    microfoamQuality: number;
    vortexStability: number;
    scorched: boolean;
  };
  extraction: ExtractionState;
  lastTastingSlip: ShotTastingSlip | null;
  stock: {
    beansGrams: Record<string, number>;
    milkMl: Record<Exclude<MilkType, 'none'>, number>;
    paperFilters: number;
  };
  cleanliness: {
    groupHeadBackflushed: boolean;
    steamWandWiped: boolean;
    benchWiped: boolean;
  };
}
