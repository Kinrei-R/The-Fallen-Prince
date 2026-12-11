import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  OPEN_WORLD_ENEMIES,
  PHYSICS_PUZZLES,
  REGIONS,
  TIME_SHRINES,
  WEAPON_ALTARS,
} from './openWorldData';
import { createSeamlessPbrMaps } from './pbrMaterials';

export interface WorldSceneryHandle {
  group: THREE.Group;
  skyDome: THREE.Mesh;
  update: (dt: number, elapsed: number, playerX: number, playerZ: number) => void;
}

// Deterministic pseudo-random generator for reproducible world placement
function mulberry32(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

// Roadway centerlines matching openWorldData.ts so props flank roads instead of blocking paths
const ROAD_CENTERLINES: Array<[number, number, number, number, number]> = [
  [0, 205, 0, 144, 9.5],
  [-10, 132, -58, 105, 8.0],
  [0, 126, 0, 54, 9.0],
  [-70, 96, -158, 48, 8.5],
  [-168, 30, -172, -62, 8.5],
  [-154, -76, -18, -96, 8.5],
  [16, 128, 112, 22, 8.5],
  [140, 22, 164, 22, 9.5],
  [158, 8, 18, -92, 9.0],
  [0, 36, 0, -10, 8.5],
  [0, -46, 0, -86, 8.5],
  [0, -108, 0, -166, 10.0],
];

function distToSegment(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number
): number {
  const abx = bx - ax;
  const abz = bz - az;
  const lenSq = abx * abx + abz * abz;
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / lenSq));
  return Math.hypot(px - (ax + abx * t), pz - (az + abz * t));
}

function isClearForProp(x: number, z: number, pad = 6.5, allowNearRoad = false): boolean {
  // Keep clear of player start & wrecked galleon
  if (Math.hypot(x - 0, z - 222) < 11) return false;
  if (Math.hypot(x + 18, z - 214) < 16) return false;
  if (Math.hypot(x - 11, z - 224) < 9) return false;

  // Keep clear of Eastern Caldera lava trench & Abyssal Rift chasm
  if (x > 105 && x < 147 && z > -25 && z < 69) return false;
  if (Math.abs(x) < 47 && z > -50 && z < -6) return false;

  // Keep clear of Time Shrines & Weapon Altars
  for (const sh of TIME_SHRINES) {
    if (Math.hypot(x - sh.x, z - sh.z) < 7.5 + pad * 0.2) return false;
  }
  for (const alt of WEAPON_ALTARS) {
    if (Math.hypot(x - alt.x, z - alt.z) < 7.5 + pad * 0.2) return false;
  }

  // Keep clear of Physics Puzzles & Gates
  for (const p of PHYSICS_PUZZLES) {
    if (Math.hypot(x - p.x, z - p.z) < 7.0) return false;
    if (p.plateX !== undefined && p.plateZ !== undefined) {
      if (Math.hypot(x - p.plateX, z - p.plateZ) < 6.5) return false;
    }
    if (p.gateX !== undefined && p.gateZ !== undefined) {
      if (Math.hypot(x - p.gateX, z - p.gateZ) < 8.0) return false;
    }
  }

  // Keep clear of Enemy & Boss arena centers
  for (const e of OPEN_WORLD_ENEMIES) {
    const rad = e.isBoss ? 14 : 5.5;
    if (Math.hypot(x - e.x, z - e.z) < rad) return false;
  }

  // Keep Astral Spire arena clear of random clutter
  if (Math.hypot(x - REGIONS.spire.centerX, z - REGIONS.spire.centerZ) < 28) {
    return false;
  }

  // Keep clear of road centers unless placing flanking arches
  if (!allowNearRoad) {
    for (const [ax, az, bx, bz, halfW] of ROAD_CENTERLINES) {
      if (distToSegment(x, z, ax, az, bx, bz) < halfW + pad * 0.35) {
        return false;
      }
    }
  }

  return true;
}

function createSkyDome(): { mesh: THREE.Mesh; uniforms: { uTime: { value: number } } } {
  const uniforms = {
    uTime: { value: 0 },
  };

  const skyMat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float amp = 0.5;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 5; i++) {
          v += amp * noise2(p);
          p = rot * p * 2.04;
          amp *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, -0.25, 1.0);

        // Stormy crimson-amber twilight sky gradient
        vec3 zenithCol = vec3(0.045, 0.032, 0.095);   // Deep midnight indigo
        vec3 midSkyCol = vec3(0.22, 0.075, 0.125);    // Stormy crimson twilight
        vec3 horizonCol = vec3(0.68, 0.27, 0.11);     // Glowing molten amber horizon
        vec3 underSeaCol = vec3(0.06, 0.035, 0.055);

        vec3 col = mix(horizonCol, midSkyCol, smoothstep(0.0, 0.24, max(0.0, h)));
        col = mix(col, zenithCol, smoothstep(0.18, 0.72, max(0.0, h)));
        if (h < 0.0) {
          col = mix(horizonCol * 0.72, underSeaCol, smoothstep(0.0, -0.18, h));
        }

        // Moonlit glow & celestial disc behind northern Astral Spire
        vec3 moonDir = normalize(vec3(-0.26, 0.30, -0.92));
        float moonCos = max(0.0, dot(dir, moonDir));
        float moonDisc = smoothstep(0.9982, 0.9990, moonCos);
        float moonHalo = pow(moonCos, 16.0) * 0.42 + pow(moonCos, 160.0) * 0.55;
        col += vec3(0.95, 0.82, 0.62) * moonHalo;

        // Subtle surface mottling on moon disc
        float craterNoise = noise2(dir.xy * 65.0);
        vec3 moonColor = mix(vec3(0.88, 0.84, 0.76), vec3(1.0, 0.96, 0.86), craterNoise);
        col = mix(col, moonColor * 1.15, moonDisc);

        // High-altitude stars peeking between storm cloud rifts
        if (h > 0.15) {
          vec2 starUv = dir.xz / (dir.y + 0.35) * 42.0;
          float s = hash21(floor(starUv));
          if (s > 0.992) {
            float twinkle = 0.55 + 0.45 * sin(uTime * 2.2 + s * 100.0);
            col += vec3(0.95, 0.9, 0.8) * twinkle * smoothstep(0.15, 0.55, h) * 0.65;
          }
        }

        // Drifting moonlit storm clouds
        if (h > -0.05) {
          vec2 cloudUv = dir.xz / (abs(dir.y) + 0.16) * 0.85;
          cloudUv += vec2(uTime * 0.014, uTime * 0.008);
          float c1 = fbm(cloudUv * 1.4);
          float c2 = fbm(cloudUv * 2.9 - vec2(uTime * 0.018, 0.0));
          float cloudDensity = smoothstep(0.42, 0.78, c1 * 0.72 + c2 * 0.36);
          float cloudFade = smoothstep(-0.04, 0.12, h);

          // Clouds dark charcoal-violet in body, amber-crimson rim near horizon, silver near moon
          vec3 cloudShadow = vec3(0.075, 0.045, 0.085);
          vec3 cloudLit = mix(vec3(0.66, 0.24, 0.14), vec3(0.95, 0.82, 0.66), pow(moonCos, 6.0));
          float rimMask = smoothstep(0.35, 0.7, c2) * (0.45 + 0.55 * (1.0 - smoothstep(0.0, 0.45, h)));
          vec3 cloudCol = mix(cloudShadow, cloudLit, rimMask * 0.78);
          col = mix(col, cloudCol, cloudDensity * cloudFade * 0.82);
        }

        // Golden-amber atmospheric horizon band
        float horizonBand = exp(-abs(h - 0.015) * 14.0);
        col += vec3(0.75, 0.34, 0.11) * horizonBand * 0.45;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const geo = new THREE.SphereGeometry(1180, 48, 32);
  const mesh = new THREE.Mesh(geo, skyMat);
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

function createSeaCliffGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(14.5, 0),
    new THREE.Vector2(13.2, 8),
    new THREE.Vector2(10.6, 18),
    new THREE.Vector2(7.8, 28),
    new THREE.Vector2(4.5, 36),
    new THREE.Vector2(1.4, 41),
    new THREE.Vector2(0, 42.5),
  ];
  const geo = new THREE.LatheGeometry(pts, 11);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ang = Math.atan2(z, x);
    const jag =
      1 +
      0.22 * Math.sin(ang * 3 + y * 0.18) +
      0.14 * Math.cos(ang * 5 - y * 0.14);
    pos.setXYZ(i, x * jag, y + Math.sin(ang * 4) * 0.8, z * jag);
  }
  geo.computeVertexNormals();
  return geo;
}

function createFlutedColumnGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(1.05, 0),
    new THREE.Vector2(1.05, 0.55),
    new THREE.Vector2(0.78, 0.9),
    new THREE.Vector2(0.68, 1.3),
    new THREE.Vector2(0.62, 7.6),
    new THREE.Vector2(0.72, 8.1),
    new THREE.Vector2(1.08, 8.7),
    new THREE.Vector2(1.12, 9.2),
    new THREE.Vector2(0, 9.25),
  ];
  const geo = new THREE.LatheGeometry(pts, 16);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (y > 1.3 && y < 7.6) {
      const ang = Math.atan2(z, x);
      const flute = 1 - Math.abs(Math.sin(ang * 8)) * 0.065;
      pos.setX(i, x * flute);
      pos.setZ(i, z * flute);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

function createBrokenStumpGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(1.02, 0),
    new THREE.Vector2(0.98, 0.5),
    new THREE.Vector2(0.72, 0.9),
    new THREE.Vector2(0.66, 3.2),
    new THREE.Vector2(0, 3.35),
  ];
  const geo = new THREE.LatheGeometry(pts, 12);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (y > 2.6) {
      const ang = Math.atan2(z, x);
      pos.setY(i, y + Math.sin(ang * 3 + 0.5) * 0.45);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

function createPointedArchGeometry(): THREE.BufferGeometry {
  const outerW = 4.2;
  const innerW = 2.85;
  const h = 7.4;
  const s = new THREE.Shape();
  s.moveTo(-outerW, 0);
  s.lineTo(-outerW, h * 0.72);
  s.quadraticCurveTo(-outerW * 0.65, h * 1.04, 0, h * 1.12);
  s.quadraticCurveTo(outerW * 0.65, h * 1.04, outerW, h * 0.72);
  s.lineTo(outerW, 0);
  s.lineTo(innerW, 0);
  s.lineTo(innerW, h * 0.62);
  s.quadraticCurveTo(innerW * 0.55, h * 0.88, 0, h * 0.92);
  s.quadraticCurveTo(-innerW * 0.55, h * 0.88, -innerW, h * 0.62);
  s.lineTo(-innerW, 0);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 1.5,
    bevelEnabled: true,
    bevelThickness: 0.1,
    bevelSize: 0.09,
    bevelSegments: 2,
  });
  geo.translate(0, -0.25, -0.75);
  return geo;
}

function createParapetWallGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-4.0, -0.4);
  s.lineTo(4.0, -0.4);
  s.lineTo(4.0, 2.5);
  s.lineTo(2.8, 2.5);
  s.lineTo(2.8, 1.75);
  s.lineTo(1.1, 1.75);
  s.lineTo(1.1, 2.65);
  s.lineTo(-1.1, 2.65);
  s.lineTo(-1.1, 1.75);
  s.lineTo(-2.8, 1.75);
  s.lineTo(-2.8, 2.5);
  s.lineTo(-4.0, 2.5);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 1.15,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.08,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -0.575);
  return geo;
}

function createBoulderGeometry(): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1.5, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n = 1 + 0.22 * Math.sin(x * 2.1 + z * 1.7) + 0.15 * Math.cos(y * 2.5);
    pos.setXYZ(i, x * n * 1.15, y * n * 0.78, z * n * 1.05);
  }
  geo.computeVertexNormals();
  return geo;
}

function createDeadCypressGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Main gnarled trunk
  const trunkPts = [
    new THREE.Vector2(0, -0.2),
    new THREE.Vector2(0.68, -0.1),
    new THREE.Vector2(0.42, 1.4),
    new THREE.Vector2(0.28, 3.8),
    new THREE.Vector2(0.16, 6.2),
    new THREE.Vector2(0.05, 7.6),
    new THREE.Vector2(0, 7.9),
  ];
  const trunk = new THREE.LatheGeometry(trunkPts, 8);
  const tPos = trunk.attributes.position;
  for (let i = 0; i < tPos.count; i++) {
    const y = tPos.getY(i);
    tPos.setX(i, tPos.getX(i) + Math.sin(y * 0.65) * 0.28);
    tPos.setZ(i, tPos.getZ(i) + Math.cos(y * 0.45) * 0.18);
  }
  trunk.computeVertexNormals();
  parts.push(trunk);

  // Sculpted twisted limbs
  const branchConfigs: Array<[number, number, number, number, number]> = [
    [2.7, 0.55, 0.3, 2.6, 0.2],
    [3.8, -0.62, 1.9, 2.3, -0.35],
    [4.6, 0.48, -1.8, 2.1, 0.45],
    [5.4, -0.45, 0.8, 1.7, 0.2],
  ];
  for (const [by, tiltZ, rotY, len, leanX] of branchConfigs) {
    const b = new THREE.CylinderGeometry(0.04, 0.16, len, 6);
    b.translate(0, len * 0.5, 0);
    b.rotateZ(tiltZ);
    b.rotateY(rotY);
    b.translate(leanX, by, 0);
    parts.push(b);
  }

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  return merged;
}

export function createWorldScenery(
  heightFn: (x: number, z: number) => number,
  maxAniso = 4
): WorldSceneryHandle {
  const group = new THREE.Group();
  const rng = mulberry32(4201337);

  // 1. Stormy Crimson-Amber Twilight Sky Dome
  const { mesh: skyDome, uniforms: skyUniforms } = createSkyDome();
  group.add(skyDome);

  // Shared PBR material maps
  const sandstone = createSeamlessPbrMaps('sandstone', maxAniso, 1, 2);
  const relief = createSeamlessPbrMaps('relief', maxAniso, 1, 2);
  const basalt = createSeamlessPbrMaps('basalt', maxAniso, 2, 3);
  const wood = createSeamlessPbrMaps('wood', maxAniso, 1, 2);

  const cliffMat = new THREE.MeshStandardMaterial({
    map: basalt.map,
    bumpMap: basalt.bumpMap,
    roughnessMap: basalt.roughnessMap,
    bumpScale: 0.09,
    color: 0x6c5e5a,
    roughness: 0.88,
    metalness: 0.14,
  });

  const sandstoneMat = new THREE.MeshStandardMaterial({
    map: sandstone.map,
    bumpMap: sandstone.bumpMap,
    roughnessMap: sandstone.roughnessMap,
    bumpScale: 0.06,
    color: 0xbba48b,
    roughness: 0.78,
    metalness: 0.12,
  });

  const reliefMat = new THREE.MeshStandardMaterial({
    map: relief.map,
    bumpMap: relief.bumpMap,
    roughnessMap: relief.roughnessMap,
    bumpScale: 0.07,
    color: 0xa2939c,
    roughness: 0.7,
    metalness: 0.18,
  });

  const cypressMat = new THREE.MeshStandardMaterial({
    map: wood.map,
    bumpMap: wood.bumpMap,
    roughnessMap: wood.roughnessMap,
    bumpScale: 0.06,
    color: 0x3b2c25,
    roughness: 0.9,
    metalness: 0.06,
  });

  const dummy = new THREE.Object3D();
  const colorTmp = new THREE.Color();

  // 2. Towering Coastal Sea Cliffs & Distant Horizon Sea Stacks
  const cliffGeo = createSeaCliffGeometry();
  const cliffPlacements: Array<{
    x: number;
    y: number;
    z: number;
    sx: number;
    sy: number;
    sz: number;
    ry: number;
    shade: number;
  }> = [];

  for (let i = 0; i < 42; i++) {
    const a = (i / 42) * Math.PI * 2 + (rng() - 0.5) * 0.08;
    const rad = 266 + rng() * 28;
    const x = Math.cos(a) * rad;
    const z = Math.sin(a) * rad;
    // Leave southern harbor open for Galleon ocean vista
    if (z > 195 && Math.abs(x) < 44) continue;
    cliffPlacements.push({
      x,
      y: -5.5,
      z,
      sx: 0.95 + rng() * 0.65,
      sy: 0.65 + rng() * 0.72,
      sz: 0.95 + rng() * 0.65,
      ry: rng() * Math.PI * 2,
      shade: 0.8 + rng() * 0.3,
    });
  }
  // Distant outer sea stacks silhouetted against the crimson horizon
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.14;
    const rad = 365 + rng() * 145;
    const x = Math.cos(a) * rad;
    const z = Math.sin(a) * rad;
    cliffPlacements.push({
      x,
      y: -6.0,
      z,
      sx: 1.5 + rng() * 1.1,
      sy: 1.1 + rng() * 1.15,
      sz: 1.5 + rng() * 1.1,
      ry: rng() * Math.PI * 2,
      shade: 0.62 + rng() * 0.25,
    });
  }

  const cliffMesh = new THREE.InstancedMesh(cliffGeo, cliffMat, cliffPlacements.length);
  cliffMesh.castShadow = true;
  cliffMesh.receiveShadow = true;
  cliffPlacements.forEach((p, idx) => {
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(0, p.ry, (rng() - 0.5) * 0.12);
    dummy.scale.set(p.sx, p.sy, p.sz);
    dummy.updateMatrix();
    cliffMesh.setMatrixAt(idx, dummy.matrix);
    colorTmp.setRGB(p.shade, p.shade * 0.96, p.shade * 0.94);
    cliffMesh.setColorAt(idx, colorTmp);
  });
  cliffMesh.instanceMatrix.needsUpdate = true;
  if (cliffMesh.instanceColor) cliffMesh.instanceColor.needsUpdate = true;
  cliffMesh.computeBoundingSphere();
  group.add(cliffMesh);

  // 3. Fluted Persian Columns & Broken Ruined Stumps lining roads & plateaus
  const colPositions: Array<{ x: number; z: number; s: number; ry: number; tilt: number }> = [];
  const stumpPositions: Array<{ x: number; z: number; s: number; ry: number; tilt: number }> = [];

  for (const [ax, az, bx, bz, halfW] of ROAD_CENTERLINES) {
    const len = Math.hypot(bx - ax, bz - az);
    const steps = Math.max(2, Math.floor(len / 18));
    const dx = (bx - ax) / len;
    const dz = (bz - az) / len;
    const nx = -dz;
    const nz = dx;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const cx = ax + (bx - ax) * t;
      const cz = az + (bz - az) * t;
      for (const side of [-1, 1]) {
        const px = cx + nx * side * (halfW + 3.8 + rng() * 2.5);
        const pz = cz + nz * side * (halfW + 3.8 + rng() * 2.5);
        if (!isClearForProp(px, pz, 4.0)) continue;
        if (rng() < 0.62) {
          colPositions.push({
            x: px,
            z: pz,
            s: 0.85 + rng() * 0.3,
            ry: rng() * Math.PI * 2,
            tilt: (rng() - 0.5) * 0.06,
          });
        } else {
          stumpPositions.push({
            x: px,
            z: pz,
            s: 0.85 + rng() * 0.35,
            ry: rng() * Math.PI * 2,
            tilt: (rng() - 0.5) * 0.14,
          });
        }
      }
    }
  }

  // Additional plateau perimeter colonnade pillars
  for (const reg of Object.values(REGIONS)) {
    const ringCount = reg.id === 'spire' ? 10 : 7;
    for (let i = 0; i < ringCount; i++) {
      const a = (i / ringCount) * Math.PI * 2 + rng() * 0.25;
      const rad = reg.radius + 5 + rng() * 8;
      const px = reg.centerX + Math.cos(a) * rad;
      const pz = reg.centerZ + Math.sin(a) * rad;
      if (!isClearForProp(px, pz, 5.0)) continue;
      if (rng() < 0.58) {
        colPositions.push({
          x: px,
          z: pz,
          s: 0.88 + rng() * 0.34,
          ry: rng() * Math.PI * 2,
          tilt: (rng() - 0.5) * 0.07,
        });
      } else {
        stumpPositions.push({
          x: px,
          z: pz,
          s: 0.85 + rng() * 0.35,
          ry: rng() * Math.PI * 2,
          tilt: (rng() - 0.5) * 0.18,
        });
      }
    }
  }

  if (colPositions.length > 0) {
    const colGeo = createFlutedColumnGeometry();
    const colInst = new THREE.InstancedMesh(colGeo, reliefMat, colPositions.length);
    colInst.castShadow = true;
    colInst.receiveShadow = true;
    colPositions.forEach((p, idx) => {
      const y = heightFn(p.x, p.z) - 0.25;
      dummy.position.set(p.x, y, p.z);
      dummy.rotation.set(p.tilt, p.ry, p.tilt * 0.7);
      dummy.scale.set(p.s, p.s * (0.9 + rng() * 0.25), p.s);
      dummy.updateMatrix();
      colInst.setMatrixAt(idx, dummy.matrix);
      const v = 0.86 + rng() * 0.22;
      colorTmp.setRGB(v, v * 0.96, v * 0.92);
      colInst.setColorAt(idx, colorTmp);
    });
    colInst.instanceMatrix.needsUpdate = true;
    if (colInst.instanceColor) colInst.instanceColor.needsUpdate = true;
    colInst.computeBoundingSphere();
    group.add(colInst);
  }

  if (stumpPositions.length > 0) {
    const stumpGeo = createBrokenStumpGeometry();
    const stumpInst = new THREE.InstancedMesh(stumpGeo, sandstoneMat, stumpPositions.length);
    stumpInst.castShadow = true;
    stumpInst.receiveShadow = true;
    stumpPositions.forEach((p, idx) => {
      const y = heightFn(p.x, p.z) - 0.2;
      dummy.position.set(p.x, y, p.z);
      dummy.rotation.set(p.tilt, p.ry, -p.tilt * 0.8);
      dummy.scale.set(p.s, p.s * (0.85 + rng() * 0.35), p.s);
      dummy.updateMatrix();
      stumpInst.setMatrixAt(idx, dummy.matrix);
      const v = 0.84 + rng() * 0.24;
      colorTmp.setRGB(v, v * 0.95, v * 0.9);
      stumpInst.setColorAt(idx, colorTmp);
    });
    stumpInst.instanceMatrix.needsUpdate = true;
    if (stumpInst.instanceColor) stumpInst.instanceColor.needsUpdate = true;
    stumpInst.computeBoundingSphere();
    group.add(stumpInst);
  }

  // 4. Pointed Persian Archways straddling major road approaches & overlooks
  const archConfigs: Array<[number, number, number, number]> = [
    [0, 174, 0, 1.15],
    [0, 88, 0, 1.12],
    [0, 66, 0, 1.05],
    [-34, 118, 0.52, 1.0],
    [-112, 72, 0.95, 1.08],
    [-170, -14, 0.04, 1.1],
    [-88, -86, 1.42, 1.08],
    [64, 80, -0.78, 1.05],
    [90, -42, 0.72, 1.05],
    [0, -64, 0, 1.15],
    [0, -134, 0, 1.25],
    [0, -152, 0, 1.3],
    // Side ruin overlooks
    [-32, 194, 0.4, 0.95],
    [32, 194, -0.4, 0.95],
    [-36, 146, 0.8, 0.92],
    [36, 146, -0.8, 0.92],
    [-136, 22, 0.6, 1.0],
    [-142, -52, 0.9, 0.98],
    [146, 46, -0.6, 1.02],
    [146, -6, 0.6, 1.02],
  ];
  const archGeo = createPointedArchGeometry();
  const archInst = new THREE.InstancedMesh(archGeo, reliefMat, archConfigs.length);
  archInst.castShadow = true;
  archInst.receiveShadow = true;
  archConfigs.forEach(([ax, az, rotY, sc], idx) => {
    const y = heightFn(ax, az) - 0.15;
    dummy.position.set(ax, y, az);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    archInst.setMatrixAt(idx, dummy.matrix);
    const v = 0.88 + rng() * 0.18;
    colorTmp.setRGB(v, v * 0.96, v * 0.92);
    archInst.setColorAt(idx, colorTmp);
  });
  archInst.instanceMatrix.needsUpdate = true;
  if (archInst.instanceColor) archInst.instanceColor.needsUpdate = true;
  archInst.computeBoundingSphere();
  group.add(archInst);

  // 5. Crumbling Perimeter Parapet Walls
  const wallPositions: Array<{ x: number; z: number; ry: number; s: number }> = [];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const rad = i % 2 === 0 ? 195 + rng() * 25 : 108 + rng() * 30;
    const wx = Math.cos(a) * rad;
    const wz = Math.sin(a) * rad;
    if (!isClearForProp(wx, wz, 7.5)) continue;
    wallPositions.push({
      x: wx,
      z: wz,
      ry: -a + Math.PI / 2 + (rng() - 0.5) * 0.35,
      s: 0.88 + rng() * 0.32,
    });
  }
  if (wallPositions.length > 0) {
    const wallGeo = createParapetWallGeometry();
    const wallInst = new THREE.InstancedMesh(wallGeo, sandstoneMat, wallPositions.length);
    wallInst.castShadow = true;
    wallInst.receiveShadow = true;
    wallPositions.forEach((p, idx) => {
      const y = heightFn(p.x, p.z) - 0.25;
      dummy.position.set(p.x, y, p.z);
      dummy.rotation.set((rng() - 0.5) * 0.08, p.ry, (rng() - 0.5) * 0.08);
      dummy.scale.set(p.s, p.s * (0.85 + rng() * 0.35), p.s);
      dummy.updateMatrix();
      wallInst.setMatrixAt(idx, dummy.matrix);
      const v = 0.82 + rng() * 0.24;
      colorTmp.setRGB(v, v * 0.95, v * 0.9);
      wallInst.setColorAt(idx, colorTmp);
    });
    wallInst.instanceMatrix.needsUpdate = true;
    if (wallInst.instanceColor) wallInst.instanceColor.needsUpdate = true;
    wallInst.computeBoundingSphere();
    group.add(wallInst);
  }

  // 6. Jagged Boulders & Mossy Rubble Piles
  const boulderPositions: Array<{ x: number; z: number; sx: number; sy: number; sz: number }> = [];
  let attempts = 0;
  while (boulderPositions.length < 185 && attempts < 900) {
    attempts++;
    const a = rng() * Math.PI * 2;
    const r = 24 + Math.sqrt(rng()) * 225;
    const bx = Math.cos(a) * r;
    const bz = Math.sin(a) * r;
    if (!isClearForProp(bx, bz, 5.5)) continue;
    const s = 0.65 + rng() * 1.45;
    boulderPositions.push({
      x: bx,
      z: bz,
      sx: s * (0.85 + rng() * 0.4),
      sy: s * (0.65 + rng() * 0.45),
      sz: s * (0.85 + rng() * 0.4),
    });
  }

  if (boulderPositions.length > 0) {
    const boulderGeo = createBoulderGeometry();
    const boulderInst = new THREE.InstancedMesh(boulderGeo, cliffMat, boulderPositions.length);
    boulderInst.castShadow = true;
    boulderInst.receiveShadow = true;
    boulderPositions.forEach((p, idx) => {
      const y = heightFn(p.x, p.z) - 0.3;
      dummy.position.set(p.x, y, p.z);
      dummy.rotation.set(rng() * 0.6, rng() * Math.PI * 2, rng() * 0.6);
      dummy.scale.set(p.sx, p.sy, p.sz);
      dummy.updateMatrix();
      boulderInst.setMatrixAt(idx, dummy.matrix);
      const v = 0.78 + rng() * 0.34;
      colorTmp.setRGB(v, v * 0.94, v * 0.88);
      boulderInst.setColorAt(idx, colorTmp);
    });
    boulderInst.instanceMatrix.needsUpdate = true;
    if (boulderInst.instanceColor) boulderInst.instanceColor.needsUpdate = true;
    boulderInst.computeBoundingSphere();
    group.add(boulderInst);
  }

  // 7. Twisted Dead Cypresses framing Western Cliffs, Gardens, Shore & Throne
  const treePositions: Array<{ x: number; z: number; s: number; ry: number }> = [];
  const treeZones: Array<[number, number, number, number]> = [
    [0, 200, 62, 16], // Shore border
    [0, 138, 65, 16], // Courtyard hills
    [-168, 42, 72, 18], // Western cliffs
    [-172, -74, 72, 20], // Hanging gardens
    [0, -96, 85, 18], // Throne ridge
  ];
  for (const [cx, cz, radius, count] of treeZones) {
    let placed = 0;
    let tries = 0;
    while (placed < count && tries < count * 8) {
      tries++;
      const a = rng() * Math.PI * 2;
      const r = 18 + rng() * radius;
      const tx = cx + Math.cos(a) * r;
      const tz = cz + Math.sin(a) * r;
      if (Math.hypot(tx, tz) > 235) continue;
      if (!isClearForProp(tx, tz, 6.0)) continue;
      const y = heightFn(tx, tz);
      if (y < 1.8) continue;
      treePositions.push({
        x: tx,
        z: tz,
        s: 0.85 + rng() * 0.55,
        ry: rng() * Math.PI * 2,
      });
      placed++;
    }
  }

  if (treePositions.length > 0) {
    const treeGeo = createDeadCypressGeometry();
    const treeInst = new THREE.InstancedMesh(treeGeo, cypressMat, treePositions.length);
    treeInst.castShadow = true;
    treeInst.receiveShadow = true;
    treePositions.forEach((p, idx) => {
      const y = heightFn(p.x, p.z) - 0.15;
      dummy.position.set(p.x, y, p.z);
      dummy.rotation.set((rng() - 0.5) * 0.12, p.ry, (rng() - 0.5) * 0.12);
      dummy.scale.set(p.s, p.s * (0.9 + rng() * 0.35), p.s);
      dummy.updateMatrix();
      treeInst.setMatrixAt(idx, dummy.matrix);
      const v = 0.78 + rng() * 0.3;
      colorTmp.setRGB(v, v * 0.92, v * 0.86);
      treeInst.setColorAt(idx, colorTmp);
    });
    treeInst.instanceMatrix.needsUpdate = true;
    if (treeInst.instanceColor) treeInst.instanceColor.needsUpdate = true;
    treeInst.computeBoundingSphere();
    group.add(treeInst);
  }

  return {
    group,
    skyDome,
    update: (_dt: number, elapsed: number, playerX: number, playerZ: number) => {
      skyUniforms.uTime.value = elapsed;
      skyDome.position.set(playerX, 0, playerZ);
    },
  };
}
