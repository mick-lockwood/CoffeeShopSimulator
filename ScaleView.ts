import { Container, FederatedPointerEvent, Graphics, Text } from 'pixi.js';
import { FONTS, PALETTE } from '../core/constants';
import { getBeanById } from '../data/beans';
import { elasticSnap, squashStretch } from '../render/juice';
import { getBenchNetGrams } from '../sim/scaleSim';
import type { WorkbenchSim } from '../sim/workbenchSim';

export interface HopperDropTarget {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

/**
 * Diegetic Bench Digital Scale + Illustrated Kraft Coffee Bag + Draggable Ceramic Dosing Cup.
 * Hold the coffee bag to tilt and pour beans; drag the dosing cup across to the grinder hopper.
 */
export class ScaleView extends Container {
  private readonly sim: WorkbenchSim;
  private readonly hopperTarget: HopperDropTarget;
  private readonly ledWeightText: Text;
  private readonly dosingCup: Container;
  private readonly beanPileGfx: Graphics;
  private readonly transferBadge: Container;
  private readonly bagContainer: Container;
  private readonly bagBeanTitle: Text;
  private readonly pourStreamGfx: Graphics;

  private readonly cupRestX = 0;
  private readonly cupRestY = -14;
  private cupDragging = false;
  private cupOffsetX = 0;
  private cupOffsetY = 0;
  private isBagPouring = false;
  private pourAnimPhase = 0;

  constructor(sim: WorkbenchSim, hopperTarget: HopperDropTarget) {
    super();
    this.label = 'scaleView';
    this.sim = sim;
    this.hopperTarget = hopperTarget;

    // Grounded contact shadow
    const shadow = new Graphics()
      .ellipse(0, 128, 152, 24)
      .fill({ color: PALETTE.espressoDark, alpha: 0.28 });
    this.addChild(shadow);

    // Matte charcoal scale base + brushed stainless platter
    const body = new Graphics()
      .roundRect(-132, 34, 264, 96, 12)
      .fill({ color: PALETTE.rubberMat })
      .stroke({ width: 2, color: PALETTE.espressoDark });
    const platter = new Graphics()
      .roundRect(-118, 22, 236, 18, 6)
      .fill({ color: PALETTE.steelMid })
      .stroke({ width: 2, color: PALETTE.steelDark });
    const ledHousing = new Graphics()
      .roundRect(-114, 52, 166, 62, 6)
      .fill({ color: PALETTE.ledPanel })
      .stroke({ width: 1.5, color: PALETTE.steelDark, alpha: 0.5 });
    this.addChild(body, platter, ledHousing);

    this.ledWeightText = new Text({
      text: '0.0 g',
      style: { fontFamily: FONTS.mono, fontSize: 30, fontWeight: '700', fill: PALETTE.ledAmber },
    });
    this.ledWeightText.anchor.set(1, 0.5);
    this.ledWeightText.position.set(42, 83);
    this.addChild(this.ledWeightText);

    // Physical TARE button
    const tareBtn = new Container();
    tareBtn.position.set(88, 83);
    tareBtn.eventMode = 'static';
    tareBtn.cursor = 'pointer';
    const tareBg = new Graphics()
      .roundRect(-30, -24, 60, 48, 8)
      .fill({ color: PALETTE.walnutMid })
      .stroke({ width: 2, color: PALETTE.brassMid });
    const tareLbl = new Text({
      text: 'TARE',
      style: { fontFamily: FONTS.mono, fontSize: 13, fontWeight: '700', fill: PALETTE.creamPaper },
    });
    tareLbl.anchor.set(0.5);
    tareBtn.addChild(tareBg, tareLbl);
    tareBtn.on('pointerdown', () => {
      this.sim.tareBench();
      squashStretch(tareBtn, 0.12, 0.22);
    });
    this.addChild(tareBtn);

    // Falling beans visual stream when tilting bag
    this.pourStreamGfx = new Graphics();
    this.addChild(this.pourStreamGfx);

    // Illustrated Kraft-Paper Specialty Coffee Bag (Hold to tilt & pour)
    this.bagContainer = new Container();
    this.bagContainer.position.set(-92, -162);
    this.bagContainer.eventMode = 'static';
    this.bagContainer.cursor = 'pointer';

    const bagPouch = new Graphics()
      .poly([-42, -52, 42, -52, 50, 56, -50, 56])
      .fill({ color: 0xb68b5e })
      .stroke({ width: 2.5, color: PALETTE.walnutDark });
    // Side gusset fold & tin-tie top crease
    const bagDetail = new Graphics()
      .poly([-46, -52, 46, -52, 42, -68, -42, -68])
      .fill({ color: 0x9b7248 })
      .stroke({ width: 2, color: PALETTE.walnutDark })
      .roundRect(-45, -56, 90, 8, 3)
      .fill({ color: PALETTE.walnutDark })
      .moveTo(-36, -42).lineTo(-42, 48)
      .moveTo(36, -42).lineTo(42, 48)
      .stroke({ width: 1.5, color: PALETTE.walnutDark, alpha: 0.35 });
    // Cream roaster label + bean emblem
    const bagLabel = new Graphics()
      .roundRect(-34, -34, 68, 66, 4)
      .fill({ color: PALETTE.creamPaper })
      .stroke({ width: 1.5, color: PALETTE.walnutMid })
      .ellipse(0, -14, 11, 7)
      .fill({ color: PALETTE.espressoMid })
      .moveTo(-8, -14).quadraticCurveTo(0, -17, 8, -14)
      .stroke({ width: 1.5, color: PALETTE.creamPaper });

    this.bagBeanTitle = new Text({
      text: 'HILLS\nHOLD POUR',
      style: {
        fontFamily: FONTS.mono,
        fontSize: 9,
        fontWeight: '700',
        fill: PALETTE.inkCharcoal,
        align: 'center',
        lineHeight: 12,
      },
    });
    this.bagBeanTitle.anchor.set(0.5);
    this.bagBeanTitle.position.set(0, 12);
    this.bagContainer.addChild(bagPouch, bagDetail, bagLabel, this.bagBeanTitle);

    this.bagContainer.on('pointerdown', () => {
      this.isBagPouring = true;
      this.sim.setPouringBeans(true);
      this.bagContainer.rotation = 0.56;
      squashStretch(this.bagContainer, 0.06, 0.2);
    });
    const stopPour = (): void => {
      this.isBagPouring = false;
      this.sim.setPouringBeans(false);
      this.bagContainer.rotation = 0;
    };
    this.bagContainer.on('pointerup', stopPour);
    this.bagContainer.on('pointerupoutside', stopPour);
    this.addChild(this.bagContainer);

    // Single-bean micro-tap (+0.2g) for exact 18.0g precision
    const microBtn = new Container();
    microBtn.position.set(84, -156);
    microBtn.eventMode = 'static';
    microBtn.cursor = 'pointer';
    const microBg = new Graphics()
      .circle(0, 0, 26)
      .fill({ color: PALETTE.espressoMid })
      .stroke({ width: 2, color: PALETTE.brassLight });
    const microTxt = new Text({
      text: '+0.2g',
      style: { fontFamily: FONTS.mono, fontSize: 11, fontWeight: '700', fill: PALETTE.creamPaper },
    });
    microTxt.anchor.set(0.5);
    microBtn.addChild(microBg, microTxt);
    microBtn.on('pointerdown', () => {
      this.sim.tapSingleBean();
      squashStretch(microBtn, 0.14, 0.2);
    });
    this.addChild(microBtn);

    // Draggable Ceramic Dosing Cup sitting on the platter
    this.dosingCup = new Container();
    this.dosingCup.position.set(this.cupRestX, this.cupRestY);
    this.dosingCup.eventMode = 'static';
    this.dosingCup.cursor = 'grab';

    const cupShape = new Graphics()
      .poly([-58, -32, 58, -32, 46, 36, -46, 36])
      .fill({ color: PALETTE.ceramicMatte })
      .stroke({ width: 2.5, color: PALETTE.ceramicShadow });
    const cupRim = new Graphics()
      .ellipse(0, -32, 58, 12)
      .fill({ color: PALETTE.creamPaper })
      .stroke({ width: 2, color: PALETTE.ceramicShadow });
    this.beanPileGfx = new Graphics();

    this.transferBadge = new Container();
    this.transferBadge.position.set(0, -64);
    const badgeBg = new Graphics()
      .roundRect(-68, -13, 136, 26, 4)
      .fill({ color: PALETTE.creamPaper })
      .stroke({ width: 1.5, color: PALETTE.walnutMid });
    const badgeTxt = new Text({
      text: 'DRAG TO HOPPER ↗',
      style: { fontFamily: FONTS.mono, fontSize: 10, fontWeight: '700', fill: PALETTE.inkCharcoal },
    });
    badgeTxt.anchor.set(0.5);
    this.transferBadge.addChild(badgeBg, badgeTxt);
    this.transferBadge.visible = false;

    this.dosingCup.addChild(cupShape, cupRim, this.beanPileGfx, this.transferBadge);

    this.dosingCup.on('pointerdown', (e: FederatedPointerEvent) => {
      if (getBenchNetGrams(this.sim.state) <= 0.1) return;
      const local = this.toLocal(e.global);
      this.cupDragging = true;
      this.dosingCup.cursor = 'grabbing';
      this.cupOffsetX = this.dosingCup.x - local.x;
      this.cupOffsetY = this.dosingCup.y - local.y;
      squashStretch(this.dosingCup, 0.08, 0.2);
    });
    this.addChild(this.dosingCup);
  }

  handleGlobalPointerMove(globalX: number, globalY: number): void {
    if (!this.cupDragging) return;
    const local = this.toLocal({ x: globalX, y: globalY });
    this.dosingCup.position.set(local.x + this.cupOffsetX, local.y + this.cupOffsetY);

    // Subtle pour-tilt as the cup nears the grinder hopper
    const worldX = this.x + this.dosingCup.x;
    const worldY = this.y + this.dosingCup.y;
    const dist = Math.hypot(worldX - this.hopperTarget.x, worldY - this.hopperTarget.y);
    this.dosingCup.rotation = dist < this.hopperTarget.radius * 1.2 ? 0.45 : 0;
  }

  handleGlobalPointerUp(): void {
    if (!this.cupDragging) return;
    this.cupDragging = false;
    this.dosingCup.cursor = 'grab';

    const worldX = this.x + this.dosingCup.x;
    const worldY = this.y + this.dosingCup.y;
    const dist = Math.hypot(worldX - this.hopperTarget.x, worldY - this.hopperTarget.y);

    if (dist <= this.hopperTarget.radius) {
      this.sim.transferBenchBeansToHopper();
    }

    this.dosingCup.rotation = 0;
    elasticSnap(this.dosingCup, this.cupRestX, this.cupRestY, 0.34);
  }

  sync(dt = 0.016): void {
    const net = getBenchNetGrams(this.sim.state);
    this.ledWeightText.text = `${net.toFixed(1)} g`;

    const inTarget = Math.abs(net - 18.0) <= 0.2;
    this.ledWeightText.style.fill = inTarget ? PALETTE.ledSage : PALETTE.ledAmber;
    this.transferBadge.visible = net >= 1.0 && !this.cupDragging;

    const bean = getBeanById(this.sim.state.grinder.activeBeanId);
    const shortName = bean.name.split(' ')[0].toUpperCase();
    this.bagBeanTitle.text = `${shortName}\nHOLD POUR`;

    // Animated falling roasted beans while holding the bag
    this.pourStreamGfx.clear();
    if (this.isBagPouring) {
      this.pourAnimPhase += dt * 16;
      for (let i = 0; i < 5; i++) {
        const t = ((this.pourAnimPhase + i * 0.65) % 3.2) / 3.2;
        const bx = -44 + t * 44;
        const by = -142 + t * 102;
        this.pourStreamGfx
          .ellipse(bx, by, 6, 4)
          .fill({ color: i % 2 === 0 ? PALETTE.espressoDark : PALETTE.espressoMid });
      }
    }

    this.beanPileGfx.clear();
    if (net > 0.2) {
      const fillRatio = Math.min(1, net / 24);
      const pileH = 8 + fillRatio * 20;
      this.beanPileGfx
        .ellipse(0, -32, 46 * Math.min(1, 0.5 + fillRatio * 0.5), 9)
        .fill({ color: PALETTE.espressoDark });
      const beanCount = Math.min(14, Math.ceil(net * 0.75));
      for (let i = 0; i < beanCount; i++) {
        const bx = ((i * 23) % 72) - 36;
        const by = -32 - ((i * 7) % Math.max(4, Math.floor(pileH * 0.6)));
        this.beanPileGfx
          .ellipse(bx, by, 7, 4.5)
          .fill({ color: i % 2 === 0 ? PALETTE.espressoMid : PALETTE.walnutDark });
      }
    }
  }
}
