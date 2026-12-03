import { Container, FederatedPointerEvent, Graphics, Text } from 'pixi.js';
import { FONTS, PALETTE } from '../core/constants';
import { getBeanById } from '../data/beans';
import { elasticSnap, squashStretch } from '../render/juice';
import type { WorkbenchSim } from '../sim/workbenchSim';

/**
 * Diegetic Pour-Over / V60 Dripper Station:
 * - Unbleached paper filter stack (tap to place)
 * - Matte ceramic V60 dripper on glass carafe + digital brew scale LED
 * - Draggable gooseneck kettle: swirl in concentric circles over the dripper to rinse, bloom & brew
 */
export class PourOverView extends Container {
  private readonly sim: WorkbenchSim;
  private readonly filterGfx: Graphics;
  private readonly slurryGfx: Graphics;
  private readonly carafeLiquidGfx: Graphics;
  private readonly ledText: Text;
  private readonly statusText: Text;
  private readonly kettle: Container;
  private readonly streamGfx: Graphics;

  private readonly dripperX = -40;
  private readonly dripperY = -46;
  private readonly dripperRadius = 86;
  private readonly kettleRestX = 330;
  private readonly kettleRestY = 64;

  private draggingKettle = false;
  private lastKettleX = 0;
  private lastKettleY = 0;

  constructor(sim: WorkbenchSim) {
    super();
    this.label = 'pourOverView';
    this.sim = sim;

    // 1. Paper Filter Stack (left side of brew bar)
    const filterStack = new Container();
    filterStack.position.set(-370, 96);
    filterStack.eventMode = 'static';
    filterStack.cursor = 'pointer';
    const stackGfx = new Graphics()
      .poly([-58, 42, 58, 42, 0, -56])
      .fill({ color: PALETTE.creamPaper })
      .stroke({ width: 2, color: PALETTE.creamPaperEdge })
      .poly([-52, 46, 52, 46, 0, -48])
      .fill({ color: 0xefe3ce })
      .stroke({ width: 1.5, color: PALETTE.creamPaperEdge });
    const stackLbl = new Text({
      text: 'PLACE\nFILTER',
      style: { fontFamily: FONTS.mono, fontSize: 11, fontWeight: '700', fill: PALETTE.inkCharcoal, align: 'center' },
    });
    stackLbl.anchor.set(0.5);
    stackLbl.position.set(0, 14);
    filterStack.addChild(stackGfx, stackLbl);
    filterStack.on('pointerdown', () => {
      this.sim.placeFilter();
      squashStretch(filterStack, 0.1, 0.22);
    });
    this.addChild(filterStack);

    // 2. Dose 15g Grounds Button & Quick Grind Coarse Preset
    const doseBtn = this.makeActionBtn('DOSE 15g\nGROUNDS', -370, -54, PALETTE.walnutMid, () => {
      this.sim.dosePourOver();
      squashStretch(doseBtn, 0.1, 0.22);
    });
    const dialCoarseBtn = this.makeActionBtn('SET GRIND\nDIAL 62', -370, -142, PALETTE.brassMid, () => {
      this.sim.adjustGrindSetting(62);
      squashStretch(dialCoarseBtn, 0.1, 0.22);
    });
    this.addChild(doseBtn, dialCoarseBtn);

    // 3. Digital Brew Scale + Glass Carafe + Ceramic V60 Dripper (centre)
    const scaleBase = new Graphics()
      .roundRect(this.dripperX - 134, 152, 268, 72, 12)
      .fill({ color: PALETTE.rubberMat })
      .stroke({ width: 2, color: PALETTE.espressoDark })
      .roundRect(this.dripperX - 114, 168, 228, 42, 6)
      .fill({ color: PALETTE.ledPanel });
    this.ledText = new Text({
      text: '0.0g   00.0s',
      style: { fontFamily: FONTS.mono, fontSize: 22, fontWeight: '700', fill: PALETTE.ledAmber },
    });
    this.ledText.anchor.set(0.5);
    this.ledText.position.set(this.dripperX, 189);

    const carafeGlass = new Graphics()
      .poly([this.dripperX - 66, 36, this.dripperX + 66, 36, this.dripperX + 86, 150, this.dripperX - 86, 150])
      .fill({ color: PALETTE.creamPaper, alpha: 0.25 })
      .stroke({ width: 2.5, color: PALETTE.steelMid });
    this.carafeLiquidGfx = new Graphics();

    // Ceramic ribbed V60 cone (top-down angled view for concentric pouring)
    const dripperCone = new Graphics()
      .poly([
        this.dripperX - 96, this.dripperY,
        this.dripperX + 96, this.dripperY,
        this.dripperX + 26, 46,
        this.dripperX - 26, 46,
      ])
      .fill({ color: PALETTE.ceramicMatte })
      .stroke({ width: 2.5, color: PALETTE.ceramicShadow })
      .circle(this.dripperX, this.dripperY, this.dripperRadius + 8)
      .fill({ color: PALETTE.ceramicMatte })
      .stroke({ width: 3, color: PALETTE.ceramicShadow });

    this.filterGfx = new Graphics();
    this.slurryGfx = new Graphics();
    this.streamGfx = new Graphics();

    this.statusText = new Text({
      text: '1. PLACE FILTER  →  2. SWIRL KETTLE TO RINSE  →  3. DOSE 15g  →  4. BLOOM & POUR TO 240g',
      style: { fontFamily: FONTS.mono, fontSize: 12, fill: PALETTE.inkCharcoal },
    });
    this.statusText.anchor.set(0.5);
    this.statusText.position.set(this.dripperX, -172);

    this.addChild(
      scaleBase,
      this.ledText,
      carafeGlass,
      this.carafeLiquidGfx,
      dripperCone,
      this.filterGfx,
      this.slurryGfx,
      this.streamGfx,
      this.statusText,
    );

    // 4. Finish / Reset Carafe Buttons
    const tasteBtn = this.makeActionBtn('TASTE\nBREW', 330, -142, PALETTE.sageMuted, () => {
      this.sim.finishPourOver();
      squashStretch(tasteBtn, 0.1, 0.22);
    });
    const resetBtn = this.makeActionBtn('NEW\nFILTER', 330, -54, PALETTE.walnutDark, () => {
      this.sim.resetPourOverStation();
      squashStretch(resetBtn, 0.1, 0.22);
    });
    this.addChild(tasteBtn, resetBtn);

    // 5. Draggable Matte-Black & Walnut Gooseneck Kettle (right side)
    this.kettle = new Container();
    this.kettle.position.set(this.kettleRestX, this.kettleRestY);
    this.kettle.eventMode = 'static';
    this.kettle.cursor = 'grab';

    const spout = new Graphics()
      .moveTo(-48, 34)
      .quadraticCurveTo(-96, 20, -108, -32)
      .stroke({ width: 9, color: PALETTE.rubberMat, cap: 'round' });
    const kettleBody = new Graphics()
      .poly([-48, -36, 48, -36, 62, 58, -62, 58])
      .fill({ color: PALETTE.rubberMat })
      .stroke({ width: 2.5, color: PALETTE.espressoDark });
    const kettleLid = new Graphics()
      .roundRect(-42, -46, 84, 12, 5)
      .fill({ color: PALETTE.walnutMid })
      .circle(0, -54, 9)
      .fill({ color: PALETTE.walnutDark });
    const handle = new Graphics()
      .roundRect(48, -26, 24, 72, 10)
      .stroke({ width: 8, color: PALETTE.walnutDark });
    const kettleLbl = new Text({
      text: 'DRAG TO\nPOUR 94°C',
      style: { fontFamily: FONTS.mono, fontSize: 10, fontWeight: '700', fill: PALETTE.creamPaper, align: 'center' },
    });
    kettleLbl.anchor.set(0.5);
    kettleLbl.position.set(0, 12);

    this.kettle.addChild(spout, kettleBody, kettleLid, handle, kettleLbl);
    this.kettle.on('pointerdown', (e: FederatedPointerEvent) => {
      const local = this.toLocal(e.global);
      this.draggingKettle = true;
      this.kettle.cursor = 'grabbing';
      this.lastKettleX = local.x;
      this.lastKettleY = local.y;
    });
    this.addChild(this.kettle);
  }

  private makeActionBtn(label: string, x: number, y: number, fill: number, onClick: () => void): Container {
    const c = new Container();
    c.position.set(x, y);
    c.eventMode = 'static';
    c.cursor = 'pointer';
    const bg = new Graphics()
      .roundRect(-64, -30, 128, 60, 10)
      .fill({ color: fill })
      .stroke({ width: 2, color: PALETTE.brassDark });
    const txt = new Text({
      text: label,
      style: { fontFamily: FONTS.mono, fontSize: 11, fontWeight: '700', fill: PALETTE.creamPaper, align: 'center' },
    });
    txt.anchor.set(0.5);
    c.addChild(bg, txt);
    c.on('pointerdown', onClick);
    return c;
  }

  handleGlobalPointerMove(e: FederatedPointerEvent, dt: number): void {
    if (!this.draggingKettle) return;
    const local = this.toLocal(e.global);
    this.kettle.position.set(local.x + 108, local.y + 32);

    // Spout tip sits at (kettle.x - 108, kettle.y - 32) = (local.x, local.y)
    const dx = local.x - this.dripperX;
    const dy = local.y - this.dripperY;
    const dist = Math.hypot(dx, dy);
    const overDripper = dist <= this.dripperRadius * 1.1;

    this.kettle.rotation = overDripper ? -0.34 : 0;

    this.streamGfx.clear();
    if (overDripper) {
      const moveDist = Math.hypot(local.x - this.lastKettleX, local.y - this.lastKettleY);
      const speedNorm = Math.min(2, moveDist / 16);
      this.sim.kettlePourStep(dt, dx / this.dripperRadius, dy / this.dripperRadius, speedNorm);
      this.streamGfx
        .moveTo(local.x, local.y)
        .lineTo(local.x, local.y + 24)
        .stroke({ width: 4, color: 0xe3f0f2, alpha: 0.85, cap: 'round' })
        .circle(local.x, local.y + 24, 6)
        .stroke({ width: 1.5, color: PALETTE.creamPaper, alpha: 0.7 });
    }

    this.lastKettleX = local.x;
    this.lastKettleY = local.y;
  }

  handleGlobalPointerUp(): void {
    if (!this.draggingKettle) return;
    this.draggingKettle = false;
    this.kettle.cursor = 'grab';
    this.kettle.rotation = 0;
    this.streamGfx.clear();
    elasticSnap(this.kettle, this.kettleRestX, this.kettleRestY, 0.36);
  }

  sync(): void {
    const po = this.sim.state.pourOverStation;
    const bean = getBeanById(po.beanId ?? this.sim.state.grinder.activeBeanId);

    this.ledText.text = `${po.yieldGrams.toFixed(1)}g   ${po.elapsedSec.toFixed(1)}s`;
    const inTarget = Math.abs(po.yieldGrams - 235) <= 20;
    this.ledText.style.fill = inTarget ? PALETTE.ledSage : PALETTE.ledAmber;

    this.filterGfx.clear();
    this.slurryGfx.clear();
    this.carafeLiquidGfx.clear();

    if (po.filterPlaced) {
      const filterColor = po.filterRinsed ? 0xe5d6bf : PALETTE.creamPaper;
      this.filterGfx
        .circle(this.dripperX, this.dripperY, this.dripperRadius - 3)
        .fill({ color: filterColor });
    }

    if (po.doseGrams > 1) {
      const slurryFrac = Math.min(1, po.slurryLevelMl / 120);
      const bedR = 48 + slurryFrac * 32;
      this.slurryGfx
        .circle(this.dripperX, this.dripperY, bedR)
        .fill({ color: slurryFrac > 0.15 ? PALETTE.espressoMid : PALETTE.espressoDark });
      // Golden CO2 bloom foam ring
      if (po.bloomProgress > 0.05) {
        this.slurryGfx
          .circle(this.dripperX, this.dripperY, bedR * 0.72)
          .stroke({ width: 6, color: PALETTE.espressoCrema, alpha: 0.35 + po.bloomProgress * 0.55 });
      }
    }

    if (po.yieldGrams > 5) {
      const fillH = Math.min(96, (po.yieldGrams / 260) * 96);
      const topY = 148 - fillH;
      this.carafeLiquidGfx
        .poly([
          this.dripperX - 68, topY,
          this.dripperX + 68, topY,
          this.dripperX + 82, 148,
          this.dripperX - 82, 148,
        ])
        .fill({ color: PALETTE.espressoDark, alpha: 0.85 });
    }

    if (!po.filterPlaced) {
      this.statusText.text = `V60 BAR (${bean.name})  •  PLACE PAPER FILTER TO BEGIN`;
    } else if (po.doseGrams < 1) {
      this.statusText.text = po.filterRinsed
        ? 'FILTER RINSED ✓  •  TAP "DOSE 15g GROUNDS" (IDEAL DIAL ~62)'
        : 'DRAG KETTLE IN CIRCLES OVER FILTER TO RINSE';
    } else {
      this.statusText.text =
        `BLOOM ${Math.round(po.bloomProgress * 100)}%  •  SWIRL ${Math.round(po.concentricCoverage * 100)}%  •  SLURRY ${Math.round(po.slurryLevelMl)}ml  •  DIAL ${po.grindSetting}`;
    }
  }
}
