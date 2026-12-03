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
  /** Target milk texture & temperature if requiresMilk is true. */
  readonly milkSpec?: {
    readonly targetTempC: readonly [min: number, max: number];
    readonly targetMicrofoam: readonly [min: number, max: number]; // 0 = flat, 1 = stiff cap foam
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

export type StreamPhase = 'pre-infusion' | 'dark-syrup' | 'tiger-stripe' | 'honey' | 'blonding' | 'stopped';

export interface PuckState {
  readonly beanId: string | null;
  readonly doseGrams: number;
  readonly grindSetting: number;
  /** 0 = heavily clumped, 1 = evenly distributed via WDT. */
  readonly distributionScore: number;
  /** 0 = untamped, 1 = ideal tamp compression. */
  readonly tampCompression: number;
  /** Degrees off-level (-15 to +15); magnitude drives channelling. */
  readonly tampTiltDeg: number;
  /** Derived 0–1 probability/severity of channelling jets during pull. */
  readonly channellingRisk: number;
  readonly isSpent: boolean;
}

export interface ExtractionState {
  readonly method: BrewMethod;
  readonly isActive: boolean;
  readonly elapsedSec: number;
  readonly pressureBar: number;          // Espresso: 0–11 bar (9 bar target)
  readonly waterTempC: number;
  readonly flowRateGramsPerSec: number;
  readonly yieldGrams: number;
  readonly streamPhase: StreamPhase;
  readonly channellingIntensity: number; // 0 = clean centred cone, 1 = spraying/fast blonding
  /** Calculated extraction yield percentage (ideal ~18–22%). */
  readonly extractionYieldPct: number;
  /** Balance score: -1 = sour/under-extracted, 0 = sweet spot, +1 = bitter/over-extracted. */
  readonly flavourBalance: number;
  /** Pour-over specific telemetry (null during espresso). */
  readonly pourOver: {
    readonly filterRinsed: boolean;
    readonly bloomProgress: number;      // 0–1
    readonly slurryLevelMl: number;
    readonly concentricCoverage: number; // 0–1 evenness of kettle swirl
  } | null;
}

export interface StationState {
  readonly dayNumber: number;
  readonly phase: 'pre-open' | 'service' | 'closing' | 'end-of-day';
  readonly doorSignOpen: boolean;
  readonly boilerPressureBar: number;    // Climbs from 0 -> 1.2 bar steam / 9 bar brew at open
  readonly boilerTempC: number;
  readonly benchScale: {
    readonly grossGrams: number;
    readonly tareOffsetGrams: number;
    readonly timerSec: number;
    readonly timerRunning: boolean;
  };
  readonly grinder: {
    readonly activeBeanId: string;
    readonly hopperGrams: number;
    readonly grindSetting: number;       // 1–100
    readonly isGrinding: boolean;
  };
  readonly portafilter: {
    readonly location: 'cradle' | 'grinder-fork' | 'prep-mat' | 'group-head' | 'knock-box';
    readonly lockedInGroupHead: boolean;
    readonly puck: PuckState;
  };
  readonly dripTrayScale: {
    readonly cupPresent: boolean;
    readonly grossGrams: number;
    readonly tareOffsetGrams: number;
  };
  readonly steamWand: {
    readonly purgedRecently: boolean;
    readonly steamOpen: boolean;
    readonly pitcherMilkType: MilkType;
    readonly milkTempC: number;
    readonly microfoamQuality: number;   // 0–1
    readonly vortexStability: number;    // 0–1 driven by tip depth & angle
    readonly scorched: boolean;
  };
  readonly extraction: ExtractionState;
  readonly stock: {
    readonly beansGrams: Record<string, number>;
    readonly milkMl: Record<Exclude<MilkType, 'none'>, number>;
    readonly paperFilters: number;
  };
  readonly cleanliness: {
    readonly groupHeadBackflushed: boolean;
    readonly steamWandWiped: boolean;
    readonly benchWiped: boolean;
  };
}
