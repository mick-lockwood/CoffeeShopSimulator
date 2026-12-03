import { Container, Graphics, Text } from 'pixi.js';
import { FONTS, PALETTE } from '../core/constants';
import { getBeanById } from '../data/beans';
import { squashStretch } from '../render/juice';
import type { WorkbenchSim } from '../sim/workbenchSim';

/**
 * Diegetic Wall Chalkboard (active bean + target recipe, click to switch origin),
 * Walnut Knock-Box (click to knock out spent puck), and Cream Paper Tasting-Note Slip.
 */
export class KnockBoxAndSlipView extends Container {
  private readonly sim: WorkbenchSim;
  private readonly chalkBeanText: Text;
  private readonly chalkTargetText: Text;
  private readonly slipContainer: Container;
  private readonly slipHeader: Text;
  private readonly slipStats: Text;
  private readonly slipVerdict: Text;
  private readonly slipNotes: Text;

  constructor(sim: WorkbenchSim) {
    super();
    this.label = 'knockBoxAndSlipView';
    this.sim = sim;

    // 1. Wall Chalkboard (top-left above scale & grinder)
    const board = new Container();
    board.position.set(370, 152);
    board.eventMode = 'static';
    board.cursor = 'pointer';
    const frame = new Graphics()
      .roundRect(-290, -104, 580, 208, 10)
      .fill({ color: PALETTE.chalkboardFrame })
      .roundRect(-274, -88, 548, 176, 6)
      .fill({ color: PALETTE.chalkboard });
    const title = new Text({
      text: 'TODAY ON BAR  •  TAP TO SWAP BEAN',
      style: { fontFamily: FONTS.mono, fontSize: 12, fill: PALETTE.brassLight, letterSpacing: 1.5 },
    });
    title.position.set(-252, -70);

    this.chalkBeanText = new Text({
      text: '',
      style: { fontFamily: FONTS.display, fontSize: 28, fontWeight: '700', fill: PALETTE.chalkText },
    });
    this.chalkBeanText.position.set(-252, -44);

    this.chalkTargetText = new Text({
      text: 'TARGET: 18.0g IN  →  36.0g OUT  •  27–30s  •  9 BAR',
      style: { fontFamily: FONTS.mono, fontSize: 14, fill: PALETTE.chalkText },
    });
    this.chalkTargetText.position.set(-252, 24);
    board.addChild(frame, title, this.chalkBeanText, this.chalkTargetText);

    board.on('pointerdown', () => {
      this.sim.cycleActiveBean();
      squashStretch(board, 0.03, 0.22);
    });
    this.addChild(board);

    // 2. Walnut Knock-Box (bottom-left of counter)
    const knockBox = new Container();
    knockBox.position.set(174, 916);
    knockBox.eventMode = 'static';
    knockBox.cursor = 'pointer';
    const boxShadow = new Graphics()
      .ellipse(0, 62, 110, 18)
      .fill({ color: PALETTE.espressoDark, alpha: 0.3 });
    const boxBody = new Graphics()
      .roundRect(-96, -42, 192, 102, 10)
      .fill({ color: PALETTE.walnutDark })
      .stroke({ width: 2.5, color: PALETTE.espressoDark })
      .roundRect(-80, -34, 160, 44, 6)
      .fill({ color: PALETTE.espressoDark });
    const knockBar = new Graphics()
      .roundRect(-88, -18, 176, 14, 7)
      .fill({ color: PALETTE.rubberMat })
      .stroke({ width: 1.5, color: PALETTE.steelMid });
    const knockLbl = new Text({
      text: 'KNOCK BOX',
      style: { fontFamily: FONTS.mono, fontSize: 12, fontWeight: '700', fill: PALETTE.creamPaper },
    });
    knockLbl.anchor.set(0.5);
    knockLbl.position.set(0, 34);
    knockBox.addChild(boxShadow, boxBody, knockBar, knockLbl);
    knockBox.on('pointerdown', () => {
      this.sim.knockOutPuck();
      squashStretch(knockBox, 0.08, 0.24);
    });
    this.addChild(knockBox);

    // 3. Physical Unbleached Cream Tasting-Note Slip (top-right wall pin above steam wand)
    this.slipContainer = new Container();
    this.slipContainer.position.set(1720, 192);
    this.slipContainer.rotation = 0.02;
    const slipShadow = new Graphics()
      .roundRect(-142, -138, 292, 286, 4)
      .fill({ color: PALETTE.espressoDark, alpha: 0.22 });
    const slipPaper = new Graphics()
      .roundRect(-148, -144, 292, 286, 3)
      .fill({ color: PALETTE.creamPaper })
      .stroke({ width: 1.5, color: PALETTE.creamPaperEdge });
    const pinHead = new Graphics()
      .circle(0, -130, 8)
      .fill({ color: PALETTE.brassMid })
      .stroke({ width: 2, color: PALETTE.brassDark });

    this.slipHeader = new Text({
      text: 'TASTING SLIP',
      style: { fontFamily: FONTS.mono, fontSize: 12, fontWeight: '700', fill: PALETTE.inkMuted },
    });
    this.slipHeader.anchor.set(0.5, 0);
    this.slipHeader.position.set(0, -112);

    this.slipStats = new Text({
      text: 'Pull a shot or brew a V60\nto inspect tasting notes.',
      style: {
        fontFamily: FONTS.mono,
        fontSize: 12,
        fill: PALETTE.inkCharcoal,
        lineHeight: 20,
        wordWrap: true,
        wordWrapWidth: 252,
      },
    });
    this.slipStats.position.set(-126, -80);

    this.slipVerdict = new Text({
      text: '',
      style: {
        fontFamily: FONTS.display,
        fontSize: 17,
        fontWeight: '700',
        fill: PALETTE.walnutDark,
        wordWrap: true,
        wordWrapWidth: 252,
      },
    });
    this.slipVerdict.position.set(-126, 20);

    this.slipNotes = new Text({
      text: '',
      style: {
        fontFamily: FONTS.editorial,
        fontSize: 14,
        fontStyle: 'italic',
        fill: PALETTE.inkMuted,
        wordWrap: true,
        wordWrapWidth: 252,
      },
    });
    this.slipNotes.position.set(-126, 72);

    this.slipContainer.addChild(
      slipShadow,
      slipPaper,
      pinHead,
      this.slipHeader,
      this.slipStats,
      this.slipVerdict,
      this.slipNotes,
    );
    this.addChild(this.slipContainer);
  }

  pulseSlip(): void {
    squashStretch(this.slipContainer, 0.06, 0.35);
  }

  sync(): void {
    const bean = getBeanById(this.sim.state.grinder.activeBeanId);
    this.chalkBeanText.text = `${bean.name} (${bean.origin})`;
    this.chalkTargetText.text =
      `ESP: 18g→36g (27–30s)  |  V60: 15g→240g (DIAL ${bean.idealGrindSetting['pour-over']})`;

    const slip = this.sim.state.lastTastingSlip;
    if (!slip) return;

    const title = slip.drinkTitle ? slip.drinkTitle.toUpperCase() : 'ESPRESSO';
    this.slipHeader.text = `${title}  •  ${slip.qualityScore}/100`;
    this.slipStats.text =
      `BEAN:  ${slip.beanName}\n` +
      `DOSE:  ${slip.doseGrams.toFixed(1)}g   YIELD: ${slip.yieldGrams.toFixed(1)}g\n` +
      `TIME:  ${slip.elapsedSec.toFixed(1)}s   EY: ${slip.extractionYieldPct.toFixed(1)}% (${slip.ratioLabel})`;
    this.slipVerdict.text = slip.verdict;
    this.slipNotes.text = `Notes: ${slip.notes.join(' • ')}`;
  }
}
