# Project Brief: Specialty Coffee Shop Simulator (Browser Indie Game)

## Role & Objective
Act as a senior indie game developer and technical artist. We are building a tactile, browser-based specialty coffee shop simulator that looks and feels like a polished mobile/console indie title (in the spirit of Good Pizza, Great Pizza, Papers, Please, and Coffee Talk). It will run in desktop and mobile browsers using unified mouse/touch pointer gestures.

## Tech Stack & Repo Architecture
- **Build Tool & Language:** Vite 8 (v8.4+) with TypeScript and strict ES Modules.
- **2D Engine:** PixiJS v8 (v8.23+), initialised asynchronously via `await app.init()`. Use the modern v8 Graphics API (define shape first, then `.fill()` / `.stroke()`), `Container` as the base class, and `ParticleContainer` for steam, falling grounds, and crema bubbles. Reference the official PixiJS skills bundled in `node_modules/pixi.js/skills/` to avoid legacy v7 syntax.
- **Animation & Game Feel:** GSAP with `PixiPlugin` (`gsap.registerPlugin(PixiPlugin)` and `PixiPlugin.registerPIXI(PIXI)`) for tactile easing, squash-and-stretch, elastic snaps, and camera micro-shake.
- **Viewport:** Lock the play area to a responsive 16:9 stage scaled cleanly to the browser window with neat letterboxing on ultra-wide or tall screens.
- **Strict DOM Ban:** Do NOT build gameplay, menus, or HUDs out of HTML buttons, CSS grids, Tailwind cards, or modal popups. The entire workbench, equipment, register, and settings must be rendered inside the PixiJS canvas.
- **Input:** PixiJS v8 federated Pointer Events (`pointerdown`, `pointermove`, `pointerup`) supporting smooth drag-and-drop, circular scrubbing, press-and-hold pressure, and tilt/pour gestures.
- **Audio:** Procedural foley synthesised via the Web Audio API (burr grinder hum, ceramic clinks, portafilter lock, steam wand hiss, espresso drip, register chime) with subtle pitch variation.
- **Persistence:** Auto-save daily progress, upgrades, and cash to `localStorage` with a versioned schema.
- **Modularity:** Keep every file focused and under ~350 lines. Separate pure simulation/physics logic from PixiJS rendering so mechanics can be tuned without touching canvas code.

## Core Barista Mechanics (Gesture-Driven Workflow)
Every drink is built through physical, step-by-step interactions that calculate extraction quality, temperature, and texture. No "click button to auto-brew" timers.
1. **Weighing:** Scoop/pour beans onto a digital bench scale with a working Tare button and live LED readout. Hitting target weight (e.g., 18.0g +/- 0.2g) affects flavour balance.
2. **Grinding:** Transfer beans to the hopper. Include an interactive grind-size dial (fine for espresso, medium-coarse for pour-over) that directly governs flow rate and extraction time.
3. **Dosing & WDT:** Dose grounds into the portafilter. Click and drag a WDT needle tool in circular motions across the basket to visibly break up clumps and level the bed.
4. **Tamping:** Press and hold the tamper downward while keeping horizontal alignment steady. Uneven tamping causes visible channelling during extraction.
5. **Brewing:**
   - **Espresso:** Drag and twist the portafilter into the group head, place a cup on the drip-tray scale, and manually start/stop the shot based on target yield and time (e.g., 36g in 27 to 30 seconds). Render the stream shifting from dark tiger-striping to blonding.
   - **Pour-Over / Dripper:** Place paper filter, rinse, dose grounds, and move a gooseneck kettle in concentric circles to bloom and hold water level.
6. **Milk Steaming:** Purge the steam wand, submerge the tip at the right depth/angle to form a swirling microfoam vortex, and cut steam at 60 to 65°C before scorching.

## Cafe Operations & Game Loop
- **Opening & Closing:** Flip the physical door sign, wait for boiler pressure to climb, restock beans/milk, and backflush/wipe down at close.
- **POS Register & Orders:** Customers order specific drinks (Espresso, Long Black, Flat White, Latte, Cappuccino, Pour-Over, Iced variants) with milk and size modifiers. Ring up orders on an interactive counter POS, take payment, and pin the printed paper docket to the overhead rail.
- **Progression:** End-of-day paper receipt detailing gross sales, bean/milk COGS, waste, and tips based on drink accuracy. Spend profits on gear upgrades (better burrs, precision baskets, faster kettle, new bean origins).

## Strict Visual & UI Rules (Anti-Generic AI Aesthetic)
- **Forbidden Patterns:** No dark-mode neon glows, no purple/blue gradients, no rounded-rectangle SaaS cards, no generic HUD bars pinned to the top of the screen, and no default system fonts (Arial, Inter, Roboto).
- **Diegetic UI Only:** Display state on physical in-world objects: brew pressure on an analogue brass gauge, shot timer and weight on the scale LED, active orders on pinned paper dockets, and menu/shop status on a wall chalkboard.
- **Art Direction:** Warm, tactile 2D illustrated/vector aesthetic with layered depth, subtle paper/grain texture, soft directional cafe lighting, and grounded contact shadows. Palette: warm espresso browns, unbleached cream paper, matte ceramic, brushed stainless steel, walnut timber, and muted sage.
- **Game Feel:** Use GSAP timelines for squash-and-stretch micro-animations, PixiJS particle effects (falling grounds, rising steam, crema bubbles), and subtle stage shake on heavy actions (locking portafilter, knocking out puck).

## Execution Rules
Do NOT write the entire game in one go. Follow this strict phased process:
1. Propose the full `src/` directory tree and core TypeScript interfaces (`Bean`, `DrinkRecipe`, `Order`, `ExtractionState`, `StationState`).
2. Propose a 5-phase build roadmap starting with a playable espresso workbench prototype before adding customers, register, or economy.
3. Wait for my approval before scaffolding the project and writing Phase 1.


src/
├── main.ts                         # Entry point: async PixiJS v8 init, GSAP PixiPlugin registration, boot
├── core/
│   ├── types.ts                    # Core domain interfaces (Bean, DrinkRecipe, Order, ExtractionState, StationState)
│   ├── constants.ts                # 16:9 virtual stage (1920x1080), palette tokens, physics & brewing constants
│   ├── viewport.ts                 # Responsive 16:9 letterbox scaling & pointer coordinate mapping
│   ├── eventBus.ts                 # Typed pub/sub bridging sim state events to audio, particles, and GSAP juice
│   └── gameLoop.ts                 # Fixed-timestep sim accumulator + variable-rate render tick
├── data/
│   ├── beans.ts                    # Roaster origins, roast profiles, density, degas/dial-in targets, COGS
│   ├── recipes.ts                  # Espresso, Long Black, Flat White, Latte, Cappuccino, Pour-Over, Iced specs
│   ├── upgrades.ts                 # Burrs, precision baskets, gooseneck kettle, boiler/PID, grinder motor
│   └── customers.ts                # Customer archetypes, order weights, patience & tip sensitivity
├── sim/
│   ├── scaleSim.ts                 # Digital scale weight smoothing, tare offset, timer logic
│   ├── grinderSim.ts               # Hopper dose, grind setting -> particle size & flow resistance
│   ├── puckSim.ts                  # Clump grid, WDT circular levelling, tamp pressure & tilt -> channelling risk
│   ├── espressoSim.ts              # Boiler pressure, pre-infusion, Darcy flow rate, yield, tiger-stripe -> blonding
│   ├── pourOverSim.ts              # Filter rinse, bloom degassing, concentric pour coverage, slurry level & drawdown
│   ├── steamSim.ts                 # Wand purge state, depth/angle vortex quality, microfoam texture & temp curve
│   ├── drinkEvaluator.ts           # Scores finished cup vs. Order (extraction, temp, foam, ratio) -> tip & feedback
│   ├── cafeSim.ts                  # Top-level state machine (pre-open, service, closing), boiler warm-up, stock
│   └── economySim.ts               # Daily ledger: gross sales, bean/milk COGS, puck/milk waste, tips, upgrades
├── audio/
│   ├── audioEngine.ts              # Web Audio API context unlock, master/SFX gain buses, pitch-jitter helper
│   └── foleySynth.ts               # Procedural nodes: burr hum, ceramic clinks, portafilter lock, steam hiss, drip, till
├── render/
│   ├── textures.ts                 # Procedural paper grain, wood, brushed steel, & soft contact-shadow textures
│   ├── particles.ts                # PixiJS v8 ParticleContainer pools (falling grounds, rising steam, crema bubbles)
│   ├── juice.ts                    # GSAP PixiPlugin helpers: squash-and-stretch, elastic snap, stage micro-shake
│   └── gestures.ts                 # Unified federated pointer handlers (drag, circular scrub, hold-pressure, tilt/pour)
├── stations/                       # Diegetic interactive workbench modules (PixiJS Containers)
│   ├── ScaleView.ts                # Bench & drip-tray scales with live segmented LED readout & Tare button
│   ├── GrinderView.ts              # Bean hopper, stepped/stepless grind dial, dosing chute & knock-box
│   ├── PrepMatView.ts              # Portafilter cradle, WDT needle tool, tamper with live tilt feedback
│   ├── EspressoMachineView.ts      # Group head twist-lock, analogue brass pressure gauge, brew paddle, stream shader/gfx
│   ├── SteamWandView.ts            # Articulated wand, purge valve, stainless pitcher with milk vortex & thermometer feel
│   ├── PourOverView.ts             # Dripper, paper filter, gooseneck kettle with tilt-pour arc & slurry bed
│   ├── DocketRailView.ts           # Overhead ticket rail with pinned/draggable paper dockets
│   ├── PosRegisterView.ts          # Countertop till, modifier keys, receipt printer, cash/card drawer
│   └── ChalkboardView.ts           # Wall menu, shop status, open/closed door sign & upgrade catalogue
├── scenes/
│   ├── SceneManager.ts             # Canvas-only scene transitions (title, workbench, register/pass, end-of-day)
│   ├── CafeScene.ts                # Main playable counter with camera pan between register, espresso bar & brew bar
│   ├── EndOfDayScene.ts            # Physical printed thermal/paper receipt breakdown & gear upgrade workbench
│   └── SettingsOverlay.ts          # Diegetic canvas-rendered settings ledger (volume, accessibility, save reset)
└── persistence/
    └── saveStore.ts                # Versioned localStorage schema, migration runner, and auto-save hook
