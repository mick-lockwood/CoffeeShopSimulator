import type { PuckClump, PuckState } from '../core/types';

export function createEmptyPuck(): PuckState {
  return {
    beanId: null,
    doseGrams: 0,
    grindSetting: 24,
    distributionScore: 0,
    tampCompression: 0,
    tampTiltDeg: 0,
    channellingRisk: 0.75,
    isSpent: false,
    clumps: [],
  };
}

/**
 * Populates visible clumps inside the basket once fresh grounds arrive.
 * Deterministic seeded layout with slight jitter so WDT scrubbing feels tactile.
 */
export function populateFreshClumps(puck: PuckState): void {
  if (puck.clumps.length > 0 || puck.doseGrams < 2) return;

  const clumps: PuckClump[] = [];
  const count = 16;
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + (i % 3) * 0.28;
    const radial = i < 4 ? 0.22 + (i % 2) * 0.14 : 0.45 + ((i * 19) % 10) * 0.04;
    clumps.push({
      id: i,
      x: Math.cos(angle) * radial,
      y: Math.sin(angle) * radial,
      severity: 0.72 + ((i * 7) % 5) * 0.07,
      radius: 0.13 + ((i * 11) % 4) * 0.025,
    });
  }
  puck.clumps = clumps;
  puck.distributionScore = 0.12;
  recalculateChannellingRisk(puck);
}

/**
 * Applies WDT needle movement across normalised basket coordinates (-1..1).
 * Rewards smooth circular motions over clumps and snaps cleanly to 100% once levelled.
 */
export function applyWdtScrub(
  puck: PuckState,
  normX: number,
  normY: number,
  speedNorm: number,
): number {
  if (puck.doseGrams <= 0.5 || puck.isSpent || puck.tampCompression > 0.15) {
    return puck.distributionScore;
  }

  populateFreshClumps(puck);

  const radius = Math.hypot(normX, normY);
  if (radius > 1.08) return puck.distributionScore;

  const effectiveness = Math.min(0.28, Math.max(0.04, speedNorm * 0.19));
  let totalSeverity = 0;

  for (const clump of puck.clumps) {
    const dist = Math.hypot(clump.x - normX, clump.y - normY);
    if (dist < clump.radius + 0.3) {
      const falloff = 1 - dist / (clump.radius + 0.3);
      clump.severity = Math.max(0, clump.severity - effectiveness * falloff * 1.55);
      if (clump.severity < 0.06) clump.severity = 0;
    }
    totalSeverity += clump.severity;
  }

  const avgSeverity = puck.clumps.length > 0 ? totalSeverity / puck.clumps.length : 0;
  const rawScore = Math.max(0, Math.min(1, 1 - avgSeverity));
  puck.distributionScore = rawScore >= 0.96 ? 1 : rawScore;
  if (puck.distributionScore === 1) {
    for (const clump of puck.clumps) clump.severity = 0;
  }
  recalculateChannellingRisk(puck);
  return puck.distributionScore;
}

/**
 * Steps press-and-hold tamping. Player holds pointer down to build compression
 * while keeping horizontal pointer alignment centred to avoid a tilted puck.
 */
export function applyTampStep(
  puck: PuckState,
  dt: number,
  horizontalOffsetNorm: number,
): { compression: number; tiltDeg: number } {
  if (puck.doseGrams <= 0.5 || puck.isSpent) {
    return { compression: puck.tampCompression, tiltDeg: puck.tampTiltDeg };
  }

  const nextCompression = Math.min(1, puck.tampCompression + dt * 1.18);
  const clampedOffset = Math.max(-1, Math.min(1, horizontalOffsetNorm));
  const targetTilt = clampedOffset * 14;

  const blend = Math.min(1, dt * 6.5);
  puck.tampTiltDeg = puck.tampTiltDeg + (targetTilt - puck.tampTiltDeg) * blend;
  puck.tampCompression = nextCompression;

  recalculateChannellingRisk(puck);
  return { compression: puck.tampCompression, tiltDeg: puck.tampTiltDeg };
}

export function recalculateChannellingRisk(puck: PuckState): void {
  const clumpPenalty = (1 - puck.distributionScore) * 0.55;
  const tiltPenalty = Math.min(1, Math.abs(puck.tampTiltDeg) / 9) * 0.45;
  const underTampPenalty = Math.max(0, 0.85 - puck.tampCompression) * 0.5;
  puck.channellingRisk = Math.max(
    0.02,
    Math.min(1, clumpPenalty + tiltPenalty + underTampPenalty),
  );
}
