import { Container, FederatedPointerEvent, Graphics, Text } from 'pixi.js';
import { FONTS, PALETTE } from '../core/constants';
import { squashStretch } from '../render/juice';
import { getDripTrayNetGrams } from '../sim/scaleSim';
import type { WorkbenchSim } from '../sim/workbenchSim';

/**
 * Diegetic Brushed Steel & Walnut Espresso Machine:
 * - Analogue brass brew-pressure gauge (0–12 bar)
 * - Group head with drag-to-twist portafilter lock & unlock
 * - Manual wooden brew paddle
 * - Drip-tray scale with ceramic cup + live LED weight/timer
 * - Animated espresso stream (dark syrup -> tiger-striping -> honey -> blonding + channelling)
 */
export class EspressoMachineView extends Container {
  private readonly sim: WorkbenchSim;
  private readonly gaugeNeedle: Graphics;
  private readonly brewPaddle: Container;
  private readonly streamGfx: Graphics;
  private readonly cupGroup: Container;
  private readonly cupLiquidGfx: Graphics;
  private readonly dripLedText: Text;
  private readonly lockHandle: Container;
  private readonly lockHintText: Text;

  private twisting = false;
  private twistStartX = 0;
  private animPhase = 0;

  constructor(sim: WorkbenchSim) {
    super();
    this.label = 'espressoMachineView';
    this.sim = sim;

    // Grounded shadow
    const shadow = new Graphics()
      .ellipse(0, 232, 238, 28)
      .fill({ color: PALETTE.espressoDark, alpha: 0.34 });
    this.addChild(shadow);

    // Main brushed stainless steel chassis
    const body = new Graphics()
      .roundRect(-210, -240, 420, 466, 18)
      .fill({ color: PALETTE.steelMid })
      .stroke({ width: 3, color: PALETTE.steelDark });
    // Walnut side panels
    const leftWalnut = new Graphics()
      .roundRect(-218, -210, 26, 410, 8)
      .fill({ color: PALETTE.walnutDark });
    const rightWalnut = new Graphics()
      .roundRect(192, -210, 26, 410, 8)
      .fill({ color: PALETTE.walnutDark });
    // Recessed splashback alcove
    const alcove = new Graphics()
      .roundRect(-162, -62, 324, 232, 10)
      .fill({ color: PALETTE.steelLight, alpha: 0.78 })
      .stroke({ width: 2, color: PALETTE.steelDark });
    // Drip tray grate
    const dripTray = new Graphics()
      .roundRect(-190, 168, 380, 56, 8)
      .fill({ color: PALETTE.steelDark })
      .stroke({ width: 2, color: PALETTE.espressoDark });
    this.addChild(body, leftWalnut, rightWalnut, alcove, dripTray);

    // Analogue Brass Pressure Gauge (top-left of fascia)
    const gauge = new Container();
    gauge.position.set(-104, -148);
    const gaugeFace = new Graphics()
      .circle(0, 0, 52)
      .fill({ color: PALETTE.brassMid })
      .stroke({ width: 4, color: PALETTE.brassDark })
      .circle(0, 0, 44)
      .fill({ color: PALETTE.creamPaper });
    // Green 8–10 bar sweet-spot arc
    const sweetArc = new Graphics()
      .arc(0, 0, 34, 0.32, 0.92)
      .stroke({ width: 6, color: PALETTE.sageMuted });
    const gaugeLabel = new Text({
      text: 'BAR',
      style: { fontFamily: FONTS.mono, fontSize: 11, fontWeight: '700', fill: PALETTE.inkCharcoal },
    });
    gaugeLabel.anchor.set(0.5);
    gaugeLabel.position.set(0, 22);
    this.gaugeNeedle = new Graphics()
      .moveTo(0, 6)
      .lineTo(0, -34)
      .stroke({ width: 3, color: PALETTE.terracottaWarn })
      .circle(0, 0, 5)
      .fill({ color: PALETTE.brassDark });
    gauge.addChild(gaugeFace, sweetArc, gaugeLabel, this.gaugeNeedle);
    this.addChild(gauge);

    // Manual Walnut Brew Paddle (top-right of fascia)
    this.brewPaddle = new Container();
    this.brewPaddle.position.set(104, -148);
    this.brewPaddle.eventMode = 'static';
    this.brewPaddle.cursor = 'pointer';
    const paddleBase = new Graphics()
      .circle(0, 0, 32)
      .fill({ color: PALETTE.brassMid })
      .stroke({ width: 3, color: PALETTE.brassDark });
    const paddleArm = new Graphics()
      .roundRect(-10, -48, 20, 52, 8)
      .fill({ color: PALETTE.walnutDark })
      .stroke({ width: 2, color: PALETTE.walnutLight });
    const paddleText = new Text({
      text: 'BREW',
      style: { fontFamily: FONTS.mono, fontSize: 11, fontWeight: '700', fill: PALETTE.creamPaper },
    });
    paddleText.anchor.set(0.5);
    paddleText.position.set(0, 44);
    this.brewPaddle.addChild(paddleBase, paddleArm, paddleText);
    this.brewPaddle.on('pointerdown', () => {
      this.sim.toggleBrewPaddle();
      squashStretch(this.brewPaddle, 0.09, 0.24);
    });
    this.addChild(this.brewPaddle);

    // E61-style chrome group head
    const groupHead = new Graphics()
      .roundRect(-64, -78, 128, 56, 10)
      .fill({ color: PALETTE.steelLight })
      .stroke({ width: 2.5, color: PALETTE.steelDark })
      .roundRect(-48, -24, 96, 18, 4)
      .fill({ color: PALETTE.steelDark });
    this.addChild(groupHead);

    // Twist-to-lock / twist-left-to-unlock portafilter handle
    this.lockHandle = new Container();
    this.lockHandle.position.set(0, -8);
    this.lockHandle.eventMode = 'static';
    this.lockHandle.cursor = 'ew-resize';
    const basketCup = new Graphics()
      .roundRect(-46, -4, 92, 26, 6)
      .fill({ color: PALETTE.steelMid })
      .stroke({ width: 2, color: PALETTE.steelDark });
    const handleBar = new Graphics()
      .roundRect(-12, 6, 24, 96, 10)
      .fill({ color: PALETTE.walnutDark })
      .stroke({ width: 2, color: PALETTE.brassMid });
    this.lockHandle.addChild(basketCup, handleBar);
    this.lockHandle.on('pointerdown', (e: FederatedPointerEvent) => {
      if (this.sim.state.portafilter.location !== 'group-head') return;
      if (this.sim.state.extraction.isActive) return;
      this.twisting = true;
      this.twistStartX = e.global.x;
    });
    this.addChild(this.lockHandle);

    this.lockHintText = new Text({
      text: 'DRAG HANDLE RIGHT TO LOCK →',
      style: { fontFamily: FONTS.mono, fontSize: 11, fontWeight: '700', fill: PALETTE.inkCharcoal },
    });
    this.lockHintText.anchor.set(0.5);
    this.lockHintText.position.set(0, 48);
    this.addChild(this.lockHintText);

    // Live espresso extraction stream
    this.streamGfx = new Graphics();
    this.addChild(this.streamGfx);

    // Drip-tray digital scale + ceramic espresso cup toggle
    const dripScale = new Container();
    dripScale.position.set(0, 152);
    dripScale.eventMode = 'static';
    dripScale.cursor = 'pointer';
    const scalePlate = new Graphics()
      .roundRect(-94, -10, 188, 38, 6)
      .fill({ color: PALETTE.ledPanel })
      .stroke({ width: 2, color: PALETTE.steelDark });
    this.dripLedText = new Text({
      text: '0.0g   00.0s',
      style: { fontFamily: FONTS.mono, fontSize: 18, fontWeight: '700', fill: PALETTE.ledAmber },
    });
    this.dripLedText.anchor.set(0.5);
    this.dripLedText.position.set(0, 9);
    dripScale.addChild(scalePlate, this.dripLedText);
    dripScale.on('pointerdown', () => {
      this.sim.toggleCupOnDripTray();
      squashStretch(dripScale, 0.06, 0.2);
    });
    this.addChild(dripScale);

    // Matte ceramic espresso cup
    this.cupGroup = new Container();
    this.cupGroup.position.set(0, 108);
    this.cupGroup.eventMode = 'static';
    this.cupGroup.cursor = 'pointer';
    const cupBody = new Graphics()
      .poly([-42, -32, 42, -32, 32, 34, -32, 34])
      .fill({ color: PALETTE.ceramicMatte })
      .stroke({ width: 2.5, color: PALETTE.ceramicShadow })
      .arc(38, -2, 16, -Math.PI * 0.45, Math.PI * 0.45)
      .stroke({ width: 6, color: PALETTE.ceramicMatte });
    this.cupLiquidGfx = new Graphics();
    this.cupGroup.addChild(cupBody, this.cupLiquidGfx);
    this.cupGroup.on('pointerdown', () => {
      this.sim.toggleCupOnDripTray();
    });
    this.addChild(this.cupGroup);
  }

  handleGlobalPointerMove(globalX: number): void {
    if (!this.twisting) return;
    const dx = globalX - this.twistStartX;
    if (this.sim.state.portafilter.lockedInGroupHead) {
      if (dx < -70 && !this.sim.state.extraction.isActive) {
        this.twisting = false;
        this.sim.movePortafilter('cradle');
      }
      return;
    }
    const progress = Math.max(0, Math.min(1, dx / 90));
    this.sim.twistLockPortafilter(progress);
  }

  handleGlobalPointerUp(): void {
    this.twisting = false;
  }

  getCupTopOffset(): { x: number; y: number } {
    return { x: 0, y: 78 };
  }

  sync(dt: number): void {
    const { extraction, portafilter, dripTrayScale } = this.sim.state;
    this.animPhase += dt * 14;

    // 1. Brass pressure gauge needle (0 bar = -2.2 rad, 12 bar = +2.2 rad)
    const pNorm = Math.max(0, Math.min(1, extraction.pressureBar / 12));
    this.gaugeNeedle.rotation = -2.2 + pNorm * 4.4;

    // 2. Brew paddle tilt
    this.brewPaddle.rotation = extraction.isActive ? 0.62 : 0;

    // 3. Portafilter lock handle visibility & angle
    const inGroup = portafilter.location === 'group-head';
    this.lockHandle.visible = inGroup;
    if (inGroup) {
      this.lockHandle.rotation = -0.75 * (1 - portafilter.lockTwistProgress);
    }
    if (inGroup && !portafilter.lockedInGroupHead) {
      this.lockHintText.visible = true;
      this.lockHintText.text = 'DRAG HANDLE RIGHT TO LOCK →';
    } else if (inGroup && portafilter.puck.isSpent && !extraction.isActive) {
      this.lockHintText.visible = true;
      this.lockHintText.text = '← DRAG LEFT TO UNLOCK';
    } else {
      this.lockHintText.visible = false;
    }

    // 4. Cup & Drip-tray scale LED
    this.cupGroup.visible = dripTrayScale.cupPresent;
    const netYield = getDripTrayNetGrams(this.sim.state);
    this.dripLedText.text = dripTrayScale.cupPresent
      ? `${netYield.toFixed(1)}g  ${extraction.elapsedSec.toFixed(1)}s`
      : 'TAP FOR CUP';
    const inYieldWindow = Math.abs(netYield - 36.0) <= 2.0 && extraction.elapsedSec >= 25;
    this.dripLedText.style.fill = inYieldWindow ? PALETTE.ledSage : PALETTE.ledAmber;

    // 5. Cup crema fill
    this.cupLiquidGfx.clear();
    if (dripTrayScale.cupPresent && netYield > 0.5) {
      const fillFrac = Math.min(1, netYield / 48);
      const topY = 26 - fillFrac * 50;
      const cremaColor =
        extraction.streamPhase === 'blonding' ? PALETTE.espressoBlonde : PALETTE.espressoCrema;
      this.cupLiquidGfx
        .ellipse(0, topY, 34, 7)
        .fill({ color: cremaColor });
    }

    // 6. Live extraction stream (dark syrup -> tiger-striping -> honey -> blonding + channelling)
    this.streamGfx.clear();
    if (extraction.isActive && extraction.flowRateGramsPerSec > 0.05) {
      const streamColor = this.pickStreamColor(extraction.streamPhase);
      const width = Math.max(4, Math.min(13, 3.5 + extraction.flowRateGramsPerSec * 2.8));
      const wobble = Math.sin(this.animPhase) * (1.2 + extraction.channellingIntensity * 5.5);

      this.streamGfx
        .moveTo(0, 18)
        .quadraticCurveTo(wobble, 54, wobble * 0.4, 96)
        .stroke({ width, color: streamColor, cap: 'round' });

      if (extraction.streamPhase === 'tiger-stripe') {
        const stripeY = 28 + ((this.animPhase * 9) % 58);
        this.streamGfx
          .moveTo(wobble * 0.3, stripeY)
          .lineTo(wobble * 0.3, stripeY + 14)
          .stroke({ width: width * 0.42, color: PALETTE.espressoDark, cap: 'round' });
      }

      if (extraction.channellingIntensity > 0.2) {
        const spurtSide = Math.sin(this.animPhase * 1.9) > 0 ? 1 : -1;
        const spread = 14 + extraction.channellingIntensity * 28;
        this.streamGfx
          .moveTo(spurtSide * 8, 20)
          .quadraticCurveTo(spurtSide * spread, 52, spurtSide * (spread * 0.7), 94)
          .stroke({ width: 2.5, color: PALETTE.espressoBlonde, alpha: 0.82 });
      }
    }
  }

  private pickStreamColor(phase: string): number {
    switch (phase) {
      case 'dark-syrup':
        return PALETTE.espressoDark;
      case 'tiger-stripe':
        return PALETTE.espressoCrema;
      case 'honey':
        return PALETTE.brassLight;
      case 'blonding':
        return PALETTE.espressoBlonde;
      default:
        return PALETTE.espressoMid;
    }
  }
}
