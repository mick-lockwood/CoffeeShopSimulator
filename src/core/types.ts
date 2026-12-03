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
  readonly idealGrindSetting: Record<BrewMethod, number>;
  readonly solubility: number;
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
  readonly x: number;
  readonly y: number;
  severity: number;
  readonly radius: number;
}

export interface PuckState {
  beanId: string | null;
  doseGrams: number;
  grindSetting: number;
  distributionScore: number;
  tampCompression: number;
  tampTiltDeg: number;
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
  extractionYieldPct: number;
  flavourBalance: number;
  pourOver: {
    filterRinsed: boolean;
    bloomProgress: number;
    slurryLevelMl: number;
    concentricCoverage: number;
  } | null;
}

export interface PourOverStationState {
  filterPlaced: boolean;
  filterRinsed: boolean;
  rinseWaterMl: number;
  beanId: string | null;
  doseGrams: number;
  grindSetting: number;
  waterPouredGrams: number;
  yieldGrams: number;
  slurryLevelMl: number;
  bloomProgress: number;
  concentricCoverage: number;
  elapsedSec: number;
  isPouring: boolean;
  kettleTempC: number;
  completed: boolean;
}

export type PortafilterLocation =
  | 'cradle'
  | 'grinder-fork'
  | 'prep-mat'
  | 'group-head'
  | 'knock-box';

export interface ShotTastingSlip {
  readonly beanName: string;
  readonly drinkTitle?: string;
  readonly doseGrams: number;
  readonly yieldGrams: number;
  readonly elapsedSec: number;
  readonly ratioLabel: string;
  readonly extractionYieldPct: number;
  readonly flavourBalance: number;
  readonly qualityScore: number;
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
    lockTwistProgress: number;
    puck: PuckState;
  };
  dripTrayScale: {
    cupPresent: boolean;
    grossGrams: number;
    tareOffsetGrams: number;
  };
  steamWand: {
    purgedRecently: boolean;
    purgeBurstTimer: number;
    steamOpen: boolean;
    pitcherMilkType: MilkType;
    pitcherVolumeMl: number;
    milkTempC: number;
    microfoamQuality: number;
    vortexStability: number;
    tipDepthNorm: number; // 0 = above surface (splashing), 0.35–0.65 = sweet spot, 1 = buried
    tipAngleNorm: number; // -1..1 horizontal offset (0.25–0.65 = swirling vortex)
    scorched: boolean;
  };
  pourOverStation: PourOverStationState;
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
