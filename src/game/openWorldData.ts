import {
  OpenWorldEnemyDef,
  PhysicsPuzzleDef,
  RegionId,
  RegionMeta,
  TimeShrineDef,
  WeaponAltarDef,
} from './types';

export const WORLD_SIZE = 600;
export const WORLD_HALF = WORLD_SIZE / 2;
export const ACTIVE_RADIUS = 120;

export const REGIONS: Record<RegionId, RegionMeta> = {
  shore: {
    id: 'shore',
    chapter: 1,
    name: 'The Storm-Lashed Shore',
    subtitle: 'Wreckage of the Black Galleon',
    centerX: 0,
    centerZ: 210,
    plateauY: 2.2,
    radius: 38,
    accentColor: '#38bdf8',
    fogColor: '#121d2d',
    skyColor: '#101a2a',
    weather: 'rain',
  },
  courtyard: {
    id: 'courtyard',
    chapter: 2,
    name: 'Courtyard of Weeping Stone',
    subtitle: 'Rain-Slicked Outer Cloisters',
    centerX: 0,
    centerZ: 138,
    plateauY: 7.5,
    radius: 34,
    accentColor: '#e5b454',
    fogColor: '#18212b',
    skyColor: '#17202b',
    weather: 'rain',
  },
  catacombs: {
    id: 'catacombs',
    chapter: 3,
    name: 'The Sunken Catacombs',
    subtitle: 'Crypts of the First Dynasty',
    centerX: -62,
    centerZ: 102,
    plateauY: 3.2,
    radius: 28,
    accentColor: '#34d399',
    fogColor: '#160f14',
    skyColor: '#140c11',
    weather: 'dust',
  },
  whispers: {
    id: 'whispers',
    chapter: 4,
    name: 'Hall of Whispers',
    subtitle: 'Vespera’s Shadow Gallery',
    centerX: -168,
    centerZ: 42,
    plateauY: 14.0,
    radius: 34,
    accentColor: '#c084fc',
    fogColor: '#170d24',
    skyColor: '#150b20',
    weather: 'ash',
  },
  foundry: {
    id: 'foundry',
    chapter: 5,
    name: 'The Foundry of Ash',
    subtitle: 'Molten Heart of Asura',
    centerX: 168,
    centerZ: 22,
    plateauY: 11.0,
    radius: 36,
    accentColor: '#f97316',
    fogColor: '#29120c',
    skyColor: '#240f0a',
    weather: 'ash',
  },
  gardens: {
    id: 'gardens',
    chapter: 6,
    name: 'Hanging Gardens of Dust',
    subtitle: 'High Western Sky Terraces',
    centerX: -172,
    centerZ: -74,
    plateauY: 24.0,
    radius: 30,
    accentColor: '#eab308',
    fogColor: '#1d1812',
    skyColor: '#1a1510',
    weather: 'dust',
  },
  clockwork: {
    id: 'clockwork',
    chapter: 7,
    name: 'The Clockwork Sanctum',
    subtitle: 'Machinery of the Great Orrery',
    centerX: 0,
    centerZ: 48,
    plateauY: 14.0,
    radius: 32,
    accentColor: '#f59e0b',
    fogColor: '#1f160d',
    skyColor: '#1b120a',
    weather: 'dust',
  },
  rift: {
    id: 'rift',
    chapter: 8,
    name: 'The Abyssal Rift',
    subtitle: 'Shadow Colossus Crossing',
    centerX: 0,
    centerZ: -28,
    plateauY: 16.0,
    radius: 28,
    accentColor: '#f43f5e',
    fogColor: '#1b0913',
    skyColor: '#170710',
    weather: 'ash',
  },
  throne: {
    id: 'throne',
    chapter: 9,
    name: 'The Throne of Echoes',
    subtitle: 'Royal Ascent of the Vanguard',
    centerX: 0,
    centerZ: -96,
    plateauY: 24.0,
    radius: 32,
    accentColor: '#facc15',
    fogColor: '#191326',
    skyColor: '#161022',
    weather: 'dust',
  },
  spire: {
    id: 'spire',
    chapter: 10,
    name: 'Summit of the Astral Spire',
    subtitle: 'Throne of the Architect of Ash',
    centerX: 0,
    centerZ: -178,
    plateauY: 36.0,
    radius: 38,
    accentColor: '#fbbf24',
    fogColor: '#221411',
    skyColor: '#1a0e0c',
    weather: 'ash',
  },
};

export const REGION_LIST: RegionMeta[] = Object.values(REGIONS);

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

interface RoadSegment {
  ax: number;
  az: number;
  ha: number;
  bx: number;
  bz: number;
  hb: number;
  halfW: number;
}

const ROADS: RoadSegment[] = [
  // Shore -> Courtyard
  { ax: 0, az: 205, ha: 2.2, bx: 0, bz: 144, hb: 7.5, halfW: 9 },
  // Courtyard -> Sunken Catacombs
  { ax: -10, az: 132, ha: 7.5, bx: -58, bz: 105, hb: 3.2, halfW: 7.5 },
  // Courtyard -> Clockwork Sanctum
  { ax: 0, az: 126, ha: 7.5, bx: 0, bz: 54, hb: 14.0, halfW: 8.5 },
  // Sunken Catacombs -> Hall of Whispers
  { ax: -70, az: 96, ha: 3.2, bx: -158, bz: 48, hb: 14.0, halfW: 8 },
  // Hall of Whispers -> Hanging Gardens
  { ax: -168, az: 30, ha: 14.0, bx: -172, bz: -62, hb: 24.0, halfW: 8 },
  // Hanging Gardens -> Throne of Echoes
  { ax: -154, az: -76, ha: 24.0, bx: -18, bz: -96, hb: 24.0, halfW: 8 },
  // Courtyard -> Foundry Bridge West Approach
  { ax: 16, az: 128, ha: 7.5, bx: 112, bz: 22, hb: 11.0, halfW: 8 },
  // Foundry East Approach -> Foundry Plateau
  { ax: 140, az: 22, ha: 11.0, bx: 164, bz: 22, hb: 11.0, halfW: 9 },
  // Foundry -> Throne of Echoes
  { ax: 158, az: 8, ha: 11.0, bx: 18, bz: -92, hb: 24.0, halfW: 8.5 },
  // Clockwork Sanctum -> Rift South Edge
  { ax: 0, az: 36, ha: 14.0, bx: 0, bz: -10, hb: 16.0, halfW: 8 },
  // Rift North Edge -> Throne of Echoes
  { ax: 0, az: -46, ha: 16.0, bx: 0, bz: -86, hb: 24.0, halfW: 8 },
  // Throne of Echoes -> Astral Spire Summit
  { ax: 0, az: -108, ha: 24.0, bx: 0, bz: -166, hb: 36.0, halfW: 9.5 },
];

export function terrainHeightAt(x: number, z: number): number {
  const r = Math.hypot(x * 0.96, z * 0.94);

  // Rolling wild terrain baseline
  let h =
    3.5 +
    Math.sin(x * 0.032) * 2.4 +
    Math.cos(z * 0.028) * 2.4 +
    Math.sin((x + z) * 0.065) * 0.9;

  // Higher central ridge
  const ridge = Math.max(0, 1 - Math.hypot(x * 0.65, z + 70) / 190);
  h += ridge * 14.0;

  // Blend walkable roadways
  let roadWeightTotal = 0;
  let roadHeightWeighted = 0;
  for (let i = 0; i < ROADS.length; i++) {
    const s = ROADS[i];
    const abx = s.bx - s.ax;
    const abz = s.bz - s.az;
    const lenSq = abx * abx + abz * abz;
    const t = Math.max(
      0,
      Math.min(1, ((x - s.ax) * abx + (z - s.az) * abz) / lenSq)
    );
    const px = s.ax + abx * t;
    const pz = s.az + abz * t;
    const d = Math.hypot(x - px, z - pz);
    if (d < s.halfW * 2.1) {
      const w = 1 - smoothstep(s.halfW * 0.75, s.halfW * 2.1, d);
      const targetH = s.ha + (s.hb - s.ha) * t;
      roadWeightTotal += w;
      roadHeightWeighted += targetH * w;
    }
  }
  if (roadWeightTotal > 0) {
    const avgRoad = roadHeightWeighted / roadWeightTotal;
    const blend = Math.min(1, roadWeightTotal);
    h = h * (1 - blend) + avgRoad * blend;
  }

  // Blend crisp region plateaus
  for (let i = 0; i < REGION_LIST.length; i++) {
    const reg = REGION_LIST[i];
    const d = Math.hypot(x - reg.centerX, z - reg.centerZ);
    if (d < reg.radius * 1.45) {
      const w = 1 - smoothstep(reg.radius * 0.72, reg.radius * 1.45, d);
      h = h * (1 - w) + reg.plateauY * w;
    }
  }

  // Carve Eastern Caldera Molten Lava Trench at x in [114, 138], z in [-16, 60]
  if (x > 106 && x < 146 && z > -26 && z < 70) {
    const dx = Math.abs(x - 126);
    const dz = Math.max(0, Math.abs(z - 22) - 24);
    const trenchMask =
      (1 - smoothstep(8.5, 16, dx)) * (1 - smoothstep(4, 14, dz));
    if (trenchMask > 0) {
      h = h * (1 - trenchMask) + 4.4 * trenchMask;
    }
  }

  // Carve Abyssal Rift Chasm at z in [-44, -12], x in [-42, 42]
  if (z > -52 && z < -4 && Math.abs(x) < 48) {
    const dz = Math.abs(z + 28);
    const dx = Math.max(0, Math.abs(x) - 26);
    const chasmMask =
      (1 - smoothstep(9.5, 17, dz)) * (1 - smoothstep(6, 16, dx));
    if (chasmMask > 0) {
      h = h * (1 - chasmMask) + 3.0 * chasmMask;
    }
  }

  // Smooth ocean coastline dropoff beyond r = 240
  const coastDrop = smoothstep(238, 286, r);
  h = h * (1 - coastDrop) + -3.8 * coastDrop;

  return h;
}

export function getRegionAt(x: number, z: number): RegionMeta {
  let best = REGIONS.shore;
  let bestDist = Infinity;
  for (const reg of REGION_LIST) {
    const d = Math.hypot(x - reg.centerX, z - reg.centerZ) - reg.radius * 0.4;
    if (d < bestDist) {
      bestDist = d;
      best = reg;
    }
  }
  return best;
}

export const TIME_SHRINES: TimeShrineDef[] = [
  {
    id: 'shrine_shore',
    regionId: 'shore',
    name: 'Galleon Landing Shrine',
    x: 8,
    y: 2.2,
    z: 204,
    narrativeId: 1,
  },
  {
    id: 'shrine_courtyard',
    regionId: 'courtyard',
    name: 'Weeping Cloister Shrine',
    x: -10,
    y: 7.5,
    z: 142,
    narrativeId: 2,
  },
  {
    id: 'shrine_catacombs',
    regionId: 'catacombs',
    name: 'Time-Warden Ossuary Shrine',
    x: -66,
    y: 3.2,
    z: 96,
    narrativeId: 3,
  },
  {
    id: 'shrine_whispers',
    regionId: 'whispers',
    name: 'Shadow Loom Shrine',
    x: -152,
    y: 14.0,
    z: 52,
    narrativeId: 4,
  },
  {
    id: 'shrine_foundry',
    regionId: 'foundry',
    name: 'Crucible Anvil Shrine',
    x: 162,
    y: 11.0,
    z: 10,
    narrativeId: 5,
  },
  {
    id: 'shrine_gardens',
    regionId: 'gardens',
    name: 'Sky Terrace Shrine',
    x: -168,
    y: 24.0,
    z: -66,
    narrativeId: 6,
  },
  {
    id: 'shrine_clockwork',
    regionId: 'clockwork',
    name: 'Great Orrery Shrine',
    x: -12,
    y: 14.0,
    z: 54,
    narrativeId: 7,
  },
  {
    id: 'shrine_throne',
    regionId: 'throne',
    name: 'Fractured Crown Shrine',
    x: 12,
    y: 24.0,
    z: -92,
    narrativeId: 9,
  },
];

export const WEAPON_ALTARS: WeaponAltarDef[] = [
  {
    id: 'altar_whip',
    weapon: 'WHIP_BLADE',
    regionId: 'catacombs',
    x: -62,
    y: 3.2,
    z: 106,
  },
  {
    id: 'altar_greatsword',
    weapon: 'GREATSWORD',
    regionId: 'foundry',
    x: 174,
    y: 11.0,
    z: 26,
  },
  {
    id: 'altar_chrono',
    weapon: 'CHRONO_DAGGERS',
    regionId: 'rift',
    x: 0,
    y: 16.0,
    z: -28,
  },
];

export const PHYSICS_PUZZLES: PhysicsPuzzleDef[] = [
  // Courtyard pushable block -> pressure plate opens North Gate
  {
    id: 'courtyard_gate_puzzle',
    regionId: 'courtyard',
    kind: 'gate_puzzle',
    x: 6,
    z: 136,
    plateX: -4,
    plateZ: 124,
    gateX: 0,
    gateZ: 114,
    gateRotY: 0,
  },
  // Foundry pushable block -> pressure plate unlocks Foundry Citadel gate
  {
    id: 'foundry_gate_puzzle',
    regionId: 'foundry',
    kind: 'gate_puzzle',
    x: 158,
    z: 30,
    plateX: 168,
    plateZ: 16,
    gateX: 154,
    gateZ: -4,
    gateRotY: 0.4,
  },
  // Explosive Ash Barrels across regions
  { id: 'barrel_shore_1', regionId: 'shore', kind: 'barrel', x: -6, z: 196 },
  { id: 'barrel_courtyard_1', regionId: 'courtyard', kind: 'barrel', x: 10, z: 130 },
  { id: 'barrel_foundry_1', regionId: 'foundry', kind: 'barrel', x: 152, z: 24 },
  { id: 'barrel_foundry_2', regionId: 'foundry', kind: 'barrel', x: 176, z: 18 },
  { id: 'barrel_clockwork_1', regionId: 'clockwork', kind: 'barrel', x: 8, z: 42 },
  { id: 'barrel_throne_1', regionId: 'throne', kind: 'barrel', x: -8, z: -90 },
  // Swinging multi-link PointToPointConstraint chains
  { id: 'chain_courtyard', regionId: 'courtyard', kind: 'chain', x: -12, z: 120, height: 9.5 },
  { id: 'chain_gardens_1', regionId: 'gardens', kind: 'chain', x: -172, z: -48, height: 10.5 },
  { id: 'chain_rift_1', regionId: 'rift', kind: 'chain', x: 7.5, z: -28, height: 10.5 },
  // Destructible multi-piece stone pillars
  { id: 'pillar_shore_1', regionId: 'shore', kind: 'pillar', x: 6, z: 188 },
  { id: 'pillar_whispers_1', regionId: 'whispers', kind: 'pillar', x: -178, z: 36 },
  { id: 'pillar_whispers_2', regionId: 'whispers', kind: 'pillar', x: -158, z: 36 },
  { id: 'pillar_throne_1', regionId: 'throne', kind: 'pillar', x: 10, z: -102 },
  // Destructible Foundry Wooden Physics Bridge spanning the lava trench (x = 126, z = 22)
  { id: 'foundry_bridge', regionId: 'foundry', kind: 'bridge', x: 126, z: 22, span: 22 },
];

export const OPEN_WORLD_ENEMIES: OpenWorldEnemyDef[] = [
  // Shore
  { id: 'ow_e1', regionId: 'shore', kind: 'raider', name: 'Sand Raider', x: -5, z: 194, patrolRadius: 6, hp: 48 },
  { id: 'ow_e2', regionId: 'shore', kind: 'raider', name: 'Drowned Corsair', x: 7, z: 184, patrolRadius: 7, hp: 55 },
  // Courtyard
  { id: 'ow_e3', regionId: 'courtyard', kind: 'raider', name: 'Cloister Raider', x: 6, z: 142, patrolRadius: 7, hp: 62 },
  { id: 'ow_e4', regionId: 'courtyard', kind: 'skeleton', name: 'Ash Skeleton', x: -8, z: 130, patrolRadius: 6, hp: 70 },
  // Catacombs
  { id: 'ow_e5', regionId: 'catacombs', kind: 'skeleton', name: 'Crypt Skeleton', x: -56, z: 106, patrolRadius: 6, hp: 75 },
  { id: 'ow_e6', regionId: 'catacombs', kind: 'skeleton', name: 'Bone Warden', x: -68, z: 98, patrolRadius: 6, hp: 85 },
  // Hall of Whispers (Vespera Boss)
  { id: 'ow_vespera', regionId: 'whispers', kind: 'vespera', name: 'Vespera, Shadow Weaver', x: -172, z: 36, patrolRadius: 12, hp: 280, isBoss: true },
  // Foundry of Ash
  { id: 'ow_e7', regionId: 'foundry', kind: 'brute', name: 'Armored Furnace Brute', x: 160, z: 24, patrolRadius: 6, hp: 125, shielded: true },
  { id: 'ow_e8', regionId: 'foundry', kind: 'brute', name: 'Crucible Juggernaut', x: 178, z: 14, patrolRadius: 7, hp: 135, shielded: true },
  // Hanging Gardens
  { id: 'ow_e9', regionId: 'gardens', kind: 'assassin', name: 'Dust Stalker', x: -168, z: -72, patrolRadius: 8, hp: 90 },
  // Clockwork Sanctum
  { id: 'ow_e10', regionId: 'clockwork', kind: 'assassin', name: 'Orrery Assassin', x: 8, z: 48, patrolRadius: 8, hp: 95 },
  { id: 'ow_e11', regionId: 'clockwork', kind: 'brute', name: 'Gear Sentinel', x: -9, z: 42, patrolRadius: 6, hp: 130, shielded: true },
  // Abyssal Rift (Shadow Colossus)
  { id: 'ow_colossus', regionId: 'rift', kind: 'colossus', name: 'Shadow Colossus', x: -12, z: -28, patrolRadius: 14, hp: 9999, isBoss: true },
  // Throne of Echoes
  { id: 'ow_e12', regionId: 'throne', kind: 'royal_guard', name: 'Royal Chronos Guard', x: -7, z: -96, patrolRadius: 6, hp: 140, shielded: true },
  { id: 'ow_e13', regionId: 'throne', kind: 'royal_guard', name: 'Echo Vanguard', x: 8, z: -98, patrolRadius: 6, hp: 145, shielded: true },
  // Summit of the Astral Spire (Final Boss)
  { id: 'ow_architect', regionId: 'spire', kind: 'architect', name: 'Malakor, Architect of Ash', x: 0, z: -182, patrolRadius: 14, hp: 460, isBoss: true },
];
