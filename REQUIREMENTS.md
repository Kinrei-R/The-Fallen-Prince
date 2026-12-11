# System & Runtime Requirements

## 1. Software & Build Toolchain

| Component | Version / Requirement | Notes |
| --- | --- | --- |
| **Node.js** | `>= 20.x` LTS (tested on `v22.x`) | Required for Vite 8 and TypeScript tooling |
| **Package Manager** | `npm >= 10` or `bun >= 1.x` | `bun.lock` and `package.json` included |
| **Build Tool** | `vite ^8.3.0` | Serves dev app on port `3000` (`--host=0.0.0.0`) |
| **Type Checker** | `typescript ^7.0.2` | Checked via `npm run lint` (`tsc --noEmit`) |

---

## 2. Production Dependencies (`package.json`)

| Package | Version | Purpose |
| --- | --- | --- |
| `react` / `react-dom` | `^19.0.1` | HUD, menus, fast-travel map, and cutscene overlays |
| `three` | `^0.187.0` | 3D WebGL renderer, PBR materials, custom GLSL shaders, `EffectComposer`, `UnrealBloomPass` |
| `@types/three` | `^0.187.0` | TypeScript declarations for Three.js |
| `cannon-es` | `^0.20.0` | Rigid-body physics world, heightfield terrain collider, and `PointToPointConstraint` chains |
| `lucide-react` | `^0.546.0` | HUD and modal icons |
| `motion` | `^12.23.24` | UI animation utilities |
| `@tailwindcss/vite` | `^4.3.3` | Utility styling pipeline |
| `@vitejs/plugin-react` | `^6.1.1` | React JSX transform |
| `express` | `^4.21.2` | Optional server runtime dependency |
| `dotenv` | `^17.2.3` | Environment variable support |

### Dev Dependencies
- `@types/node` (`^22.14.0`), `@types/react` (`^19.3.0`), `@types/react-dom` (`^19.3.0`), `@types/express` (`^4.17.21`)
- `tailwindcss` (`^4.3.3`), `autoprefixer` (`^10.4.21`), `esbuild` (`^0.25.0`), `tsx` (`^4.21.0`)

---

## 3. Client / Browser Requirements

- **Browser**: Modern desktop Chromium, Chrome, Edge, Firefox, or Safari with **WebGL2** enabled.
- **Hardware Acceleration (Recommended)**:
  - Dedicated or integrated GPU supporting WebGL2, `OES_texture_float`, and `EXT_texture_filter_anisotropic`.
  - When hardware acceleration is available, the engine enables `EffectComposer` + `UnrealBloomPass` + `PCFShadowMap` shadows + up to `2×` device pixel ratio.
  - On software WebGL fallback (`SwiftShader` / `llvmpipe`), the engine automatically switches to `1×` pixel ratio and skips heavy post-processing passes to preserve responsiveness.
- **Browser APIs Used**:
  - **WebGL2**: 3D scene rendering and procedural shader pipelines.
  - **HTML5 2D Canvas**: Runtime generation of procedural `512×512` PBR maps and `1024×1024` facial skin maps.
  - **Pointer Lock API** *(optional)*: Seamless mouse camera look when clicking inside the arena (arrow keys and right-drag also work if Pointer Lock is blocked in an embedded iframe).
  - **Web Audio API**: Procedural combat, time-power, and cutscene sound synthesis (automatically unlocked on first click/keypress).
  - **`localStorage`**: Saves discovered Time Shrines and unlocked Relic Weapons (`asura_openworld_save_v1`).

---

## 4. Environment Variables
No API keys or secrets are required to run the game client locally. All graphics, shaders, audio, physics, and story data execute 100% client-side.
