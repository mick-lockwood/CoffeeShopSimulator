import { Container, Graphics, Text } from 'pixi.js';
import { FONTS, PALETTE } from '../core/constants';
import { squashStretch } from '../render/juice';
import { getBenchNetGrams } from '../sim/scaleSim';
import type { WorkbenchSim } from '../sim/workbenchSim';

/**
 * Diegetic Bench Digital Scale + Ceramic Dosing Cup + Bean Jar Scoop.
 * Hold the scoop to pour beans smoothly, tap the dosing cup to transfer to the grinder hopper.
 */
export class ScaleView extends Container {
  private readonly sim: WorkbenchSim;
  private readonly ledWeightText: Text;
  private readonly beanPileGfx: Graphics;
  private readonly transferBadge: Container;

  constructor(sim: WorkbenchSim) {
    super();
    this.label = 'scaleView';
    this.sim = sim;

    // Grounded contact shadow
    const shadow = new Graphics()
      .ellipse(0, 128, 152, 24)
      .fill({ color: PALETTE.espressoDark, alpha: 0.28 });
    this.addChild(shadow);

    // Matte charcoal scale base
    const body = new Graphics()
      .roundRect(-132, 34, 264, 96, 12)
      .fill({ color: PALETTE.rubberMat })
      .stroke({ width: 2, color: PALETTE.espressoDark });
    this.addChild(body);

    // Brushed stainless weighing platter
    const platter = new Graphics()
      .roundRect(-118, 22, 236, 18, 6)
      .fill({ color: PALETTE.steelMid })
      .stroke({ width: 2, color: PALETTE.steelDark });
    this.addChild(platter);

    // Recessed LED display strip
    const ledHousing = new Graphics()
      .roundRect(-114, 52, 166, 62, 6)
      .fill({ color: PALETTE.ledPanel })
      .stroke({ width: 1.5, color: PALETTE.steelDark, alpha: 0.5 });
    this.addChild(ledHousing);

    this.ledWeightText = new Text({
      text: '0.0 g',
      style: {
        fontFamily: FONTS.mono,
        fontSize: 30,
        fontWeight: '700',
        fill: PALETTE.ledAmber,
      },
    });
    this.ledWeightText.anchor.set(1, 0.5);
    this.ledWeightText.position.set(42, 83);
    this.addChild(this.ledWeightText);

    // Physical TARE button on scale face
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

    // Ceramic dosing cup sitting on the platter
    const dosingCup = new Container();
    dosingCup.position.set(0, -14);
    dosingCup.eventMode = 'static';
    dosingCup.cursor = 'pointer';

    const cupShape = new Graphics()
      .poly([-58, -32, 58, -32, 46, 36, -46, 36])
      .fill({ color: PALETTE.ceramicMatte })
      .stroke({ width: 2.5, color: PALETTE.ceramicShadow });
    const cupRim = new Graphics()
      .ellipse(0, -32, 58, 12)
      .fill({ color: PALETTE.creamPaper })
      .stroke({ width: 2, color: PALETTE.ceramicShadow });
    this.beanPileGfx = new Graphics();
    dosingCup.addChild(cupShape, cupRim, this.beanPileGfx);

    dosingCup.on('pointerdown', () => {
      if (this.sim.transferBenchBeansToHopper()) {
        squashStretch(dosingCup, 0.14, 0.3);
      }
    });
    this.addChild(dosingCup);

    // Subtle diegetic transfer tag on cup when beans are weighed
    this.transferBadge = new Container();
    this.transferBadge.position.set(0, -76);
    const badgeBg = new Graphics()
      .roundRect(-64, -14, 128, 28, 4)
      .fill({ color: PALETTE.creamPaper })
      .stroke({ width: 1.5, color: PALETTE.walnutMid });
    const badgeTxt = new Text({
      text: 'TO HOPPER ↗',
      style: { fontFamily: FONTS.mono, fontSize: 11, fontWeight: '700', fill: PALETTE.inkCharcoal },
    });
    badgeTxt.anchor.set(0.5);
    this.transferBadge.addChild(badgeBg, badgeTxt);
    this.transferBadge.visible = false;
    this.addChild(this.transferBadge);

    // Interactive Bean Scoop (Hold to pour smoothly; right-hand micro-tap +0.2g)
    const scoop = new Container();
    scoop.position.set(-76, -152);
    scoop.eventMode = 'static';
    scoop.cursor = 'grab';
    const scoopGfx = new Graphics()
      .roundRect(-48, -22, 96, 44, 16)
      .fill({ color: PALETTE.brassMid })
      .stroke({ width: 2.5, color: PALETTE.brassDark })
      .roundRect(40, -7, 46, 14, 6)
      .fill({ color: PALETTE.walnutDark });
    const scoopTxt = new Text({
      text: 'HOLD POUR',
      style: { fontFamily: FONTS.mono, fontSize: 11, fontWeight: '700', fill: PALETTE.creamPaper },
    });
    scoopTxt.anchor.set(0.5);
    scoop.addChild(scoopGfx, scoopTxt);

    scoop.on('pointerdown', () => {
      this.sim.setPouringBeans(true);
      scoop.rotation = 0.32;
      squashStretch(scoop, 0.08, 0.2);
    });
    const stopPour = (): void => {
      this.sim.setPouringBeans(false);
      scoop.rotation = 0;
    };
    scoop.on('pointerup', stopPour);
    scoop.on('pointerupoutside', stopPour);
    this.addChild(scoop);

    // Micro-bean tap (+0.2g) for exact 18.0g precision
    const microBtn = new Container();
    microBtn.position.set(82, -152);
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
  }

  sync(): void {
    const net = getBenchNetGrams(this.sim.state);
    this.ledWeightText.text = `${net.toFixed(1)} g`;

    // Highlight LED in sage green when inside 18.0g +/- 0.2g sweet spot
    const inTarget = Math.abs(net - 18.0) <= 0.2;
    this.ledWeightText.style.fill = inTarget ? PALETTE.ledSage : PALETTE.ledAmber;
    this.transferBadge.visible = net >= 1.0;

    this.beanPileGfx.clear();
    if (net > 0.2) {
      const fillRatio = Math.min(1, net / 24);
      const pileH = 8 + fillRatio * 20;
      this.beanPileGfx
        .ellipse(0, -32, 46 * Math.min(1, 0.5 + fillRatio * 0.5), 9)
        .fill({ color: PALETTE.espressoDark });
      // Individual roasted coffee beans peeking over rim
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
