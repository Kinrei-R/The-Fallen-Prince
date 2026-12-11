# Sands of the Shattered Crown *(Shadow of the Keep)*

A seamless **3D third-person open-world action-adventure** set across the **600 × 600 Isle of Asura**, built with **React 19**, **TypeScript**, **Three.js**, and **`cannon-es`** rigid-body physics.

Explore ten interconnected regions without loading screens—from the rain-lashed black galleon wreckage on the South Coast to the 95-meter Astral Spire in the north—solving physics puzzles, wielding four time-bending powers, shifting between three combat forms, and confronting the guardians of the Chronos Forge.

---

## Core Features

### 1. Full 3D Third-Person Controller & Spring-Arm Camera
- **Camera-Relative 3D Movement**: Smooth acceleration, deceleration, coyote time, jump buffering, dodge rolls, Shadow Dashes, and automatic cliff/wall-running.
- **Spring-Arm Orbit Camera**: Pointer Lock mouse look (with click-drag and arrow-key orbit fallback) backed by raycast terrain and landmark collision so the camera never clips into walls or slopes.
- **Circular Compass Minimap & Quest Beacon**: Real-time rotating radar tracking Time Shrines, Weapon Altars, puzzle plates, nearby enemies/bosses, and the golden sky-beam quest waypoint.

### 2. Real-Time `cannon-es` Physics & Time Manipulation
- **Interactive Puzzles**: Push heavy monolith blocks onto pressure plates to unseal fortress gates, detonate explosive barrels, shatter fractured stone columns and the Foundry's wooden bridge, and grab/swing across multi-link `PointToPointConstraint` chains.
- **Chronos Stasis (`E`)**: Freezes rigid-body velocities and angular momentum in mid-air inside a 5-second golden dome—letting you cross frozen swinging chains or halt threats—then releases stored momentum when stasis expires.
- **Recall (`Hold R`)**: Rewinds both the Prince's position/health/velocity and nearby dynamic physics bodies back along a recorded 45 Hz timeline buffer.

### 3. AA Procedural 3D Rendering & Sculpted Rigs
- **Sculpted Organic Characters (`PrinceRig.ts` & `meshFactory.ts`)**: Anatomically tapered `LatheGeometry` limbs, sculpted facial anatomy, `1024×1024` procedural skin albedo/bump mapping, animated crimson sash & wind-reactive hair, volumetric golden-sand blade trails, and distinct form transformations (`Exile`, `Sand Wraith` pulsing magma veins, and `Iron Ascetic` war-helm/plate).
- **Procedural PBR Surface Materials (`pbrMaterials.ts`)**: Seamless `512×512` procedural albedo, bump, and roughness maps for weathered sandstone, wet cobblestone, dark bronze, volcanic basalt, carved reliefs, molten lava, and dark timber.
- **Atmosphere & Post-Processing (`WorldScenery.ts` & `ThreeEngine.ts`)**: Custom GLSL stormy crimson-amber twilight sky dome with drifting moonlit clouds, wave-displaced ocean with shoreline surf foam, `THREE.InstancedMesh` coastal cliffs/ruins/arches/cypresses, `ACESFilmicToneMapping`, `PCFShadowMap`, `FogExp2`, pooled flickering torchlight, and selective `UnrealBloomPass`.

### 4. Ten-Chapter Narrative & Fast Travel
- **In-Engine Cutscenes**: Live 3D close-up camera choreography paired with custom SVG character portraits, typewriter dialogue, and synthesized Web Audio cues (`Space` to advance, `Esc` to skip).
- **Time Shrine Fast Travel (`M`)**: Discover shrines across the island to heal, save progress to `localStorage`, unlock chapter lore, and fast-travel across regions.

---

## Project Structure

```text
├── index.html                  # App entry & typography (Cinzel, Plus Jakarta Sans, JetBrains Mono)
├── metadata.json               # App metadata & capabilities
├── package.json                # Dependencies and npm scripts
├── tsconfig.json               # TypeScript configuration
├── vite.config.ts              # Vite + Tailwind v4 configuration
└── src/
    ├── App.tsx                 # HUD, Compass Minimap, Cutscene UI, Fast-Travel Map & Menus
    ├── main.tsx                # React root mount
    ├── index.css               # Tailwind CSS global entry
    └── game/
        ├── ThreeEngine.ts      # Main Three.js + cannon-es loop, camera, combat, physics & AI
        ├── PrinceRig.ts        # Sculpted Prince rig, 1024×1024 face textures, forms & weapons
        ├── meshFactory.ts      # Sculpted enemy/boss rigs, terrain/ocean, landmarks & puzzle props
        ├── WorldScenery.ts     # GLSL twilight sky dome, sea cliffs & InstancedMesh ruins/nature
        ├── pbrMaterials.ts     # Procedural 512×512 PBR albedo, bump & roughness texture generator
        ├── openWorldData.ts    # 600×600 heightmap terrain, 10 regions, shrines, altars & puzzles
        ├── storyData.ts        # 10-chapter dialogue, shrine lore & boss encounter cutscenes
        ├── audio.ts            # Procedural Web Audio API sound effects & cues
        └── types.ts            # Shared TypeScript interfaces & Form/Weapon/Power metadata
```

---

## Quickstart

### 1. Install Dependencies
```bash
npm install
```

### 2. Start Development Server
```bash
npm run dev
```
The app runs at **`http://localhost:3000`**.

### 3. Typecheck & Production Build
```bash
npm run lint
npm run build
```

---

## License & Assets
All 3D geometry, procedural PBR textures, GLSL shaders, SVG portraits, and Web Audio sound effects are generated at runtime with zero external asset file dependencies.
