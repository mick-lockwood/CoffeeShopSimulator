import { CanvasSource, Texture } from 'pixi.js';

export interface ProceduralTextures {
  readonly paperGrain: Texture;
  readonly walnutTimber: Texture;
  readonly softCircle: Texture;
  readonly groundSpeck: Texture;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D context unavailable for procedural textures');
  return [canvas, ctx];
}

function canvasToTexture(canvas: HTMLCanvasElement, repeat = false): Texture {
  const source = new CanvasSource({
    resource: canvas,
    addressMode: repeat ? 'repeat' : 'clamp-to-edge',
  });
  return new Texture({ source });
}

/**
 * Generates warm, tactile textures at startup (paper grain, walnut wood, particle sprites)
 * so the workbench never looks like flat vector primitives.
 */
export function createProceduralTextures(): ProceduralTextures {
  // 1. Subtle unbleached paper grain tile (128x128)
  const [paperCanvas, pCtx] = makeCanvas(128, 128);
  const pImg = pCtx.createImageData(128, 128);
  for (let i = 0; i < pImg.data.length; i += 4) {
    const n = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const v = 225 + Math.floor(Math.abs(n) * 28);
    pImg.data[i] = v;
    pImg.data[i + 1] = v - 6;
    pImg.data[i + 2] = v - 14;
    pImg.data[i + 3] = 28;
  }
  pCtx.putImageData(pImg, 0, 0);

  // 2. Warm walnut timber grain tile (256x128)
  const [woodCanvas, wCtx] = makeCanvas(256, 128);
  wCtx.fillStyle = '#5c3923';
  wCtx.fillRect(0, 0, 256, 128);
  for (let y = 0; y < 128; y += 2) {
    const wave = Math.sin(y * 0.14) * 10 + Math.cos(y * 0.05) * 6;
    wCtx.fillStyle = y % 6 === 0 ? 'rgba(42,24,14,0.28)' : 'rgba(138,91,58,0.16)';
    wCtx.fillRect(0, y, 256, 2);
    wCtx.fillStyle = 'rgba(30,16,9,0.14)';
    wCtx.fillRect((y * 17 + wave) % 256, y, 64, 1);
  }

  // 3. Soft radial puff for rising steam & crema bubbles (32x32)
  const [circleCanvas, cCtx] = makeCanvas(32, 32);
  const grad = cCtx.createRadialGradient(16, 16, 2, 16, 16, 16);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.55)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, 32, 32);

  // 4. Crisp irregular speck for coffee grounds (12x12)
  const [speckCanvas, sCtx] = makeCanvas(12, 12);
  sCtx.fillStyle = '#ffffff';
  sCtx.beginPath();
  sCtx.arc(6, 6, 4.2, 0, Math.PI * 2);
  sCtx.fill();

  return {
    paperGrain: canvasToTexture(paperCanvas, true),
    walnutTimber: canvasToTexture(woodCanvas, true),
    softCircle: canvasToTexture(circleCanvas, false),
    groundSpeck: canvasToTexture(speckCanvas, false),
  };
}
