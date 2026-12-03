import type { MilkType, StationState } from '../core/types';

export function purgeSteamWand(state: StationState): void {
  state.steamWand.purgedRecently = true;
  state.steamWand.purgeBurstTimer = 0.45;
}

export function fillMilkPitcher(state: StationState, milkType: Exclude<MilkType, 'none'>): boolean {
  const available = state.stock.milkMl[milkType] ?? 0;
  const pourVol = Math.min(180, available);
  if (pourVol < 40) return false;

  state.stock.milkMl[milkType] = Math.max(0, available - pourVol);
  state.steamWand.pitcherMilkType = milkType;
  state.steamWand.pitcherVolumeMl = pourVol;
  state.steamWand.milkTempC = 4.0;
  state.steamWand.microfoamQuality = 0;
  state.steamWand.vortexStability = 0;
  state.steamWand.scorched = false;
  return true;
}

export function emptyMilkPitcher(state: StationState): void {
  state.steamWand.pitcherMilkType = 'none';
  state.steamWand.pitcherVolumeMl = 0;
  state.steamWand.milkTempC = 4.0;
  state.steamWand.microfoamQuality = 0;
  state.steamWand.vortexStability = 0;
  state.steamWand.scorched = false;
  state.steamWand.steamOpen = false;
}

export function setSteamOpen(state: StationState, open: boolean): void {
  if (open && state.steamWand.pitcherMilkType === 'none') {
    purgeSteamWand(state);
    return;
  }
  state.steamWand.steamOpen = open;
}

export function setSteamTipPosition(
  state: StationState,
  depthNorm: number,
  angleNorm: number,
): void {
  state.steamWand.tipDepthNorm = Math.max(0, Math.min(1, depthNorm));
  state.steamWand.tipAngleNorm = Math.max(-1, Math.min(1, angleNorm));
}

/**
 * Steps milk steaming physics:
 * - Stretching near the surface (depth 0.25–0.45) introduces silky microfoam below 40°C
 * - Submerging slightly deeper (0.45–0.72) off-centre (|angle| 0.25–0.65) builds a smooth vortex
 * - Target cutoff is 60–65°C; above 67°C milk scorches
 */
export function stepMilkSteaming(state: StationState, dt: number): void {
  const sw = state.steamWand;
  if (sw.purgeBurstTimer > 0) {
    sw.purgeBurstTimer = Math.max(0, sw.purgeBurstTimer - dt);
  }

  if (!sw.steamOpen || sw.pitcherMilkType === 'none' || sw.pitcherVolumeMl <= 0) {
    sw.vortexStability = Math.max(0, sw.vortexStability - dt * 2.2);
    return;
  }

  // Heating rate (~5.5°C/s so 4°C -> 62°C takes ~10.5s of attentive steaming)
  const depthHeatFactor = 0.55 + sw.tipDepthNorm * 0.6;
  sw.milkTempC = Math.min(88, sw.milkTempC + 5.6 * depthHeatFactor * dt);

  // Off-centre placement creates the rolling whirlpool vortex
  const idealAngle = Math.abs(sw.tipAngleNorm);
  const angleScore = Math.max(0, 1 - Math.abs(idealAngle - 0.45) / 0.48);
  const depthVortexScore = Math.max(0, 1 - Math.abs(sw.tipDepthNorm - 0.52) / 0.45);
  const targetVortex = angleScore * depthVortexScore;
  sw.vortexStability += (targetVortex - sw.vortexStability) * Math.min(1, dt * 4.5);

  // Microfoam quality builds cleanly when tip kisses surface & vortex folds air in
  const stretchZone = sw.tipDepthNorm >= 0.22 && sw.tipDepthNorm <= 0.62;
  const purgePenalty = sw.purgedRecently ? 1.0 : 0.72;
  const altMilkCap = sw.pitcherMilkType === 'almond' ? 0.85 : 1.0;

  if (stretchZone && sw.milkTempC < 65) {
    const buildRate = (0.09 + sw.vortexStability * 0.14) * purgePenalty;
    sw.microfoamQuality = Math.min(altMilkCap, sw.microfoamQuality + buildRate * dt);
  } else if (sw.tipDepthNorm < 0.15) {
    // Too shallow: big soapy bubbles degrade silky microfoam
    sw.microfoamQuality = Math.max(0.05, sw.microfoamQuality - 0.12 * dt);
  }

  if (sw.milkTempC > 67.5) {
    sw.scorched = true;
    sw.microfoamQuality = Math.max(0.1, sw.microfoamQuality - 0.18 * dt);
  }
}
