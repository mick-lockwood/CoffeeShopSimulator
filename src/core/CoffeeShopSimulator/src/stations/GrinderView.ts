import { Container, FederatedPointerEvent, Graphics, Text } from 'pixi.js';
import { FONTS, PALETTE } from '../core/constants';
import { squashStretch } from '../render/juice';
import type { WorkbenchSim } from '../sim/workbenchSim';

/**
 * Diegetic Single-Dose Specialty Grinder:
 * - Transparent hopper showing weighed beans
 * - Interactive rotary grind-size dial (drag horizontally or tap +/-)
 * - Dosing fork for portafilter + tactile brass grind toggle switch
 */
export class GrinderView extends Container {
  private readonly sim: WorkbenchSim;
  private readonly hopperFillGfx: Graphics;
  private readonly hopperText: Text;
  private readonly dialKnob: Container;
  private readonly dialReadout: Text;
  private readonly grindSwitchGfx: Graphics;
  private readonly grindSwitchTxt: Text;
  private dialDragging = false;
  private dialStartX = 0;
  private dialStartSetting = 24;

  constructor(sim: WorkbenchSim) {
    super();
    this.label = 'grinderView';
    this.sim = sim;

    // Grounded shadow
    const shadow = new Graphics()
      .ellipse(0, 178, 126, 22)
      .fill({ color: PALETTE.espressoDark, alpha: 0.3 });
    this.addChild(shadow);

    // Grinder base & brushed steel column
    const base = new Graphics()
      .roundRect(-108, 136, 216, 44, 10)
      .fill({ color: PALETTE.walnutDark })
      .stroke({ width: 2, color: PALETTE.espressoDark });
    const column = new Graphics()
      .roundRect(-78, -96, 156, 236, 14)
      .fill({ color: PALETTE.steelMid })
      .stroke({ width: 2.5, color: PALETTE.steelDark });
    const walnutAccent = new Graphics()
      .roundRect(-64, -84, 128, 32, 6)
      .fill({ color: PALETTE.walnutMid });
    this.addChild(base, column, walnutAccent);

    // Glass bean hopper on top
    const hopperBack = new Graphics()
      .poly([-58, -210, 58, -210, 34, -96, -34, -96])
      .fill({ color: PALETTE.creamPaper, alpha: 0.35 })
      .stroke({ width: 2.5, color: PALETTE.steelDark });
    this.hopperFillGfx = new Graphics();
    const hopperLid = new Graphics()
      .roundRect(-64, -222, 128, 14, 5)
      .fill({ color: PALETTE.walnutDark })
      .stroke({ width: 2, color: PALETTE.brassMid });
    this.hopperText = new Text({
      text: '0.0g',
      style: { fontFamily: FONTS.mono, fontSize: 13, fontWeight: '700', fill: PALETTE.creamPaper },
    });
    this.hopperText.anchor.set(0.5);
    this.hopperText.position.set(0, -156);
    this.addChild(hopperBack, this.hopperFillGfx, hopperLid, this.hopperText);

    // Interactive Grind-Size Dial (drag left = finer, right = coarser)
    const dialPlate = new Graphics()
      .roundRect(-68, -42, 136, 68, 8)
      .fill({ color: PALETTE.espressoDark })
      .stroke({ width: 1.5, color: PALETTE.brassMid });
    this.addChild(dialPlate);

    const fineLabel = new Text({
      text: 'FINE',
      style: { fontFamily: FONTS.mono, fontSize: 10, fill: PALETTE.creamPaper },
    });
    fineLabel.position.set(-60, -36);
    const coarseLabel = new Text({
      text: 'COARSE',
      style: { fontFamily: FONTS.mono, fontSize: 10, fill: PALETTE.creamPaper },
    });
    coarseLabel.anchor.set(1, 0);
    coarseLabel.position.set(60, -36);
    this.addChild(fineLabel, coarseLabel);

    this.dialKnob = new Container();
    this.dialKnob.position.set(0, -4);
    this.dialKnob.eventMode = 'static';
    this.dialKnob.cursor = 'ew-resize';
    const knobBody = new Graphics()
      .circle(0, 0, 22)
      .fill({ color: PALETTE.brassMid })
      .stroke({ width: 2.5, color: PALETTE.brassLight })
      .moveTo(0, -18)
      .lineTo(0, -4)
      .stroke({ width: 3, color: PALETTE.espressoDark });
    this.dialKnob.addChild(knobBody);
    this.addChild(this.dialKnob);

    this.dialReadout = new Text({
      text: 'DIAL 26',
      style: { fontFamily: FONTS.mono, fontSize: 12, fontWeight: '700', fill: PALETTE.ledAmber },
    });
    this.dialReadout.anchor.set(0.5);
    this.dialReadout.position.set(0, 36);
    this.addChild(this.dialReadout);

    this.dialKnob.on('pointerdown', (e: FederatedPointerEvent) => {
      this.dialDragging = true;
      this.dialStartX = e.global.x;
      this.dialStartSetting = this.sim.state.grinder.grindSetting;
    });

    // Dosing chute + portafilter fork
    const chute = new Graphics()
      .poly([-24, 52, 24, 52, 16, 86, -16, 86])
      .fill({ color: PALETTE.steelDark });
    const fork = new Graphics()
      .roundRect(-54, 114, 108, 12, 4)
      .fill({ color: PALETTE.steelLight })
      .stroke({ width: 2, color: PALETTE.steelDark });
    this.addChild(chute, fork);

    // Physical Grind Toggle Switch
    const grindBtn = new Container();
    grindBtn.position.set(0, 158);
    grindBtn.eventMode = 'static';
    grindBtn.cursor = 'pointer';
    this.grindSwitchGfx = new Graphics();
    this.grindSwitchTxt = new Text({
      text: 'GRIND',
      style: { fontFamily: FONTS.mono, fontSize: 13, fontWeight: '700', fill: PALETTE.creamPaper },
    });
    this.grindSwitchTxt.anchor.set(0.5);
    grindBtn.addChild(this.grindSwitchGfx, this.grindSwitchTxt);
    grindBtn.on('pointerdown', () => {
      this.sim.toggleGrind();
      squashStretch(grindBtn, 0.1, 0.22);
    });
    this.addChild(grindBtn);
  }

  handleGlobalPointerMove(globalX: number): void {
    if (!this.dialDragging) return;
    const deltaClicks = Math.round((globalX - this.dialStartX) / 8);
    this.sim.adjustGrindSetting(this.dialStartSetting + deltaClicks);
  }

  handleGlobalPointerUp(): void {
    this.dialDragging = false;
  }

  /** World-ish chute exit coordinates relative to this container. */
  getChuteExitOffset(): { x: number; y: number } {
    return { x: 0, y: 92 };
  }

  sync(): void {
    const { grinder } = this.sim.state;
    this.hopperText.text = `${grinder.hopperGrams.toFixed(1)}g`;
    this.dialReadout.text = `DIAL ${grinder.grindSetting}`;

    // Rotate knob visually across 270 degrees
    const norm = (grinder.grindSetting - 1) / 99;
    this.dialKnob.rotation = -2.2 + norm * 4.4;

    this.hopperFillGfx.clear();
    if (grinder.hopperGrams > 0.1) {
      const h = Math.min(96, 18 + (grinder.hopperGrams / 25) * 76);
      const topHalfW = 34 + (h / 114) * 22;
      this.hopperFillGfx
        .poly([-topHalfW, -96 - h, topHalfW, -96 - h, 33, -96, -33, -96])
        .fill({ color: PALETTE.espressoMid });
    }

    this.grindSwitchGfx.clear();
    this.grindSwitchGfx
      .roundRect(-64, -16, 128, 32, 6)
      .fill({ color: grinder.isGrinding ? PALETTE.sageMuted : PALETTE.brassMid })
      .stroke({ width: 2, color: PALETTE.brassDark });
    this.grindSwitchTxt.text = grinder.isGrinding ? 'GRINDING…' : 'GRIND';
  }
}
