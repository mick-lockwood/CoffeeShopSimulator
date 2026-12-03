import { gsap } from 'gsap';
import type { Container } from 'pixi.js';

/** Tactile squash-and-stretch pop on clicks, cup placements, and button taps. */
export function squashStretch(target: Container, intensity = 0.09, duration = 0.28): void {
  gsap.killTweensOf(target, 'pixi');
  gsap
    .timeline()
    .to(target, {
      duration: duration * 0.35,
      ease: 'power2.out',
      pixi: { scaleX: 1 + intensity, scaleY: 1 - intensity * 0.85 },
    })
    .to(target, {
      duration: duration * 0.65,
      ease: 'elastic.out(1.1, 0.5)',
      pixi: { scaleX: 1, scaleY: 1 },
    });
}

/** Elastic snap to target workbench anchor coordinates. */
export function elasticSnap(target: Container, x: number, y: number, duration = 0.36): void {
  gsap.to(target, {
    duration,
    ease: 'back.out(1.4)',
    pixi: { x, y },
  });
}

/** Subtle stage micro-shake for weighty actions (portafilter lock, puck knock-out). */
export function stageMicroShake(stage: Container, amplitude = 6, duration = 0.24): void {
  const originX = stage.position.x;
  const originY = stage.position.y;
  gsap
    .timeline({
      onComplete: () => {
        stage.position.set(originX, originY);
      },
    })
    .to(stage, { duration: duration * 0.25, x: originX + amplitude, y: originY + amplitude * 0.5, ease: 'power1.out' })
    .to(stage, { duration: duration * 0.25, x: originX - amplitude * 0.75, y: originY - amplitude * 0.4, ease: 'power1.inOut' })
    .to(stage, { duration: duration * 0.25, x: originX + amplitude * 0.35, y: originY + amplitude * 0.2, ease: 'power1.inOut' })
    .to(stage, { duration: duration * 0.25, x: originX, y: originY, ease: 'power2.out' });
}
