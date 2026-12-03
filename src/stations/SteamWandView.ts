import { Container, FederatedPointerEvent, Graphics, Text } from 'pixi.js';
import { FONTS, PALETTE } from '../core/constants';
import type { MilkType } from '../core/types';
import { squashStretch } from '../render/juice';
import type { WorkbenchSim } from '../sim/workbenchSim';

/**
 * Diegetic Steam Wand & Milk Pitcher Station:
 * - Purge valve + milk carton selector (Full / Oat / Soy / Almond)
 * - Drag stainless pitcher vertically (depth) & horizontally (angle) under the wand to build a swirling vortex
 * - Analogue brass dial thermometer (60–65°C sage sweet-spot arc, scorches > 67°C)
 * - Physical "POUR TO CUP" button to finish a Flat White / Latte / Cappuccino
 */
export class SteamWandView extends Container {
  private readonly sim: WorkbenchSim;
  private readonly pitcher: Container;
  private readonly milkVortexGfx: Graphics;
  private readonly thermoNeedle: Graphics;
  private readonly tempLabel: Text;
  private readonly foamLabel: Text;
  private readonly valveBtn: Container;
  private readonly valveBg: Graphics;
  private readonly valveTxt: Text;

  private draggingPitcher = false;
  private swirlAngle = 0;

  private readonly restX = 0;
  private readonly restY = 92;

  constructor(sim: WorkbenchSim) {
    super();
    this.label = 'steamWandView';
    this.sim = sim;

    // Articulated stainless steam wand hanging down from machine side
    const wandPipe = new Graphics()
      .moveTo(-26, -124)
      .quadraticCurveTo(4, -92, 0, -6)
      .stroke({ width: 9, color: PALETTE.steelLight, cap: 'round' })
      .circle(0, -4, 6)
      .fill({ color: PALETTE.steelDark });
    const rubberGrip = new Graphics()
      .roundRect(-8, -68, 16, 26, 4)
      .fill({ color: PALETTE.rubberMat });
    this.addChild(wandPipe, rubberGrip);

    // Purge button (clears condensation before steaming)
    const purgeBtn = this.makePill('PURGE', -58, -108, 70, PALETTE.walnutMid, () => {
      this.sim.purgeWand();
      squashStretch(purgeBtn, 0.12, 0.2);
    });
    this.addChild(purgeBtn);

    // Steam Valve Toggle
    this.valveBtn = new Container();
    this.valveBtn.position.set(56, -108);
    this.valveBtn.eventMode = 'static';
    this.valveBtn.cursor = 'pointer';
    this.valveBg = new Graphics();
    this.valveTxt = new Text({
      text: 'STEAM',
      style: { fontFamily: FONTS.mono, fontSize: 11, fontWeight: '700', fill: PALETTE.creamPaper },
    });
    this.valveTxt.anchor.set(0.5);
    this.valveBtn.addChild(this.valveBg, this.valveTxt);
    this.valveBtn.on('pointerdown', () => {
      this.sim.toggleSteamValve();
      squashStretch(this.valveBtn, 0.1, 0.2);
    });
    this.addChild(this.valveBtn);

    // Analogue Brass Milk Thermometer (right of wand)
    const thermo = new Container();
    thermo.position.set(106, -18);
    const face = new Graphics()
      .circle(0, 0, 34)
      .fill({ color: PALETTE.brassMid })
      .stroke({ width: 3, color: PALETTE.brassDark })
      .circle(0, 0, 28)
      .fill({ color: PALETTE.creamPaper })
      // 60–65°C sage sweet-spot arc
      .arc(0, 0, 22, 0.38, 0.68)
      .stroke({ width: 5, color: PALETTE.sageMuted })
      // >67°C scorch zone
      .arc(0, 0, 22, 0.72, 1.35)
      .stroke({ width: 5, color: PALETTE.terracottaWarn });
    this.thermoNeedle = new Graphics()
      .moveTo(0, 4)
      .lineTo(0, -22)
      .stroke({ width: 2.5, color: PALETTE.inkCharcoal });
    this.tempLabel = new Text({
      text: '4°C',
      style: { fontFamily: FONTS.mono, fontSize: 11, fontWeight: '700', fill: PALETTE.inkCharcoal },
    });
    this.tempLabel.anchor.set(0.5);
    this.tempLabel.position.set(0, 46);
    thermo.addChild(face, this.thermoNeedle, this.tempLabel);
    this.addChild(thermo);

    // Draggable Stainless Milk Pitcher (drag up/down for depth, left/right for vortex angle)
    this.pitcher = new Container();
    this.pitcher.position.set(this.restX, this.restY);
    this.pitcher.eventMode = 'static';
    this.pitcher.cursor = 'grab';

    const pitcherBody = new Graphics()
      .poly([-48, -42, 48, -42, 58, 56, -58, 56])
      .fill({ color: PALETTE.steelLight })
      .stroke({ width: 2.5, color: PALETTE.steelDark })
      .arc(52, 6, 20, -Math.PI * 0.45, Math.PI * 0.45)
      .stroke({ width: 7, color: PALETTE.steelMid });
    const pitcherRim = new Graphics()
      .ellipse(0, -42, 48, 12)
      .fill({ color: PALETTE.steelDark });
    this.milkVortexGfx = new Graphics();
    this.foamLabel = new Text({
      text: 'EMPTY',
      style: { fontFamily: FONTS.mono, fontSize: 11, fontWeight: '700', fill: PALETTE.inkCharcoal },
    });
    this.foamLabel.anchor.set(0.5);
    this.foamLabel.position.set(0, 14);
    this.pitcher.addChild(pitcherBody, pitcherRim, this.milkVortexGfx, this.foamLabel);

    this.pitcher.on('pointerdown', () => {
      if (this.sim.state.steamWand.pitcherMilkType === 'none') return;
      this.draggingPitcher = true;
      this.pitcher.cursor = 'grabbing';
    });
    this.addChild(this.pitcher);

    // Milk Carton Quick-Fill Buttons (bottom row)
    const milks: { id: Exclude<MilkType, 'none'>; label: string; x: number }[] = [
      { id: 'full-cream', label: 'FULL', x: -78 },
      { id: 'oat', label: 'OAT', x: -24 },
      { id: 'soy', label: 'SOY', x: 28 },
      { id: 'almond', label: 'ALM', x: 80 },
    ];
    for (const m of milks) {
      const btn = this.makePill(m.label, m.x, 180, 46, PALETTE.creamPaper, () => {
        this.sim.fillPitcher(m.id);
        squashStretch(btn, 0.1, 0.2);
      }, PALETTE.inkCharcoal);
      this.addChild(btn);
    }

    // Finish drink buttons (Pour Milk / Long Black)
    const pourBtn = this.makePill('POUR MILK', -46, 218, 96, PALETTE.sageMuted, () => {
      this.sim.pourMilkIntoEspresso();
      squashStretch(pourBtn, 0.1, 0.2);
    });
    const waterBtn = this.makePill('LONG BLACK', 56, 218, 96, PALETTE.walnutMid, () => {
      this.sim.finishAsLongBlack();
      squashStretch(waterBtn, 0.1, 0.2);
    });
    this.addChild(pourBtn, waterBtn);
  }

  private makePill(
    label: string,
    x: number,
    y: number,
    w: number,
    fill: number,
    onClick: () => void,
    textColor: number = PALETTE.creamPaper,
  ): Container {
    const c = new Container();
    c.position.set(x, y);
    c.eventMode = 'static';
    c.cursor = 'pointer';
    const bg = new Graphics()
      .roundRect(-w * 0.5, -13, w, 26, 6)
      .fill({ color: fill })
      .stroke({ width: 1.5, color: PALETTE.brassDark });
    const txt = new Text({
      text: label,
      style: { fontFamily: FONTS.mono, fontSize: 10, fontWeight: '700', fill: textColor },
    });
    txt.anchor.set(0.5);
    c.addChild(bg, txt);
    c.on('pointerdown', onClick);
    return c;
  }

  handleGlobalPointerMove(e: FederatedPointerEvent): void {
    if (!this.draggingPitcher) return;
    const local = this.toLocal(e.global);
    const clampedX = Math.max(-44, Math.min(44, local.x));
    const clampedY = Math.max(12, Math.min(118, local.y));
    this.pitcher.position.set(clampedX, clampedY);

    // Higher pitcher Y -> wand tip submerged deeper
    const depthNorm = 1 - (clampedY - 12) / (118 - 12);
    const angleNorm = clampedX / 44;
    this.sim.updateSteamTip(depthNorm, angleNorm);
  }

  handleGlobalPointerUp(): void {
    if (!this.draggingPitcher) return;
    this.draggingPitcher = false;
    this.pitcher.cursor = 'grab';
  }

  getWandTipOffset(): { x: number; y: number } {
    return { x: 0, y: -4 };
  }

  sync(dt: number): void {
    const sw = this.sim.state.steamWand;
    this.swirlAngle += dt * (4 + sw.vortexStability * 14);

    // Valve indicator
    this.valveBg.clear();
    this.valveBg
      .roundRect(-38, -13, 76, 26, 6)
      .fill({ color: sw.steamOpen ? PALETTE.terracottaWarn : PALETTE.brassMid })
      .stroke({ width: 1.5, color: PALETTE.brassDark });
    this.valveTxt.text = sw.steamOpen ? 'CUT OFF' : 'STEAM';

    // Thermometer needle (0°C = -2.1 rad, 90°C = +2.1 rad)
    const tNorm = Math.max(0, Math.min(1, sw.milkTempC / 90));
    this.thermoNeedle.rotation = -2.1 + tNorm * 4.2;
    this.tempLabel.text = `${Math.round(sw.milkTempC)}°C`;
    this.tempLabel.style.fill = sw.scorched
      ? PALETTE.terracottaWarn
      : sw.milkTempC >= 60 && sw.milkTempC <= 65
        ? PALETTE.sageDark
        : PALETTE.inkCharcoal;

    // Pitcher milk surface & vortex swirl
    this.milkVortexGfx.clear();
    if (sw.pitcherMilkType !== 'none') {
      const milkTint = sw.scorched ? 0xe5cfa8 : PALETTE.creamPaper;
      this.milkVortexGfx.ellipse(0, -40, 44, 10).fill({ color: milkTint });
      if (sw.steamOpen || sw.vortexStability > 0.15) {
        const r = 14 + sw.vortexStability * 16;
        this.milkVortexGfx
          .arc(0, -40, r * 0.55, this.swirlAngle, this.swirlAngle + 3.4)
          .stroke({ width: 2.5, color: PALETTE.ceramicShadow, alpha: 0.75 });
      }
      this.foamLabel.text = `FOAM ${Math.round(sw.microfoamQuality * 100)}%`;
    } else {
      this.foamLabel.text = 'SELECT MILK';
      if (!this.draggingPitcher) this.pitcher.position.set(this.restX, this.restY);
    }
  }
}
