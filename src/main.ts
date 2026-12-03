import * as PIXI from 'pixi.js';
import { Application } from 'pixi.js';
import { gsap } from 'gsap';
import { PixiPlugin } from 'gsap/PixiPlugin';
import { PALETTE } from './core/constants';
import { attachGameLoop } from './core/gameLoop';
import { createViewport } from './core/viewport';
import { EspressoWorkbenchScene } from './scenes/EspressoWorkbenchScene';

async function bootstrap(): Promise<void> {
  gsap.registerPlugin(PixiPlugin);
  PixiPlugin.registerPIXI(PIXI);

  const app = new Application();
  await app.init({
    resizeTo: window,
    background: PALETTE.letterboxBg,
    antialias: true,
    autoDensity: true,
    resolution: Math.min(window.devicePixelRatio || 1, 2),
  });

  document.body.appendChild(app.canvas);

  const viewport = createViewport(app);
  const workbench = new EspressoWorkbenchScene(viewport.stageRoot);
  viewport.stageRoot.addChild(workbench);

  attachGameLoop(app.ticker, {
    fixedUpdate: (dt) => workbench.fixedUpdate(dt),
    renderUpdate: (dt) => workbench.renderUpdate(dt),
  });
}

bootstrap().catch((err) => {
  console.error('[Dialed In] Failed to initialise PixiJS v8 workbench:', err);
});
