import { Container, FederatedPointerEvent, Graphics, Text } from 'pixi.js';
import { FONTS, PALETTE } from '../core/constants';
import type { PortafilterLocation } from '../core/types';
import { elasticSnap, squashStretch } from '../render/juice';
import type { WorkbenchSim } from '../sim/workbenchSim';

export interface PortafilterAnchor {
  readonly location: PortafilterLocation;
  readonly x: number;
  readonly y: number;
  readonly snapRadius: number;
}

/**
 * Draggable Bottomless Portafilter (brushed steel basket + turned walnut handle).
 * Automatically hides while docked in top-down PrepMatView or twist-lock EspressoMachineView.
 */
export class PortafilterView extends Container {
  private readonly sim: WorkbenchSim;
  private readonly anchors: readonly PortafilterAnchor[];
  private readonly basketFillGfx: Graphics;
  private readonly badgeText: Text;

  private dragging = false;
  private dragOffsetX = 0;
  private dragOffsetY = 0;

  constructor(sim: WorkbenchSim, anchors: readonly PortafilterAnchor[]) {
    super();
    this.label = 'portafilterView';
    this.sim = sim;
    this.anchors = anchors;

    this.eventMode = 'static';
    this.cursor = 'grab';

    const shadow = new Graphics()
      .ellipse(26, 22, 92, 16)
      .fill({ color: PALETTE.espressoDark, alpha: 0.25 });

    const ears = new Graphics()
      .roundRect(-52, -14, 104, 12, 4)
      .fill({ color: PALETTE.steelMid })
      .stroke({ width: 2, color: PALETTE.steelDark });
    const basket = new Graphics()
      .roundRect(-38, -22, 76, 42, 8)
      .fill({ color: PALETTE.steelLight })
      .stroke({ width: 2.5, color: PALETTE.steelDark });

    const collar = new Graphics()
      .roundRect(36, -10, 18, 20, 4)
      .fill({ color: PALETTE.brassMid })
      .stroke({ width: 1.5, color: PALETTE.brassDark });
    const handle = new Graphics()
      .roundRect(52, -13, 98, 26, 12)
      .fill({ color: PALETTE.walnutDark })
      .stroke({ width: 2, color: PALETTE.espressoDark });

    this.basketFillGfx = new Graphics();
    this.badgeText = new Text({
      text: 'EMPTY',
      style: { fontFamily: FONTS.mono, fontSize: 11, fontWeight: '700', fill: PALETTE.creamPaper },
    });
    this.badgeText.anchor.set(0.5);
    this.badgeText.position.set(100, 0);

    this.addChild(shadow, ears, basket, this.basketFillGfx, collar, handle, this.badgeText);

    const initial = this.getAnchor('cradle');
    this.position.set(initial.x, initial.y);

    this.on('pointerdown', (e: FederatedPointerEvent) => {
      this.startExternalDrag(e);
    });
  }

  /** Starts dragging from either the side-view portafilter or the top-down prep-mat handle. */
  startExternalDrag(e: FederatedPointerEvent): void {
    if (this.sim.state.extraction.isActive || !this.parent) return;
    const parentPos = this.parent.toLocal(e.global);
    this.visible = true;
    if (this.sim.state.portafilter.location === 'prep-mat') {
      this.position.set(parentPos.x, parentPos.y);
      this.dragOffsetX = 0;
      this.dragOffsetY = 0;
    } else {
      this.dragOffsetX = this.x - parentPos.x;
      this.dragOffsetY = this.y - parentPos.y;
    }
    this.dragging = true;
    this.cursor = 'grabbing';
    squashStretch(this, 0.08, 0.2);
  }

  handleGlobalPointerMove(globalX: number, globalY: number): void {
    if (!this.dragging || !this.parent) return;
    const local = this.parent.toLocal({ x: globalX, y: globalY });
    this.position.set(local.x + this.dragOffsetX, local.y + this.dragOffsetY);
  }

  handleGlobalPointerUp(): void {
    if (!this.dragging) return;
    this.dragging = false;
    this.cursor = 'grab';

    let best = this.getAnchor(this.sim.state.portafilter.location);
    let bestDist = Infinity;
    for (const anchor of this.anchors) {
      const d = Math.hypot(this.x - anchor.x, this.y - anchor.y);
      if (d < anchor.snapRadius && d < bestDist) {
        best = anchor;
        bestDist = d;
      }
    }

    if (best.location === 'knock-box') {
      this.sim.knockOutPuck();
      const cradle = this.getAnchor('cradle');
      elasticSnap(this, cradle.x, cradle.y, 0.35);
      return;
    }

    this.sim.movePortafilter(best.location);
    elasticSnap(this, best.x, best.y, 0.32);
  }

  snapToLocation(loc: PortafilterLocation): void {
    if (this.dragging) return;
    const anchor = this.getAnchor(loc);
    elasticSnap(this, anchor.x, anchor.y, 0.3);
  }

  sync(): void {
    const { portafilter } = this.sim.state;
    const dockedInSpecialView =
      portafilter.location === 'group-head' || portafilter.location === 'prep-mat';
    this.visible = !dockedInSpecialView || this.dragging;

    const puck = portafilter.puck;
    this.basketFillGfx.clear();

    if (puck.doseGrams > 0.5) {
      const moundH = puck.tampCompression > 0.8 ? 4 : Math.min(18, 4 + (puck.doseGrams / 20) * 14);
      const color = puck.isSpent ? PALETTE.espressoDark : PALETTE.espressoMid;
      this.basketFillGfx
        .ellipse(0, -22, 34, moundH)
        .fill({ color });
      this.badgeText.text = puck.isSpent
        ? 'SPENT'
        : puck.tampCompression >= 0.9
          ? 'TAMPED'
          : `${puck.doseGrams.toFixed(1)}g`;
    } else {
      this.badgeText.text = 'DRAG ME';
    }
  }

  private getAnchor(loc: PortafilterLocation): PortafilterAnchor {
    return this.anchors.find((a) => a.location === loc) ?? this.anchors[0];
  }
}
