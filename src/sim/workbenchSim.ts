import { BREW_CONSTANTS } from '../core/constants';
import type { EventBus } from '../core/eventBus';
import type { MilkType, PortafilterLocation, StationState } from '../core/types';
import { BEANS } from '../data/beans';
import { evaluateLongBlack, evaluateMilkDrink, evaluatePourOver } from './drinkEvaluator';
import { startEspressoShot, stepEspressoExtraction, stopEspressoShot } from './espressoSim';
import { loadHopperFromBenchScale, setGrindSetting, stepGrinder } from './grinderSim';
import {
  applyKettlePourStep,
  createInitialPourOverState,
  dosePourOverGrounds,
  placePaperFilter,
  resetPourOver,
  stepPourOverDrawdown,
} from './pourOverSim';
import { applyTampStep, applyWdtScrub, createEmptyPuck, populateFreshClumps } from './puckSim';
import {
  addBeansToBenchScale,
  clearBenchDosingCup,
  getBenchNetGrams,
  stepBenchScaleTimer,
  tareBenchScale,
  tareDripTrayScale,
} from './scaleSim';
import {
  emptyMilkPitcher,
  fillMilkPitcher,
  purgeSteamWand,
  setSteamOpen,
  setSteamTipPosition,
  stepMilkSteaming,
} from './steamSim';

export function createInitialStationState(): StationState {
  const defaultBean = BEANS[0];
  return {
    dayNumber: 1,
    phase: 'service',
    doorSignOpen: true,
    boilerPressureBar: BREW_CONSTANTS.targetBoilerPressureBar,
    boilerTempC: BREW_CONSTANTS.targetBoilerTempC,
    benchScale: {
      grossGrams: BREW_CONSTANTS.cupTareGrams,
      tareOffsetGrams: BREW_CONSTANTS.cupTareGrams,
      timerSec: 0,
      timerRunning: false,
      cupWeightGrams: BREW_CONSTANTS.cupTareGrams,
    },
    grinder: {
      activeBeanId: defaultBean.id,
      hopperGrams: 0,
      grindSetting: 26,
      isGrinding: false,
      groundBufferGrams: 0,
    },
    portafilter: {
      location: 'cradle',
      lockedInGroupHead: false,
      lockTwistProgress: 0,
      puck: createEmptyPuck(),
    },
    dripTrayScale: {
      cupPresent: false,
      grossGrams: 0,
      tareOffsetGrams: 0,
    },
    steamWand: {
      purgedRecently: false,
      purgeBurstTimer: 0,
      steamOpen: false,
      pitcherMilkType: 'none',
      pitcherVolumeMl: 0,
      milkTempC: 4,
      microfoamQuality: 0,
      vortexStability: 0,
      tipDepthNorm: 0.5,
      tipAngleNorm: 0.4,
      scorched: false,
    },
    pourOverStation: createInitialPourOverState(),
    extraction: {
      method: 'espresso',
      isActive: false,
      elapsedSec: 0,
      pressureBar: 0,
      waterTempC: BREW_CONSTANTS.targetBoilerTempC,
      flowRateGramsPerSec: 0,
      yieldGrams: 0,
      streamPhase: 'stopped',
      channellingIntensity: 0,
      extractionYieldPct: 0,
      flavourBalance: 0,
      pourOver: null,
    },
    lastTastingSlip: null,
    stock: {
      beansGrams: { 'house-hills': 1000, 'ethiopia-guji': 500, 'colombia-huila': 500 },
      milkMl: { 'full-cream': 2000, oat: 1000, soy: 1000, almond: 1000 },
      paperFilters: 50,
    },
    cleanliness: {
      groupHeadBackflushed: true,
      steamWandWiped: true,
      benchWiped: true,
    },
  };
}

export class WorkbenchSim {
  readonly state: StationState;
  private readonly bus: EventBus;
  private isPouringBeans = false;

  constructor(bus: EventBus) {
    this.bus = bus;
    this.state = createInitialStationState();
  }

  setPouringBeans(active: boolean): void {
    this.isPouringBeans = active;
  }

  tapSingleBean(): void {
    const added = addBeansToBenchScale(this.state, 0.2);
    if (added > 0) this.bus.emit('beans:pouring', { gramsDelta: added });
  }

  tareBench(): void {
    tareBenchScale(this.state);
    this.bus.emit('scale:tared', { station: 'bench' });
  }

  tareDripTray(): void {
    tareDripTrayScale(this.state);
    this.bus.emit('scale:tared', { station: 'drip-tray' });
  }

  transferBenchBeansToHopper(): boolean {
    const net = getBenchNetGrams(this.state);
    if (net <= 0.1) return false;
    clearBenchDosingCup(this.state);
    return loadHopperFromBenchScale(this.state, net);
  }

  adjustGrindSetting(setting: number): void {
    setGrindSetting(this.state, setting);
  }

  cycleActiveBean(): void {
    const idx = BEANS.findIndex((b) => b.id === this.state.grinder.activeBeanId);
    this.state.grinder.activeBeanId = BEANS[(idx + 1) % BEANS.length].id;
  }

  toggleGrind(): boolean {
    const { grinder, portafilter } = this.state;
    if (grinder.isGrinding) {
      grinder.isGrinding = false;
      return false;
    }
    if (portafilter.location !== 'grinder-fork') {
      this.bus.emit('ui:toast', { message: 'Place portafilter on the grinder fork first.' });
      return false;
    }
    if (portafilter.puck.isSpent) {
      this.bus.emit('ui:toast', { message: 'Knock out the spent puck before dosing.' });
      return false;
    }
    if (grinder.hopperGrams <= 0.1) {
      this.bus.emit('ui:toast', { message: 'Weigh & drag beans to the hopper first.' });
      return false;
    }
    grinder.isGrinding = true;
    return true;
  }

  movePortafilter(target: PortafilterLocation): boolean {
    if (this.state.extraction.isActive) return false;
    this.state.grinder.isGrinding = false;
    this.state.portafilter.location = target;
    this.state.portafilter.lockedInGroupHead = false;
    this.state.portafilter.lockTwistProgress = 0;

    if (target === 'prep-mat' && this.state.portafilter.puck.doseGrams > 1 && !this.state.portafilter.puck.isSpent) {
      populateFreshClumps(this.state.portafilter.puck);
    }
    return true;
  }

  scrubWdt(normX: number, normY: number, speedNorm: number): number {
    if (this.state.portafilter.location !== 'prep-mat') return this.state.portafilter.puck.distributionScore;
    const score = applyWdtScrub(this.state.portafilter.puck, normX, normY, speedNorm);
    this.bus.emit('puck:wdt', { distributionScore: score });
    return score;
  }

  tampStep(dt: number, horizontalOffsetNorm: number): void {
    if (this.state.portafilter.location !== 'prep-mat') return;
    const prev = this.state.portafilter.puck.tampCompression;
    const { compression, tiltDeg } = applyTampStep(this.state.portafilter.puck, dt, horizontalOffsetNorm);
    if (prev < 0.99 && compression >= 0.99) {
      this.bus.emit('puck:tamped', {
        compression,
        tiltDeg,
        channellingRisk: this.state.portafilter.puck.channellingRisk,
      });
    }
  }

  twistLockPortafilter(progress01: number): boolean {
    if (this.state.portafilter.location !== 'group-head') return false;
    this.state.portafilter.lockTwistProgress = Math.max(0, Math.min(1, progress01));
    if (this.state.portafilter.lockTwistProgress >= 0.92 && !this.state.portafilter.lockedInGroupHead) {
      this.state.portafilter.lockedInGroupHead = true;
      this.state.portafilter.lockTwistProgress = 1;
      this.bus.emit('portafilter:locked', { groupHeadX: 1380, groupHeadY: 540 });
      return true;
    }
    return false;
  }

  toggleCupOnDripTray(): void {
    if (this.state.extraction.isActive) return;
    this.state.dripTrayScale.cupPresent = !this.state.dripTrayScale.cupPresent;
    if (this.state.dripTrayScale.cupPresent) {
      this.state.dripTrayScale.grossGrams = BREW_CONSTANTS.cupTareGrams;
      this.state.dripTrayScale.tareOffsetGrams = BREW_CONSTANTS.cupTareGrams;
    } else {
      this.state.dripTrayScale.grossGrams = 0;
      this.state.dripTrayScale.tareOffsetGrams = 0;
    }
  }

  toggleBrewPaddle(): void {
    if (this.state.extraction.isActive) {
      const slip = stopEspressoShot(this.state);
      if (slip) this.bus.emit('shot:stopped', { slip });
      return;
    }
    if (startEspressoShot(this.state)) {
      this.bus.emit('shot:started', {});
    } else {
      this.bus.emit('ui:toast', { message: 'Lock a prepped portafilter and place a cup on the scale.' });
    }
  }

  knockOutPuck(): void {
    if (this.state.extraction.isActive) return;
    const hadPuck = this.state.portafilter.puck.doseGrams > 0.5;
    this.state.portafilter.puck = createEmptyPuck();
    this.state.portafilter.location = 'cradle';
    this.state.portafilter.lockedInGroupHead = false;
    this.state.portafilter.lockTwistProgress = 0;
    this.bus.emit('portafilter:knocked', { hadSpentPuck: hadPuck });
  }

  // --- Phase 2: Milk Steaming & Cup Assembly ---
  purgeWand(): void {
    purgeSteamWand(this.state);
    this.bus.emit('ui:toast', { message: 'Steam wand purged — condensation cleared.' });
  }

  fillPitcher(milk: Exclude<MilkType, 'none'>): void {
    if (fillMilkPitcher(this.state, milk)) {
      this.bus.emit('ui:toast', { message: `Filled pitcher with ${milk.replace('-', ' ')} milk.` });
    }
  }

  toggleSteamValve(): void {
    setSteamOpen(this.state, !this.state.steamWand.steamOpen);
  }

  updateSteamTip(depthNorm: number, angleNorm: number): void {
    setSteamTipPosition(this.state, depthNorm, angleNorm);
  }

  pourMilkIntoEspresso(): void {
    if (this.state.extraction.yieldGrams < 10) {
      this.bus.emit('ui:toast', { message: 'Pull an espresso shot before pouring milk.' });
      return;
    }
    if (this.state.steamWand.pitcherMilkType === 'none' || this.state.steamWand.milkTempC < 35) {
      this.bus.emit('ui:toast', { message: 'Steam milk to 60–65°C before pouring.' });
      return;
    }
    const slip = evaluateMilkDrink(this.state);
    this.state.lastTastingSlip = slip;
    emptyMilkPitcher(this.state);
    this.bus.emit('shot:stopped', { slip });
  }

  finishAsLongBlack(): void {
    if (this.state.extraction.yieldGrams < 10) {
      this.bus.emit('ui:toast', { message: 'Pull an espresso shot first.' });
      return;
    }
    const slip = evaluateLongBlack(this.state);
    this.state.lastTastingSlip = slip;
    this.bus.emit('shot:stopped', { slip });
  }

  // --- Phase 2: Pour-Over Brew Bar ---
  placeFilter(): void {
    if (placePaperFilter(this.state)) {
      this.bus.emit('ui:toast', { message: 'Paper filter placed — swirl kettle to rinse.' });
    }
  }

  dosePourOver(): void {
    if (dosePourOverGrounds(this.state)) {
      this.bus.emit('ui:toast', {
        message: `Dosed 15.0g at dial ${this.state.pourOverStation.grindSetting}. Swirl kettle to bloom.`,
      });
    } else {
      this.bus.emit('ui:toast', { message: 'Place a paper filter first.' });
    }
  }

  kettlePourStep(dt: number, normX: number, normY: number, speedNorm: number): void {
    applyKettlePourStep(this.state, dt, normX, normY, speedNorm);
  }

  finishPourOver(): void {
    if (this.state.pourOverStation.yieldGrams < 30) {
      this.bus.emit('ui:toast', { message: 'Pour water and let it draw down before tasting.' });
      return;
    }
    this.state.pourOverStation.completed = true;
    const slip = evaluatePourOver(this.state);
    this.state.lastTastingSlip = slip;
    this.bus.emit('shot:stopped', { slip });
  }

  resetPourOverStation(): void {
    resetPourOver(this.state);
  }

  fixedUpdate(dt: number): void {
    stepBenchScaleTimer(this.state, dt);

    if (this.isPouringBeans) {
      const added = addBeansToBenchScale(this.state, BREW_CONSTANTS.scoopPourRateGramsPerSec * dt);
      if (added > 0) this.bus.emit('beans:pouring', { gramsDelta: added });
    }

    const grindRes = stepGrinder(this.state, dt);
    if (grindRes.groundDelta > 0) {
      this.bus.emit('grinder:tick', { active: true, grindSetting: this.state.grinder.grindSetting });
    }
    if (grindRes.finished) {
      populateFreshClumps(this.state.portafilter.puck);
      this.bus.emit('grinder:complete', { doseGrams: this.state.portafilter.puck.doseGrams });
    }

    stepEspressoExtraction(this.state, dt);
    stepMilkSteaming(this.state, dt);
    stepPourOverDrawdown(this.state, dt);
  }
}
