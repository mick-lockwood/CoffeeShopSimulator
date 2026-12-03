import { Container, Particle, ParticleContainer } from 'pixi.js';
import { PALETTE } from '../core/constants';
import type { ProceduralTextures } from './textures';

interface ActiveParticle {
  readonly p: Particle;
  vx: number;
  vy: number;
  gravity: number;
  life: number;
  maxLife: number;
  baseScale: number;
  growRate: number;
}

/**
 * PixiJS v8 ParticleContainer system for falling coffee grounds, rising steam,
 * and crema micro-bubbles. All dynamic GPU properties are explicitly declared.
 */
export class WorkbenchParticles extends Container {
  private readonly groundsLayer: ParticleContainer<Particle>;
  private readonly steamLayer: ParticleContainer<Particle>;
  private readonly textures: ProceduralTextures;
  private readonly grounds: ActiveParticle[] = [];
  private readonly steam: ActiveParticle[] = [];

  constructor(textures: ProceduralTextures) {
    super();
    this.label = 'workbenchParticles';
    this.textures = textures;

    this.groundsLayer = new ParticleContainer<Particle>({
      dynamicProperties: {
        position: true,
        vertex: true,
        color: true,
        rotation: false,
      },
    });

    this.steamLayer = new ParticleContainer<Particle>({
      dynamicProperties: {
        position: true,
        vertex: true,
        color: true,
        rotation: false,
      },
    });

    this.addChild(this.groundsLayer, this.steamLayer);
  }

  spawnGrounds(x: number, y: number, count = 4, spreadX = 16): void {
    for (let i = 0; i < count; i++) {
      const p = new Particle({
        texture: this.textures.groundSpeck,
        x: x + (Math.random() - 0.5) * spreadX,
        y: y + (Math.random() - 0.5) * 6,
        anchorX: 0.5,
        anchorY: 0.5,
        scaleX: 0.4 + Math.random() * 0.45,
        scaleY: 0.4 + Math.random() * 0.45,
        tint: Math.random() > 0.4 ? PALETTE.espressoMid : PALETTE.espressoDark,
        alpha: 0.92,
      });
      this.groundsLayer.addParticle(p);
      this.grounds.push({
        p,
        vx: (Math.random() - 0.5) * 32,
        vy: 30 + Math.random() * 65,
        gravity: 340,
        life: 0,
        maxLife: 0.42 + Math.random() * 0.25,
        baseScale: p.scaleX,
        growRate: -0.2,
      });
    }
  }

  spawnKnockBurst(x: number, y: number): void {
    for (let i = 0; i < 26; i++) {
      const angle = -Math.PI * (0.15 + Math.random() * 0.7);
      const speed = 90 + Math.random() * 190;
      const p = new Particle({
        texture: this.textures.groundSpeck,
        x,
        y,
        anchorX: 0.5,
        anchorY: 0.5,
        scaleX: 0.55 + Math.random() * 0.75,
        scaleY: 0.55 + Math.random() * 0.75,
        tint: i % 3 === 0 ? PALETTE.walnutDark : PALETTE.espressoDark,
        alpha: 0.95,
      });
      this.groundsLayer.addParticle(p);
      this.grounds.push({
        p,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        gravity: 540,
        life: 0,
        maxLife: 0.55 + Math.random() * 0.25,
        baseScale: p.scaleX,
        growRate: -0.35,
      });
    }
  }

  spawnSteam(x: number, y: number, count = 1): void {
    for (let i = 0; i < count; i++) {
      const scale = 0.65 + Math.random() * 0.55;
      const p = new Particle({
        texture: this.textures.softCircle,
        x: x + (Math.random() - 0.5) * 28,
        y,
        anchorX: 0.5,
        anchorY: 0.5,
        scaleX: scale,
        scaleY: scale,
        tint: PALETTE.creamPaper,
        alpha: 0.28,
      });
      this.steamLayer.addParticle(p);
      this.steam.push({
        p,
        vx: (Math.random() - 0.5) * 16,
        vy: -(24 + Math.random() * 26),
        gravity: -4,
        life: 0,
        maxLife: 1.4 + Math.random() * 0.7,
        baseScale: scale,
        growRate: 0.9,
      });
    }
  }

  spawnCremaBubble(x: number, y: number, blondeFactor: number): void {
    const scale = 0.22 + Math.random() * 0.2;
    const tint = blondeFactor > 0.55 ? PALETTE.espressoBlonde : PALETTE.espressoCrema;
    const p = new Particle({
      texture: this.textures.softCircle,
      x: x + (Math.random() - 0.5) * 38,
      y: y + (Math.random() - 0.5) * 6,
      anchorX: 0.5,
      anchorY: 0.5,
      scaleX: scale,
      scaleY: scale,
      tint,
      alpha: 0.78,
    });
    this.steamLayer.addParticle(p);
    this.steam.push({
      p,
      vx: (Math.random() - 0.5) * 10,
      vy: -(4 + Math.random() * 8),
      gravity: 0,
      life: 0,
      maxLife: 0.55 + Math.random() * 0.35,
      baseScale: scale,
      growRate: 0.15,
    });
  }

  update(dt: number): void {
    this.stepList(this.grounds, this.groundsLayer, dt, 0.92);
    this.stepList(this.steam, this.steamLayer, dt, 0.3);
  }

  private stepList(
    list: ActiveParticle[],
    layer: ParticleContainer<Particle>,
    dt: number,
    peakAlpha: number,
  ): void {
    for (let i = list.length - 1; i >= 0; i--) {
      const item = list[i];
      item.life += dt;
      if (item.life >= item.maxLife) {
        layer.removeParticle(item.p);
        list.splice(i, 1);
        continue;
      }
      const t = item.life / item.maxLife;
      item.vy += item.gravity * dt;
      item.p.x += item.vx * dt;
      item.p.y += item.vy * dt;
      const s = Math.max(0.05, item.baseScale * (1 + item.growRate * t));
      item.p.scaleX = s;
      item.p.scaleY = s;
      item.p.alpha = peakAlpha * (1 - t);
    }
  }
}
