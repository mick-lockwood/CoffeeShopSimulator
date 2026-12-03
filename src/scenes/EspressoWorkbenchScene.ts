import { Container, FederatedPointerEvent, Graphics, Text, TilingSprite } from 'pixi.js';
import { FONTS, PALETTE, STAGE_HEIGHT, STAGE_WIDTH } from '../core/constants';
import { EventBus } from '../core/eventBus';
import { stageMicroShake } from '../render/juice';
import { WorkbenchParticles } from '../render/particles';
import { createProceduralTextures } from '../render/textures';
import { WorkbenchSim } from '../sim/workbenchSim';
import { EspressoMachineView } from '../stations/EspressoMachineView';
import { GrinderView } from '../stations/GrinderView';
import { KnockBoxAndSlipView } from '../stations/KnockBoxAndSlipView';
import { PortafilterView, type PortafilterAnchor } from '../stations/PortafilterView';
import { PrepMatView } from '../stations/PrepMatView';
import { ScaleView } from '../stations/ScaleView';

/**
 * Phase 1 Playable Espresso Workbench Scene.
 * 100% PixiJS v8 Canvas, warm sunlit tactile aesthetic, diegetic controls only.
 */
export class EspressoWorkbenchScene extends Container {
  readonly sim: WorkbenchSim;
  private readonly bus: EventBus;
  private readonly particles: WorkbenchParticles;
  private readonly scaleView: ScaleView;
  private readonly grinderView: GrinderView;
  private readonly prepMatView: PrepMatView;
  private readonly machineView: EspressoMachineView;
  private readonly knockAndSlip: KnockBoxAndSlipView;
  private readonly portafilterView: PortafilterView;
  private readonly whisperText: Text;
  private whisperTimer = 0;
  private steamSpawnAccum = 0;

  constructor(stageRoot: Container) {
    super();
    this.label = 'espressoWorkbenchScene';
    this.eventMode = 'static';

    this.bus = new EventBus();
    this.sim = new WorkbenchSim(this.bus);

    const textures = createProceduralTextures();

    // 1. Warm cafe plaster wall & directional morning light
    const wall = new Graphics()
      .rect(0, 0, STAGE_WIDTH, 670)
      .fill({ color: PALETTE.wallCream });
    const lightShaft = new Graphics()
      .poly([0, 0, 760, 0, 1180, 670, 220, 670])
      .fill({ color: 0xfff8eb, alpha: 0.24 });
    const dadoRail = new Graphics()
      .rect(0, 648, STAGE_WIDTH, 22)
      .fill({ color: PALETTE.walnutDark });

    // 2. Walnut timber workbench counter surface
    const counterTile = new TilingSprite({
      texture: textures.walnutTimber,
      width: STAGE_WIDTH,
      height: STAGE_HEIGHT - 664,
    });
    counterTile.position.set(0, 664);
    const counterEdge = new Graphics()
      .rect(0, 664, STAGE_WIDTH, 10)
      .fill({ color: PALETTE.walnutLight, alpha: 0.55 })
      .rect(0, 1044, STAGE_WIDTH, 36)
      .fill({ color: PALETTE.walnutDark });

    this.addChild(wall, lightShaft, dadoRail, counterTile, counterEdge);

    // 3. Station placement across the 1920x1080 espresso bar
    this.knockAndSlip = new KnockBoxAndSlipView(this.sim);

    this.grinderView = new GrinderView(this.sim);
    this.grinderView.position.set(570, 560);

    // Grinder hopper sits at (570, 410) in stage coordinates
    this.scaleView = new ScaleView(this.sim, { x: 570, y: 410, radius: 130 });
    this.scaleView.position.set(220, 634);

    this.machineView = new EspressoMachineView(this.sim);
    this.machineView.position.set(1396, 578);

    const anchors: PortafilterAnchor[] = [
      { location: 'cradle', x: 540, y: 924, snapRadius: 140 },
      { location: 'grinder-fork', x: 570, y: 672, snapRadius: 120 },
      { location: 'prep-mat', x: 892, y: 814, snapRadius: 155 },
      { location: 'group-head', x: 1396, y: 574, snapRadius: 155 },
      { location: 'knock-box', x: 174, y: 900, snapRadius: 135 },
    ];
    this.portafilterView = new PortafilterView(this.sim, anchors);

    this.prepMatView = new PrepMatView(this.sim, (e) => {
      this.portafilterView.startExternalDrag(e);
    });
    this.prepMatView.position.set(936, 822);

    this.whisperText = new Text({
      text: '1. Hold Bag to Weigh 18g  →  2. Drag Cup to Hopper  →  3. Dose at Grinder  →  4. WDT & Tamp  →  5. Lock & Brew',
      style: { fontFamily: FONTS.mono, fontSize: 13, fill: PALETTE.creamPaper, letterSpacing: 0.4 },
    });
    this.whisperText.anchor.set(0.5);
    this.whisperText.position.set(STAGE_WIDTH * 0.5, 1062);

    this.particles = new WorkbenchParticles(textures);

    const grainOverlay = new TilingSprite({
      texture: textures.paperGrain,
      width: STAGE_WIDTH,
      height: STAGE_HEIGHT,
    });
    grainOverlay.alpha = 0.45;
    grainOverlay.eventMode = 'none';

    this.addChild(
      this.knockAndSlip,
      this.grinderView,
      this.prepMatView,
      this.machineView,
      this.scaleView,
      this.portafilterView,
      this.particles,
      this.whisperText,
      grainOverlay,
    );

    // Wire sim events -> particles & GSAP micro-shakes
    this.bus.on('grinder:tick', () => {
      const off = this.grinderView.getChuteExitOffset();
      this.particles.spawnGrounds(this.grinderView.x + off.x, this.grinderView.y + off.y, 2, 14);
    });
    this.bus.on('portafilter:locked', () => {
      stageMicroShake(stageRoot, 5, 0.2);
      this.showWhisper('Portafilter locked — place cup & pull the brew paddle.');
    });
    this.bus.on('portafilter:knocked', ({ hadSpentPuck }) => {
      stageMicroShake(stageRoot, hadSpentPuck ? 8 : 3, 0.26);
      if (hadSpentPuck) this.particles.spawnKnockBurst(174, 892);
      this.portafilterView.snapToLocation('cradle');
    });
    this.bus.on('shot:stopped', ({ slip }) => {
      this.knockAndSlip.pulseSlip();
      this.showWhisper(`Shot complete: ${slip.yieldGrams}g in ${slip.elapsedSec}s — ${slip.verdict}`);
    });
    this.bus.on('ui:toast', ({ message }) => {
      this.showWhisper(message);
    });

    // Global stage pointer forwarding for smooth drag/dial/twist gestures
    this.on('globalpointermove', (e: FederatedPointerEvent) => {
      this.scaleView.handleGlobalPointerMove(e.global.x, e.global.y);
      this.grinderView.handleGlobalPointerMove(e.global.x);
      this.machineView.handleGlobalPointerMove(e.global.x);
      this.portafilterView.handleGlobalPointerMove(e.global.x, e.global.y);
    });
    const onPointerUp = (): void => {
      this.scaleView.handleGlobalPointerUp();
      this.grinderView.handleGlobalPointerUp();
      this.machineView.handleGlobalPointerUp();
      this.portafilterView.handleGlobalPointerUp();
    };
    this.on('pointerup', onPointerUp);
    this.on('pointerupoutside', onPointerUp);
  }

  private showWhisper(message: string): void {
    this.whisperText.text = message;
    this.whisperTimer = 4.5;
  }

  fixedUpdate(dt: number): void {
    this.sim.fixedUpdate(dt);
  }

  renderUpdate(dt: number): void {
    this.prepMatView.stepRender(dt);
    this.scaleView.sync(dt);
    this.grinderView.sync();
    this.prepMatView.sync();
    this.machineView.sync(dt);
    this.knockAndSlip.sync();
    this.portafilterView.sync();

    const ext = this.sim.state.extraction;
    if (this.sim.state.dripTrayScale.cupPresent && (ext.isActive || ext.yieldGrams > 4)) {
      this.steamSpawnAccum += dt;
      const cupTop = this.machineView.getCupTopOffset();
      const wx = this.machineView.x + cupTop.x;
      const wy = this.machineView.y + cupTop.y;
      if (this.steamSpawnAccum >= 0.16) {
        this.steamSpawnAccum = 0;
        this.particles.spawnSteam(wx, wy, 1);
        if (ext.isActive && ext.flowRateGramsPerSec > 0.2) {
          this.particles.spawnCremaBubble(wx, wy + 12, ext.streamPhase === 'blonding' ? 0.8 : 0.2);
        }
      }
    }

    this.particles.update(dt);

    if (this.whisperTimer > 0) {
      this.whisperTimer -= dt;
      if (this.whisperTimer <= 0) {
        this.whisperText.text =
          '1. Hold Bag to Weigh 18g  →  2. Drag Cup to Hopper  →  3. Dose at Grinder  →  4. WDT & Tamp  →  5. Lock & Brew';
      }
    }
  }
}
