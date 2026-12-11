export type GamePhase =
  | 'TITLE'
  | 'CUTSCENE'
  | 'PLAYING'
  | 'PAUSED'
  | 'MAP'
  | 'GAME_OVER'
  | 'VICTORY';

export type FormId = 'EXILE' | 'WRAITH' | 'ASCETIC';

export type WeaponId =
  | 'SCIMITARS'
  | 'WHIP_BLADE'
  | 'GREATSWORD'
  | 'CHRONO_DAGGERS';

export type PowerId = 'RECALL' | 'STASIS' | 'SAND_STRIKE' | 'ASTRAL_CLONE';

export type RegionId =
  | 'shore'
  | 'courtyard'
  | 'catacombs'
  | 'whispers'
  | 'foundry'
  | 'gardens'
  | 'clockwork'
  | 'rift'
  | 'throne'
  | 'spire';

export interface RegionMeta {
  id: RegionId;
  chapter: number;
  name: string;
  subtitle: string;
  centerX: number;
  centerZ: number;
  plateauY: number;
  radius: number;
  accentColor: string;
  fogColor: string;
  skyColor: string;
  weather: 'rain' | 'dust' | 'ash';
}

export interface TimeShrineDef {
  id: string;
  regionId: RegionId;
  name: string;
  x: number;
  y: number;
  z: number;
  narrativeId: number;
}

export interface WeaponAltarDef {
  id: string;
  weapon: WeaponId;
  regionId: RegionId;
  x: number;
  y: number;
  z: number;
}

export type EnemyKind =
  | 'raider'
  | 'skeleton'
  | 'brute'
  | 'assassin'
  | 'royal_guard'
  | 'vespera'
  | 'colossus'
  | 'architect';

export interface OpenWorldEnemyDef {
  id: string;
  regionId: RegionId;
  kind: EnemyKind;
  name: string;
  x: number;
  z: number;
  patrolRadius: number;
  hp: number;
  shielded?: boolean;
  isBoss?: boolean;
}

export interface PhysicsPuzzleDef {
  id: string;
  regionId: RegionId;
  kind: 'gate_puzzle' | 'barrel' | 'chain' | 'pillar' | 'bridge';
  x: number;
  z: number;
  plateX?: number;
  plateZ?: number;
  gateX?: number;
  gateZ?: number;
  gateRotY?: number;
  height?: number;
  span?: number;
}

export type PortraitId = 'prince' | 'wraith' | 'vespera' | 'malakor' | 'echo' | 'colossus';
export type CameraFocus = 'prince_closeup' | 'boss_closeup' | 'shrine' | 'wide';

export interface DialogueLine {
  speaker: string;
  title: string;
  portrait: PortraitId;
  camera: CameraFocus;
  text: string;
  cue?: 'riser' | 'impact' | 'chime';
}

export interface LevelNarrative {
  intro: DialogueLine[];
  shrine?: {
    x: number;
    y: number;
    label: string;
    lines: DialogueLine[];
  };
  bossPre?: DialogueLine[];
  bossPhase2?: DialogueLine[];
  bossPhase3?: DialogueLine[];
  bossPost?: DialogueLine[];
}

export interface PowerCooldownSnapshot {
  cooldown: number;
  maxCooldown: number;
  activeRemaining: number;
  sandCost: number;
}

export interface CutsceneSnapshot {
  line: DialogueLine;
  lineIndex: number;
  totalLines: number;
}

export interface MinimapBlip {
  id: string;
  kind: 'enemy' | 'boss' | 'shrine' | 'puzzle' | 'altar';
  dx: number;
  dz: number;
  discovered?: boolean;
}

export interface MinimapSnapshot {
  camYaw: number;
  playerYaw: number;
  playerX: number;
  playerZ: number;
  blips: MinimapBlip[];
  waypoint: {
    label: string;
    dx: number;
    dz: number;
    distance: number;
  };
}

export interface FastTravelShrineSnapshot {
  id: string;
  name: string;
  regionName: string;
  discovered: boolean;
  x: number;
  z: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  regionId: RegionId;
  regionName: string;
  regionSubtitle: string;
  questText: string;
  questStep: number;
  totalQuestSteps: number;
  hp: number;
  maxHp: number;
  sandOrbs: number;
  maxSandOrbs: number;
  activeForm: FormId;
  equippedWeapon: WeaponId;
  unlockedWeapons: WeaponId[];
  powers: Record<PowerId, PowerCooldownSnapshot>;
  recalling: boolean;
  stasisActive: boolean;
  wraithDraining: boolean;
  pointerLocked: boolean;
  boss: {
    name: string;
    hp: number;
    maxHp: number;
    phase: number;
  } | null;
  chaseDistance: number | null;
  nearbyHint: string | null;
  bannerMessage: string | null;
  cutscene: CutsceneSnapshot | null;
  minimap: MinimapSnapshot;
  shrines: FastTravelShrineSnapshot[];
  deathCause: string;
  enemiesSlain: number;
  webglLost: boolean;
}

export const FORM_META: Record<
  FormId,
  { name: string; subtitle: string; key: string; accent: string }
> = {
  EXILE: {
    name: 'The Exile',
    subtitle: 'Agile wall-runner & balanced duelist',
    key: '1',
    accent: '#94a3b8',
  },
  WRAITH: {
    name: 'The Sand Wraith',
    subtitle: '+50% damage & Shadow Dash · drains HP without kills',
    key: '2',
    accent: '#f97316',
  },
  ASCETIC: {
    name: 'The Iron Ascetic',
    subtitle: 'Shatters shields & immune to knockback · heavy slams',
    key: '3',
    accent: '#a78bfa',
  },
};

export const WEAPON_META: Record<
  WeaponId,
  { name: string; trait: string; regionHint: string; color: string }
> = {
  SCIMITARS: {
    name: 'Twin Falcon Scimitars',
    trait: '4-hit swift combo flurry',
    regionHint: 'Storm-Lashed Shore',
    color: '#cbd5e1',
  },
  WHIP_BLADE: {
    name: 'Serpent Whip-Blade',
    trait: 'Wide sweeping arc · pulls distant foes',
    regionHint: 'Sunken Catacombs',
    color: '#34d399',
  },
  GREATSWORD: {
    name: 'Greatsword of Asura',
    trait: 'Shatters stone pillars & armor · radial knockback',
    regionHint: 'Foundry of Ash',
    color: '#f97316',
  },
  CHRONO_DAGGERS: {
    name: 'Chrono-Daggers of Infinity',
    trait: 'Ultra-fast strikes · 40% Time-Bleed slow',
    regionHint: 'Abyssal Rift',
    color: '#38bdf8',
  },
};

export const POWER_META: Record<
  PowerId,
  { name: string; key: string; cost: number; desc: string }
> = {
  RECALL: {
    name: 'Recall',
    key: 'R',
    cost: 1,
    desc: 'Hold to rewind player & nearby physics objects',
  },
  STASIS: {
    name: 'Chronos Stasis',
    key: 'E',
    cost: 2,
    desc: '5s dome freezing falling debris, pendulums & foes',
  },
  SAND_STRIKE: {
    name: 'Sand Strike',
    key: 'F',
    cost: 1,
    desc: 'Golden shockwave that launches enemies & shatters stone',
  },
  ASTRAL_CLONE: {
    name: 'Astral Clone',
    key: 'C',
    cost: 2,
    desc: '6s glowing decoy that detonates with blast impulse',
  },
};
