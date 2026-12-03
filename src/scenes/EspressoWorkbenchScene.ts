import { gsap } from 'gsap';
import { Container, FederatedPointerEvent, Graphics, Text, TilingSprite } from 'pixi.js';
import { FONTS, PALETTE, STAGE_HEIGHT, STAGE_WIDTH } from '../core/constants';
import { EventBus } from '../core/eventBus';
import { squashStretch, stageMicroShake } from '../render/juice';
import { WorkbenchParticles } from '../render/particles';
import { createProceduralTextures } from '../render/textures';
import { WorkbenchSim } from '../sim/workbenchSim';
import { EspressoMachineView } from '../stations/EspressoMachineView';
import { GrinderView } from '../stations/GrinderView';
import { KnockBoxAndSlipView } from '../stations/KnockBoxAndSlipView';
import { PortafilterView, type PortafilterAnchor } from '../stations/PortafilterView';
import { PourOverView } from '../stations/PourOverView';
import { PrepMatView } from '../stations/PrepMatView';
import { ScaleView } from '../stations/ScaleView';
import { SteamWandView } from '../stations/SteamWandView';

type BarBay = 'espresso' | 'pour-over';

/**
 * Phase 2 Playable Specialty Coffee Bar:
 * - Bay 1 (x = 0): Espresso Workbench + Steam Wand & Milk Pitcher
 * - Bay 2 (x = 1920): V60 Pour-Over Brew Bar
 * Smooth GSAP camera pan via diegetic brass station plates along the top beam.
 */
export class EspressoWorkbenchScene extends Container {
  readonly sim: WorkbenchSim;
  private readonly bus: EventBus;
  private readonly barCamera: Container;
  private readonly particles: WorkbenchParticles;
  private readonly scaleView: ScaleView;
  private readonly grinderView: GrinderView;
  private readonly prepMatView: PrepMatView;
  private readonly machineView: EspressoMachineView;
  private readonly steamWandView: SteamWandView;
  private readonly pourOverView: PourOverView;
  private readonly knockAndSlip: KnockBoxAndSlipView;
  private readonly portafilterView: PortafilterView;
  private readonly whisperText: Text;
  private readonly espTab: Container;
  private readonly pourTab: Container;

  private activeBay: BarBay = 'espresso';
  private whisperTimer = 0;
  private steamSpawnAccum = 0;
  private lastFrameDt = 1 / 60;

  constructor(stageRoot: Container) {
    super();
    this.label = 'espressoWorkbenchScene';
    this.eventMode = 'static';

    this.bus = new EventBus();
    this.sim = new WorkbenchSim(this.bus);

    const textures = createProceduralTextures();

    // Sliding horizontal bar camera holding both bays (3840 x 1080)
    this.barCamera = new Container();
    this.barCamera.label = 'barCamera';

    const totalWidth = STAGE_WIDTH * 2;
    const wall = new Graphics()
      .rect(0, 0, totalWidth, 670)
      .fill({ color: PALETTE.wallCream });
    const lightShaft1 = new Graphics()
      .poly([0, 0, 760, 0, 1180, 670, 220, 670])
      .fill({ color: 0xfff8eb, alpha: 0.24 });
    const lightShaft2 = new Graphics()
      .poly([STAGE_WIDTH + 180, 0, STAGE_WIDTH + 980, 0, STAGE_WIDTH + 1400, 670, STAGE_WIDTH + 440, 670])
      .fill({ color: 0xfff8eb, alpha: 0.22 });
    const dadoRail = new Graphics()
      .rect(0, 648, totalWidth, 22)
      .fill({ color: PALETTE.walnutDark });

    const counterTile = new TilingSprite({
      texture: textures.walnutTimber,
      width: totalWidth,
      height: STAGE_HEIGHT - 664,
    });
    counterTile.position.set(0, 664);
    const counterEdge = new Graphics()
      .rect(0, 664, totalWidth, 10)
      .fill({ color: PALETTE.walnutLight, alpha: 0.55 })
      .rect(0, 1044, totalWidth, 36)
      .fill({ color: PALETTE.walnutDark });

    this.barCamera.addChild(wall, lightShaft1, lightShaft2, dadoRail, counterTile, counterEdge);

    // --- Bay 1: Espresso & Milk Steaming Bar ---
    this.knockAndSlip = new KnockBoxAndSlipView(this.sim);

    this.grinderView = new GrinderView(this.sim);
    this.grinderView.position.set(540, 560);

    this.scaleView = new ScaleView(this.sim, { x: 540, y: 410, radius: 130 });
    this.scaleView.position.set(206, 634);

    this.machineView = new EspressoMachineView(this.sim);
    this.machineView.position.set(1310, 578);

    this.steamWandView = new SteamWandView(this.sim);
    this.steamWandView.position.set(1720, 642);

    const anchors: PortafilterAnchor[] = [
      { location: 'cradle', x: 520, y: 924, snapRadius: 140 },
      { location: 'grinder-fork', x: 540, y: 672, snapRadius: 120 },
      { location: 'prep-mat', x: 866, y: 814, snapRadius: 155 },
      { location: 'group-head', x: 1310, y: 574, snapRadius: 155 },
      { location: 'knock-box', x: 174, y: 900, snapRadius: 135 },
    ];
    this.portafilterView = new PortafilterView(this.sim, anchors);

    this.prepMatView = new PrepMatView(this.sim, (e) => {
      this.portafilterView.startExternalDrag(e);
    });
    this.prepMatView.position.set(910, 822);

    // --- Bay 2: Pour-Over Brew Bar ---
    this.pourOverView = new PourOverView(this.sim);
    this.pourOverView.position.set(STAGE_WIDTH + 960, 610);

    this.particles = new WorkbenchParticles(textures);

    this.barCamera.addChild(
      this.knockAndSlip,
      this.grinderView,
      this.prepMatView,
      this.machineView,
      this.steamWandView,
      this.scaleView,
      this.portafilterView,
      this.pourOverView,
      this.particles,
    );

    // Diegetic Brass Station Plates (fixed on top beam to pan between Espresso & Pour-Over)
    this.espTab = this.makeBrassTab('ESPRESSO & STEAM', 826, 36, () => this.switchBay('espresso'));
    this.pourTab = this.makeBrassTab('V60 POUR-OVER BAR', 1094, 36, () => this.switchBay('pour-over'));

    this.whisperText = new Text({
      text: 'Espresso & Steam Bar  •  Switch bays on the top brass plates to brew a V60 Pour-Over',
      style: { fontFamily: FONTS.mono, fontSize: 13, fill: PALETTE.creamPaper, letterSpacing: 0.4 },
    });
    this.whisperText.anchor.set(0.5);
    this.whisperText.position.set(STAGE_WIDTH * 0.5, 1062);

    const grainOverlay = new TilingSprite({
      texture: textures.paperGrain,
      width: STAGE_WIDTH,
      height: STAGE_HEIGHT,
    });
    grainOverlay.alpha = 0.45;
    grainOverlay.eventMode = 'none';

    this.addChild(this.barCamera, this.espTab, this.pourTab, this.whisperText, grainOverlay);
    this.updateTabStyles();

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
      const label = slip.drinkTitle ?? 'Espresso';
      this.showWhisper(`${label} (${slip.qualityScore}/100): ${slip.yieldGrams}g in ${slip.elapsedSec}s — ${slip.verdict}`);
    });
    this.bus.on('ui:toast', ({ message }) => {
      this.showWhisper(message);
    });

    // Global pointer forwarding
    this.on('globalpointermove', (e: FederatedPointerEvent) => {
      this.scaleView.handleGlobalPointerMove(e.global.x, e.global.y);
      this.grinderView.handleGlobalPointerMove(e.global.x);
      this.machineView.handleGlobalPointerMove(e.global.x);
      this.steamWandView.handleGlobalPointerMove(e);
      this.pourOverView.handleGlobalPointerMove(e, this.lastFrameDt);
      this.portafilterView.handleGlobalPointerMove(e.global.x, e.global.y);
    });
    const onPointerUp = (): void => {
      this.scaleView.handleGlobalPointerUp();
      this.grinderView.handleGlobalPointerUp();
      this.machineView.handleGlobalPointerUp();
      this.steamWandView.handleGlobalPointerUp();
      this.pourOverView.handleGlobalPointerUp();
      this.portafilterView.handleGlobalPointerUp();
    };
    this.on('pointerup', onPointerUp);
    this.on('pointerupoutside', onPointerUp);
  }

  private makeBrassTab(label: string, x: number, y: number, onClick: () => void): Container {
    const c = new Container();
    c.position.set(x, y);
    c.eventMode = 'static';
    c.cursor = 'pointer';
    const plate = new Graphics()
      .roundRect(-124, -18, 248, 36, 6)
      .fill({ color: PALETTE.walnutDark })
      .stroke({ width: 2, color: PALETTE.brassMid });
    const txt = new Text({
      text: label,
      style: { fontFamily: FONTS.mono, fontSize: 12, fontWeight: '700', fill: PALETTE.creamPaper, letterSpacing: 1 },
    });
    txt.anchor.set(0.5);
    c.addChild(plate, txt);
    c.on('pointerdown', () => {
      onClick();
      squashStretch(c, 0.06, 0.22);
    });
    return c;
  }

  private switchBay(bay: BarBay): void {
    if (this.activeBay === bay) return;
    this.activeBay = bay;
    this.updateTabStyles();
    const targetX = bay === 'espresso' ? 0 : -STAGE_WIDTH;
    gsap.to(this.barCamera, { duration: 0.55, ease: 'power3.inOut', x: targetX });
  }

  private updateTabStyles(): void {
    this.espTab.alpha = this.activeBay === 'espresso' ? 1 : 0.62;
    this.pourTab.alpha = this.activeBay === 'pour-over' ? 1 : 0.62;
  }

  private showWhisper(message: string): void {
    this.whisperText.text = message;
    this.whisperTimer = 4.5;
  }

  fixedUpdate(dt: number): void {
    this.sim.fixedUpdate(dt);
  }

  renderUpdate(dt: number): void {
    this.lastFrameDt = dt;
    this.prepMatView.stepRender(dt);
    this.scaleView.sync(dt);
    this.grinderView.sync();
    this.prepMatView.sync();
    this.machineView.sync(dt);
    this.steamWandView.sync(dt);
    this.pourOverView.sync();
    this.knockAndSlip.sync();
    this.portafilterView.sync();

    this.steamSpawnAccum += dt;
    if (this.steamSpawnAccum >= 0.14) {
      this.steamSpawnAccum = 0;

      // Espresso cup steam & crema
      const ext = this.sim.state.extraction;
      if (this.sim.state.dripTrayScale.cupPresent && (ext.isActive || ext.yieldGrams > 4)) {
        const cupTop = this.machineView.getCupTopOffset();
        const wx = this.machineView.x + cupTop.x;
        const wy = this.machineView.y + cupTop.y;
        this.particles.spawnSteam(wx, wy, 1);
        if (ext.isActive && ext.flowRateGramsPerSec > 0.2) {
          this.particles.spawnCremaBubble(wx, wy + 12, ext.streamPhase === 'blonding' ? 0.8 : 0.2);
        }
      }

      // Steam wand purge puff or active milk steaming plume
      const sw = this.sim.state.steamWand;
      if (sw.steamOpen || sw.purgeBurstTimer > 0) {
        const tip = this.steamWandView.getWandTipOffset();
        this.particles.spawnSteam(this.steamWandView.x + tip.x, this.steamWandView.y + tip.y, 2);
      }

      // Pour-over rising bloom steam
      if (this.sim.state.pourOverStation.slurryLevelMl > 12) {
        this.particles.spawnSteam(this.pourOverView.x - 40, this.pourOverView.y - 46, 1);
      }
    }

    this.particles.update(dt);

    if (this.whisperTimer > 0) {
      this.whisperTimer -= dt;
      if (this.whisperTimer <= 0) {
        this.whisperText.text =
          this.activeBay === 'espresso'
            ? 'Espresso & Steam Bar  •  Purge wand, drag milk pitcher for vortex, cut steam at 60–65°C'
            : 'V60 Pour-Over Bar  •  Place filter, swirl kettle to rinse, dose 15g, bloom & pour to 240g';
      }
    }
  }
}
