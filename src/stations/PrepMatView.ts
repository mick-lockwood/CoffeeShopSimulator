import { Container, FederatedPointerEvent, Graphics, Text } from 'pixi.js';
import { FONTS, PALETTE } from '../core/constants';
import { squashStretch } from '../render/juice';
import type { WorkbenchSim } from '../sim/workbenchSim';

type ActivePrepTool = 'none' | 'wdt' | 'tamper';

/**
 * Diegetic Walnut & Rubber Prep Mat:
 * - Renders the docked portafilter from a true top-down perspective (unobstructed basket + walnut handle)
 * - Grab the walnut handle to drag the prepped portafilter straight to the espresso machine
 * - Click & drag WDT needles in circular motions to visibly clear all clumps to 100%
 * - Press & hold tamper downward while keeping horizontal alignment steady
 */
export class PrepMatView extends Container {
  private readonly sim: WorkbenchSim;
  private readonly onPickUpPortafilter: (e: FederatedPointerEvent) => void;
  private readonly dockedHandle: Container;
  private readonly basketRing: Container;
  private readonly groundsGfx: Graphics;
  private readonly toolIndicator: Graphics;
  private readonly wdtBtn: Container;
  private readonly tamperBtn: Container;
  private readonly statusText: Text;
  private readonly levelBubbleGfx: Graphics;

  private activeTool: ActivePrepTool = 'none';
  private isScrubbing = false;
  private isTamping = false;
  private lastScrubX = 0;
  private lastScrubY = 0;
  private currentTampOffset = 0;

  private readonly basketRadius = 74;

  constructor(sim: WorkbenchSim, onPickUpPortafilter: (e: FederatedPointerEvent) => void) {
    super();
    this.label = 'prepMatView';
    this.sim = sim;
    this.onPickUpPortafilter = onPickUpPortafilter;

    // Grounded rubber tamping mat
    const mat = new Graphics()
      .roundRect(-162, -120, 324, 240, 14)
      .fill({ color: PALETTE.rubberMat })
      .stroke({ width: 2.5, color: PALETTE.espressoDark });
    const matInset = new Graphics()
      .roundRect(-148, -106, 296, 212, 10)
      .stroke({ width: 1.5, color: PALETTE.walnutLight, alpha: 0.35 });
    this.addChild(mat, matInset);

    // Top-down docked portafilter handle (grab to drag portafilter off the prep mat)
    this.dockedHandle = new Container();
    this.dockedHandle.position.set(-44, -8);
    this.dockedHandle.eventMode = 'static';
    this.dockedHandle.cursor = 'grab';
    const handleShadow = new Graphics()
      .roundRect(-14, 78, 28, 92, 12)
      .fill({ color: PALETTE.espressoDark, alpha: 0.32 });
    const collar = new Graphics()
      .roundRect(-12, 74, 24, 18, 4)
      .fill({ color: PALETTE.brassMid })
      .stroke({ width: 1.5, color: PALETTE.brassDark });
    const walnutHandle = new Graphics()
      .roundRect(-15, 88, 30, 86, 13)
      .fill({ color: PALETTE.walnutDark })
      .stroke({ width: 2, color: PALETTE.espressoDark });
    const dragLbl = new Text({
      text: 'DRAG',
      style: { fontFamily: FONTS.mono, fontSize: 10, fontWeight: '700', fill: PALETTE.creamPaper },
    });
    dragLbl.anchor.set(0.5);
    dragLbl.position.set(0, 132);
    this.dockedHandle.addChild(handleShadow, collar, walnutHandle, dragLbl);
    this.dockedHandle.on('pointerdown', (e: FederatedPointerEvent) => {
      if (this.sim.state.portafilter.location !== 'prep-mat') return;
      this.onPickUpPortafilter(e);
    });
    this.addChild(this.dockedHandle);

    // Top-down basket inspection bed (100% unobstructed for WDT & Tamping)
    this.basketRing = new Container();
    this.basketRing.position.set(-44, -8);
    this.basketRing.eventMode = 'static';
    this.basketRing.cursor = 'crosshair';

    const ears = new Graphics()
      .roundRect(-(this.basketRadius + 18), -12, (this.basketRadius + 18) * 2, 24, 6)
      .fill({ color: PALETTE.steelDark });
    const steelRim = new Graphics()
      .circle(0, 0, this.basketRadius + 10)
      .fill({ color: PALETTE.steelMid })
      .stroke({ width: 3, color: PALETTE.steelDark })
      .circle(0, 0, this.basketRadius)
      .fill({ color: PALETTE.espressoDark });
    this.groundsGfx = new Graphics();
    this.toolIndicator = new Graphics();
    this.basketRing.addChild(ears, steelRim, this.groundsGfx, this.toolIndicator);
    this.addChild(this.basketRing);

    // Physical bubble-level strip beneath basket for tamping alignment
    const levelHousing = new Graphics()
      .roundRect(-114, 86, 140, 18, 9)
      .fill({ color: PALETTE.espressoDark })
      .stroke({ width: 1.5, color: PALETTE.brassMid });
    const levelCenterMarks = new Graphics()
      .moveTo(-54, 86).lineTo(-54, 104)
      .moveTo(-34, 86).lineTo(-34, 104)
      .stroke({ width: 1.5, color: PALETTE.brassLight });
    this.levelBubbleGfx = new Graphics();
    this.addChild(levelHousing, levelCenterMarks, this.levelBubbleGfx);

    this.statusText = new Text({
      text: 'DRAG PORTAFILTER HERE TO PREP',
      style: { fontFamily: FONTS.mono, fontSize: 11, fill: PALETTE.creamPaper },
    });
    this.statusText.anchor.set(0.5);
    this.statusText.position.set(0, -96);
    this.addChild(this.statusText);

    // WDT Tool & Tamper buttons
    this.wdtBtn = this.makeToolButton('WDT\nNEEDLES', 94, -36, () => {
      this.activeTool = this.activeTool === 'wdt' ? 'none' : 'wdt';
      squashStretch(this.wdtBtn, 0.12, 0.22);
    });
    this.tamperBtn = this.makeToolButton('HOLD\nTAMPER', 94, 46, () => {
      this.activeTool = this.activeTool === 'tamper' ? 'none' : 'tamper';
      squashStretch(this.tamperBtn, 0.12, 0.22);
    });
    this.addChild(this.wdtBtn, this.tamperBtn);

    // Basket pointer interactions
    this.basketRing.on('pointerdown', (e: FederatedPointerEvent) => {
      if (this.sim.state.portafilter.location !== 'prep-mat') return;
      const local = this.basketRing.toLocal(e.global);
      if (
        this.activeTool === 'wdt' ||
        (this.activeTool === 'none' && this.sim.state.portafilter.puck.distributionScore < 0.99)
      ) {
        this.activeTool = 'wdt';
        this.isScrubbing = true;
        this.lastScrubX = local.x;
        this.lastScrubY = local.y;
        this.drawToolCursor(local.x, local.y, 'wdt');
      } else if (this.activeTool === 'tamper') {
        this.isTamping = true;
        this.currentTampOffset = Math.max(-1, Math.min(1, local.x / this.basketRadius));
        this.drawToolCursor(local.x, local.y, 'tamper');
      }
    });

    this.basketRing.on('pointermove', (e: FederatedPointerEvent) => {
      const local = this.basketRing.toLocal(e.global);
      if (this.isScrubbing && this.activeTool === 'wdt') {
        const dx = local.x - this.lastScrubX;
        const dy = local.y - this.lastScrubY;
        const dist = Math.hypot(dx, dy);
        if (dist > 2.5) {
          this.sim.scrubWdt(
            local.x / this.basketRadius,
            local.y / this.basketRadius,
            Math.min(1.6, dist / 20),
          );
          this.lastScrubX = local.x;
          this.lastScrubY = local.y;
          this.drawToolCursor(local.x, local.y, 'wdt');
        }
      } else if (this.isTamping && this.activeTool === 'tamper') {
        this.currentTampOffset = Math.max(-1, Math.min(1, local.x / this.basketRadius));
        this.drawToolCursor(local.x, local.y, 'tamper');
      }
    });

    const release = (): void => {
      this.isScrubbing = false;
      this.isTamping = false;
      this.toolIndicator.clear();
    };
    this.basketRing.on('pointerup', release);
    this.basketRing.on('pointerupoutside', release);
  }

  private makeToolButton(label: string, x: number, y: number, onClick: () => void): Container {
    const c = new Container();
    c.position.set(x, y);
    c.eventMode = 'static';
    c.cursor = 'pointer';
    const bg = new Graphics()
      .roundRect(-48, -32, 96, 64, 10)
      .fill({ color: PALETTE.walnutMid })
      .stroke({ width: 2, color: PALETTE.brassMid });
    const txt = new Text({
      text: label,
      style: { fontFamily: FONTS.mono, fontSize: 11, fontWeight: '700', fill: PALETTE.creamPaper, align: 'center' },
    });
    txt.anchor.set(0.5);
    c.addChild(bg, txt);
    c.on('pointerdown', onClick);
    return c;
  }

  private drawToolCursor(x: number, y: number, mode: 'wdt' | 'tamper'): void {
    this.toolIndicator.clear();
    if (mode === 'wdt') {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        this.toolIndicator
          .circle(x + Math.cos(a) * 11, y + Math.sin(a) * 11, 2.2)
          .fill({ color: PALETTE.steelLight });
      }
      this.toolIndicator.circle(x, y, 16).stroke({ width: 1.5, color: PALETTE.brassLight, alpha: 0.75 });
    } else {
      this.toolIndicator
        .circle(x * 0.25, 0, this.basketRadius - 4)
        .fill({ color: PALETTE.steelMid, alpha: 0.55 })
        .stroke({ width: 3, color: PALETTE.brassLight });
    }
  }

  stepRender(dt: number): void {
    if (this.isTamping && this.activeTool === 'tamper') {
      this.sim.tampStep(dt, this.currentTampOffset);
    }
  }

  sync(): void {
    const { portafilter } = this.sim.state;
    const puck = portafilter.puck;
    const onMat = portafilter.location === 'prep-mat';

    this.dockedHandle.visible = onMat;
    this.groundsGfx.clear();
    this.levelBubbleGfx.clear();

    this.wdtBtn.alpha = this.activeTool === 'wdt' ? 1 : 0.72;
    this.tamperBtn.alpha = this.activeTool === 'tamper' ? 1 : 0.72;

    if (!onMat) {
      this.statusText.text = 'DRAG PORTAFILTER HERE TO PREP';
      return;
    }

    if (puck.doseGrams < 1) {
      this.statusText.text = 'EMPTY BASKET — DOSE AT GRINDER';
      return;
    }

    if (puck.isSpent) {
      this.statusText.text = 'SPENT PUCK — KNOCK OUT FIRST';
      this.groundsGfx.circle(0, 0, this.basketRadius - 3).fill({ color: PALETTE.espressoDark });
      return;
    }

    const bedColor = puck.tampCompression > 0.85 ? PALETTE.espressoDark : PALETTE.espressoMid;
    this.groundsGfx.circle(0, 0, this.basketRadius - 3).fill({ color: bedColor });

    for (const clump of puck.clumps) {
      if (clump.severity <= 0.05) continue;
      const cx = clump.x * (this.basketRadius - 14);
      const cy = clump.y * (this.basketRadius - 14);
      const r = clump.radius * this.basketRadius * (0.4 + clump.severity * 0.75);
      this.groundsGfx
        .circle(cx, cy, r)
        .fill({ color: PALETTE.walnutDark, alpha: 0.45 + clump.severity * 0.45 })
        .stroke({ width: 1, color: PALETTE.walnutLight, alpha: clump.severity * 0.4 });
    }

    if (puck.tampCompression > 0.02) {
      const endAngle = -Math.PI * 0.5 + puck.tampCompression * Math.PI * 2;
      this.groundsGfx
        .arc(0, 0, this.basketRadius + 5, -Math.PI * 0.5, endAngle)
        .stroke({ width: 4, color: puck.tampCompression >= 0.95 ? PALETTE.ledSage : PALETTE.brassLight });
    }

    const bubbleX = -44 + (puck.tampTiltDeg / 14) * 56;
    const levelGood = Math.abs(puck.tampTiltDeg) <= 2.5;
    this.levelBubbleGfx
      .circle(bubbleX, 95, 6)
      .fill({ color: levelGood ? PALETTE.ledSage : PALETTE.terracottaWarn });

    const distPct = Math.round(puck.distributionScore * 100);
    const tampPct = Math.round(puck.tampCompression * 100);
    this.statusText.text = `WDT ${distPct}%  •  TAMP ${tampPct}%  •  TILT ${puck.tampTiltDeg.toFixed(1)}°`;
  }
}
