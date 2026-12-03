import type { StationState } from '../core/types';

export function getBenchNetGrams(state: StationState): number {
  return Math.max(0, state.benchScale.grossGrams - state.benchScale.tareOffsetGrams);
}

export function getDripTrayNetGrams(state: StationState): number {
  return Math.max(0, state.dripTrayScale.grossGrams - state.dripTrayScale.tareOffsetGrams);
}

export function tareBenchScale(state: StationState): void {
  state.benchScale.tareOffsetGrams = state.benchScale.grossGrams;
}

export function tareDripTrayScale(state: StationState): void {
  state.dripTrayScale.tareOffsetGrams = state.dripTrayScale.grossGrams;
}

export function addBeansToBenchScale(state: StationState, grams: number): number {
  const beanId = state.grinder.activeBeanId;
  const available = state.stock.beansGrams[beanId] ?? 0;
  const actual = Math.min(Math.max(0, grams), available);
  if (actual <= 0) return 0;

  state.stock.beansGrams[beanId] = Math.max(0, available - actual);
  state.benchScale.grossGrams += actual;
  return actual;
}

export function clearBenchDosingCup(state: StationState): number {
  const net = getBenchNetGrams(state);
  state.benchScale.grossGrams = state.benchScale.cupWeightGrams;
  state.benchScale.tareOffsetGrams = state.benchScale.cupWeightGrams;
  return net;
}

export function stepBenchScaleTimer(state: StationState, dt: number): void {
  if (state.benchScale.timerRunning) {
    state.benchScale.timerSec += dt;
  }
}
