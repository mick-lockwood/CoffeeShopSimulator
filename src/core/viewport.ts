import { Application, Container, Graphics } from 'pixi.js';
import { PALETTE, STAGE_HEIGHT, STAGE_WIDTH } from './constants';

export interface ViewportController {
  readonly stageRoot: Container;
  readonly letterboxLayer: Graphics;
  resize: () => void;
}

/**
 * Locks the playable workbench to a crisp 16:9 virtual coordinate space (1920x1080)
 * scaled cleanly into any browser window with neat dark-wood letterboxing.
 */
export function createViewport(app: Application): ViewportController {
  const stageRoot = new Container();
  stageRoot.label = 'stageRoot';

  const letterboxLayer = new Graphics();
  letterboxLayer.label = 'letterboxFrame';

  app.stage.addChild(stageRoot);
  app.stage.addChild(letterboxLayer);

  const resize = (): void => {
    // Use logical screen dimensions (CSS pixels), NOT physical renderer buffer pixels
    const viewW = Math.max(1, app.screen.width);
    const viewH = Math.max(1, app.screen.height);
    const scale = Math.min(viewW / STAGE_WIDTH, viewH / STAGE_HEIGHT);

    stageRoot.scale.set(scale);
    stageRoot.position.set(
      Math.floor((viewW - STAGE_WIDTH * scale) * 0.5),
      Math.floor((viewH - STAGE_HEIGHT * scale) * 0.5),
    );

    const frameX = stageRoot.position.x;
    const frameY = stageRoot.position.y;
    const frameW = STAGE_WIDTH * scale;
    const frameH = STAGE_HEIGHT * scale;

    letterboxLayer.clear();
    if (frameX > 0) {
      letterboxLayer
        .rect(0, 0, frameX, viewH)
        .rect(frameX + frameW, 0, viewW - (frameX + frameW), viewH)
        .fill({ color: PALETTE.letterboxBg });
    }
    if (frameY > 0) {
      letterboxLayer
        .rect(0, 0, viewW, frameY)
        .rect(0, frameY + frameH, viewW, viewH - (frameY + frameH))
        .fill({ color: PALETTE.letterboxBg });
    }
    letterboxLayer
      .rect(frameX, frameY, frameW, frameH)
      .stroke({ width: 2, color: PALETTE.walnutDark, alpha: 0.65 });
  };

  resize();
  app.renderer.on('resize', resize);
  window.addEventListener('resize', resize);

  return { stageRoot, letterboxLayer, resize };
}
