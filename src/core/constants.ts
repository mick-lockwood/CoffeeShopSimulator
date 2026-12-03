export const STAGE_WIDTH = 1920;
export const STAGE_HEIGHT = 1080;

export const FIXED_DT = 1 / 60;

/** Warm, tactile specialty-cafe palette (strictly no neon/SaaS colours). */
export const PALETTE = {
  letterboxBg: 0x1b130e,
  wallCream: 0xece3d5,
  wallWarmShadow: 0xd9cbb7,
  chalkboard: 0x262925,
  chalkboardFrame: 0x6b472b,
  chalkText: 0xf1eadc,
  walnutDark: 0x4a2e1b,
  walnutMid: 0x674128,
  walnutLight: 0x845739,
  espressoDark: 0x24160e,
  espressoMid: 0x3b2416,
  espressoCrema: 0xc2813f,
  espressoBlonde: 0xdcb472,
  creamPaper: 0xf5ede0,
  creamPaperEdge: 0xd9ccb8,
  inkCharcoal: 0x2c241e,
  inkMuted: 0x6a5c50,
  steelLight: 0xd7d4ce,
  steelMid: 0xb2aea6,
  steelDark: 0x77736c,
  brassLight: 0xd9b36c,
  brassMid: 0xb58a43,
  brassDark: 0x7a5924,
  ceramicMatte: 0xf0e9dd,
  ceramicShadow: 0xcfc4b2,
  sageMuted: 0x6f8470,
  sageDark: 0x4b5e4c,
  terracottaWarn: 0xb9583c,
  ledPanel: 0x1e1c1a,
  ledAmber: 0xe6a852,
  ledSage: 0x9bc48e,
  rubberMat: 0x2f2a27,
} as const;

export const FONTS = {
  display: '"Fraunces", Georgia, serif',
  editorial: '"Newsreader", Georgia, serif',
  mono: '"Space Mono", "Courier New", monospace',
} as const;

export const BREW_CONSTANTS = {
  cupTareGrams: 112.4,
  targetBoilerPressureBar: 9.0,
  targetBoilerTempC: 93.0,
  preInfusionSec: 4.0,
  minGrindSetting: 1,
  maxGrindSetting: 100,
  scoopPourRateGramsPerSec: 6.4,
  grindRateGramsPerSec: 4.2,
} as const;
