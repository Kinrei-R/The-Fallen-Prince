import * as CANNON from 'cannon-es';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { sound } from './audio';
import {
  createBridgePlankMesh,
  createChainLinkMesh,
  createEnemyRig,
  createExplosiveBarrelMesh,
  createFortressGateMesh,
  createFracturedPillarSegmentMesh,
  createIslandTerrainMesh,
  createLoreShrineMesh,
  createOpenWorldLandmarks,
  createPressurePlateMesh,
  createPushBlockMesh,
  createQuestBeamMesh,
  createUrnMesh,
  createWeaponAltarMesh,
  EnemyRig,
} from './meshFactory';
import {
  ACTIVE_RADIUS,
  getRegionAt,
  OPEN_WORLD_ENEMIES,
  PHYSICS_PUZZLES,
  REGIONS,
  terrainHeightAt,
  TIME_SHRINES,
  WEAPON_ALTARS,
} from './openWorldData';
import { PrinceRig } from './PrinceRig';
import { LEVEL_NARRATIVES } from './storyData';
import { createWorldScenery, WorldSceneryHandle } from './WorldScenery';
import {
  CutsceneSnapshot,
  DialogueLine,
  FastTravelShrineSnapshot,
  FormId,
  GamePhase,
  HudSnapshot,
  MinimapBlip,
  OpenWorldEnemyDef,
  PowerCooldownSnapshot,
  PowerId,
  RegionMeta,
  WeaponAltarDef,
  WeaponId,
  WEAPON_META,
} from './types';

interface DynamicBodyEntry {
  id: string;
  kind: 'pushblock' | 'barrel' | 'chain' | 'pillar' | 'plank' | 'debris';
  body: CANNON.Body;
  mesh: THREE.Object3D;
  frozenInStasis: boolean;
  savedVel: CANNON.Vec3;
  savedAngVel: CANNON.Vec3;
  savedMass: number;
  groupId?: string;
  intact?: boolean;
  exploded?: boolean;
  life?: number;
}

interface GatePuzzleRuntime {
  id: string;
  blockEntry: DynamicBodyEntry;
  plateX: number;
  plateY: number;
  plateZ: number;
  plateRing: THREE.Mesh;
  gateX: number;
  gateY: number;
  gateZ: number;
  gateRotY: number;
  gateGroup: THREE.Group;
  gateDoor: THREE.Mesh;
  gateBody: CANNON.Body;
  opened: boolean;
  openProgress: number;
}

interface ChainRuntime {
  id: string;
  x: number;
  y: number;
  z: number;
  links: DynamicBodyEntry[];
  grappleBody: CANNON.Body;
}

interface RuntimeShrine {
  id: string;
  regionId: RegionMeta['id'];
  name: string;
  x: number;
  y: number;
  z: number;
  narrativeId: number;
  group: THREE.Group;
  crystal: THREE.Mesh;
  discovered: boolean;
  cutscenePlayed: boolean;
}

interface RuntimeWeaponAltar {
  def: WeaponAltarDef;
  y: number;
  group: THREE.Group;
  orb: THREE.Mesh;
  claimed: boolean;
}

interface RuntimeUrn {
  id: string;
  x: number;
  y: number;
  z: number;
  kind: 'sand' | 'health';
  mesh: THREE.Group;
  broken: boolean;
}

interface RuntimeEnemy {
  def: OpenWorldEnemyDef;
  rig: EnemyRig;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  hp: number;
  maxHp: number;
  yaw: number;
  shielded: boolean;
  slowTimer: number;
  staggerTimer: number;
  attackTimer: number;
  attackCooldown: number;
  state: 'patrol' | 'chase' | 'windup' | 'attack' | 'stagger' | 'ragdoll' | 'dead';
  ragdollSpin: number;
  phase: number;
  animTime: number;
}

interface Projectile3D {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  radius: number;
  damage: number;
  fromPlayer: boolean;
  knockdown: boolean;
  life: number;
  mesh: THREE.Mesh;
}

interface Particle3D {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  mesh: THREE.Mesh;
}

interface WeatherDrop {
  mesh: THREE.Mesh;
  ox: number;
  oy: number;
  oz: number;
  speed: number;
  drift: number;
}

interface BodyRecallSnap {
  id: string;
  px: number;
  py: number;
  pz: number;
  qx: number;
  qy: number;
  qz: number;
  qw: number;
  vx: number;
  vy: number;
  vz: number;
}

interface RecallSnapshot {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  hp: number;
  playerYaw: number;
  bodies: BodyRecallSnap[];
}

const SAVE_KEY = 'asura_openworld_save_v1';

// Pre-allocated math helpers for zero GC inside render loop
const _camDesired = new THREE.Vector3();
const _camOrigin = new THREE.Vector3();
const _camDir = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _facePos = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _fogColorTarget = new THREE.Color();
const _skyColorTarget = new THREE.Color();

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function disposeObject3D(obj: THREE.Object3D) {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        const std = m as THREE.MeshStandardMaterial;
        if (std.map) std.map.dispose();
        if (std.bumpMap) std.bumpMap.dispose();
        if (std.roughnessMap) std.roughnessMap.dispose();
        if (std.normalMap) std.normalMap.dispose();
        if (std.emissiveMap) std.emissiveMap.dispose();
        if (std.alphaMap) std.alphaMap.dispose();
        if (std.aoMap) std.aoMap.dispose();
        if (std.metalnessMap) std.metalnessMap.dispose();
        std.dispose();
      }
    }
  });
}

export class ThreeCampaignEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private frameId = 0;
  private destroyed = false;
  private webglLost = false;

  // Lighting & Environment
  private hemiLight: THREE.HemisphereLight;
  private dirLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private lavaMesh!: THREE.Mesh;
  private oceanUniforms: { uTime: { value: number } } | null = null;
  private waterfallMeshes: THREE.Mesh[] = [];
  private torchPositions: Array<[number, number, number]> = [];
  private torchLights: THREE.PointLight[] = [];
  private worldScenery: WorldSceneryHandle | null = null;
  private rotatingGears: THREE.Object3D[] = [];
  private cameraOccluders: THREE.Object3D[] = [];

  // Physics World (cannon-es)
  private world!: CANNON.World;
  private defaultPhysMat!: CANNON.Material;
  private dynamicEntries: DynamicBodyEntry[] = [];
  private gatePuzzles: GatePuzzleRuntime[] = [];
  private chains: ChainRuntime[] = [];

  // Groups
  private worldGroup = new THREE.Group();
  private dynamicGroup = new THREE.Group();
  private playerRig: PrinceRig;
  private stasisDomeMesh: THREE.Mesh;
  private questBeamMesh: THREE.Mesh;
  private cloneRig: PrinceRig | null = null;
  private cloneState = { active: false, x: 0, y: 0, z: 0, timer: 0 };

  // Campaign / Open World State
  private phase: GamePhase = 'TITLE';
  private currentRegion: RegionMeta = REGIONS.shore;
  private enemiesSlain = 0;
  private deathCause = '';
  private bannerMessage: string | null = null;
  private bannerTimer = 0;
  private nearbyHint: string | null = null;

  // Cutscene State
  private cutsceneQueue: DialogueLine[] = [];
  private cutsceneIndex = 0;
  private cutsceneOnComplete: (() => void) | null = null;
  private bossTriggersFired = new Set<string>();

  // Player 3D Kinematics & Camera Orbit
  private px = 0;
  private py = 2.4;
  private pz = 222;
  private pvx = 0;
  private pvy = 0;
  private pvz = 0;
  private playerYaw = Math.PI / 2; // Facing North (-Z) because PrinceRig faces +X
  private camYaw = 0; // 0 looks along -Z (North toward Central Spire)
  private camPitch = 0.28;
  private camCurrentDist = 9.5;
  private pointerLocked = false;
  private draggingLook = false;

  private grounded = false;
  private coyoteTimer = 0;
  private jumpBuffer = 0;
  private hp = 100;
  private maxHp = 100;
  private sandOrbs = 4;
  private maxSandOrbs = 6;
  private activeForm: FormId = 'EXILE';
  private equippedWeapon: WeaponId = 'SCIMITARS';
  private unlockedWeapons: WeaponId[] = ['SCIMITARS'];
  private invulnTimer = 0;
  private dashTimer = 0;
  private rollTimer = 0;
  private wallRunning = false;
  private wallRunTimer = 0;
  private grabbedChain: ChainRuntime | null = null;
  private attackTimer = 0;
  private attackDuration = 0.24;
  private comboStep = 0;
  private comboResetTimer = 0;
  private attackHitIds = new Set<string>();
  private slamPending = false;
  private stepTimer = 0;
  private animTime = 0;
  private cameraShake = 0;

  // Respawn Point
  private respawnPoint = { x: 0, y: 2.5, z: 222 };

  // Time Powers
  private recallBuffer: RecallSnapshot[] = [];
  private recallSampleAcc = 0;
  private recalling = false;
  private stasisTimer = 0;
  private powerCooldowns: Record<PowerId, number> = {
    RECALL: 0,
    STASIS: 0,
    SAND_STRIKE: 0,
    ASTRAL_CLONE: 0,
  };

  // World Entities
  private shrines: RuntimeShrine[] = [];
  private weaponAltars: RuntimeWeaponAltar[] = [];
  private urns: RuntimeUrn[] = [];
  private enemies: RuntimeEnemy[] = [];
  private projectiles: Projectile3D[] = [];
  private particles: Particle3D[] = [];
  private weatherDrops: WeatherDrop[] = [];

  // Input & HUD
  private keysDown = new Set<string>();
  private keysJustPressed = new Set<string>();
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private lastHudPush = 0;
  private elapsedTotal = 0;
  private lastTickTime = performance.now();

  constructor(container: HTMLElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.isSoftwareGl = detectSoftwareGl();

    this.scene = new THREE.Scene();
    const width = Math.max(320, container.clientWidth);
    const height = Math.max(200, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(50, width / height, 0.25, 2400);
    this.camera.position.set(0, 6.5, 232);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(this.renderer.domElement);

    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        0.44,
        0.35,
        0.88
      );
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    }

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(
      new RoomEnvironment(),
      0.04
    ).texture;
    pmremGenerator.dispose();

    // Chiaroscuro 3-point stormy twilight lighting
    this.hemiLight = new THREE.HemisphereLight(0x8a6078, 0x1a110d, 0.72);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xffb478, 2.35);
    this.dirLight.position.set(22, 36, 20);
    this.dirLight.castShadow = !this.isSoftwareGl;
    this.dirLight.shadow.mapSize.set(1024, 1024);
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 120;
    const d = 38;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.dirLight.shadow.bias = -0.0005;
    this.dirLight.shadow.normalBias = 0.02;
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);

    this.rimLight = new THREE.DirectionalLight(0x6366f1, 0.9);
    this.rimLight.position.set(-20, 14, -20);
    this.scene.add(this.rimLight);

    // Pooled warm flickering torch PointLights (nearest 3 landmark braziers)
    for (let i = 0; i < 3; i++) {
      const pt = new THREE.PointLight(0xff7b29, 8.2, 28, 1.5);
      this.scene.add(pt);
      this.torchLights.push(pt);
    }

    this.scene.add(this.worldGroup);
    this.scene.add(this.dynamicGroup);

    // Player Rig & Blade Trail
    this.playerRig = new PrinceRig(this.activeForm, this.equippedWeapon);
    this.scene.add(this.playerRig.root);
    this.scene.add(this.playerRig.trailMesh);

    this.stasisDomeMesh = new THREE.Mesh(
      new THREE.SphereGeometry(16, 28, 20),
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.14,
        wireframe: true,
        depthWrite: false,
      })
    );
    this.stasisDomeMesh.visible = false;
    this.scene.add(this.stasisDomeMesh);

    this.questBeamMesh = createQuestBeamMesh();
    this.scene.add(this.questBeamMesh);

    this.buildOpenWorld();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindPointerAndResizeEvents();
    this.lastTickTime = performance.now();
    this.tick();
  }

  private bindPointerAndResizeEvents() {
    const dom = this.renderer.domElement;
    dom.addEventListener('webglcontextlost', this.onContextLost);
    dom.addEventListener('webglcontextrestored', this.onContextRestored);
    dom.addEventListener('mousedown', this.onCanvasMouseDown);
    window.addEventListener('mouseup', this.onWindowMouseUp);
    window.addEventListener('mousemove', this.onWindowMouseMove);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    window.addEventListener('resize', this.onResize);
  }

  private onPointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.pushHud(true);
  };

  private onCanvasMouseDown = (e: MouseEvent) => {
    if (this.phase !== 'PLAYING') return;
    sound.unlock();
    if (e.button === 0) {
      if (!this.pointerLocked) {
        try {
          this.renderer.domElement.requestPointerLock?.();
        } catch {
          // ignore pointer lock restrictions in embedded frames
        }
        this.draggingLook = true;
      }
      this.triggerPlayerAttack();
    } else if (e.button === 2) {
      this.draggingLook = true;
    }
  };

  private onWindowMouseUp = () => {
    this.draggingLook = false;
  };

  private onWindowMouseMove = (e: MouseEvent) => {
    if (this.phase !== 'PLAYING') return;
    if (this.pointerLocked || this.draggingLook) {
      this.camYaw -= e.movementX * 0.0028;
      this.camPitch = THREE.MathUtils.clamp(
        this.camPitch + e.movementY * 0.0024,
        -0.32,
        1.15
      );
    }
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.webglLost = true;
    this.pushHud(true);
  };

  private onContextRestored = () => {
    this.webglLost = false;
    this.pushHud(true);
  };

  private onResize = () => {
    if (this.destroyed) return;
    const width = Math.max(320, this.container.clientWidth);
    const height = Math.max(200, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.composer?.setSize(width, height);
    this.bloomPass?.setSize(width, height);
  };

  private initPhysicsWorld() {
    this.world = new CANNON.World({
      gravity: new CANNON.Vec3(0, -24, 0),
    });
    this.world.broadphase = new CANNON.SAPBroadphase(this.world);
    this.world.allowSleep = true;

    this.defaultPhysMat = new CANNON.Material('asuraMat');
    const contact = new CANNON.ContactMaterial(
      this.defaultPhysMat,
      this.defaultPhysMat,
      {
        friction: 0.48,
        restitution: 0.14,
      }
    );
    this.world.addContactMaterial(contact);
    this.world.defaultContactMaterial = contact;

    // 600 x 600 Heightfield terrain collider (100x100 cells -> 6 units/cell)
    const segs = 100;
    const elemSize = 600 / segs;
    const matrix: number[][] = [];
    for (let xi = 0; xi <= segs; xi++) {
      const col: number[] = [];
      const wx = -300 + xi * elemSize;
      for (let yi = 0; yi <= segs; yi++) {
        const wz = 300 - yi * elemSize;
        col.push(terrainHeightAt(wx, wz));
      }
      matrix.push(col);
    }
    const hfShape = new CANNON.Heightfield(matrix, { elementSize: elemSize });
    const hfBody = new CANNON.Body({ mass: 0, material: this.defaultPhysMat });
    hfBody.addShape(hfShape);
    hfBody.position.set(-300, 0, 300);
    hfBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
    this.world.addBody(hfBody);

    // Static collider for Abyssal Rift stone causeway bridge (0, 15.5, -28)
    const riftBridgeBody = new CANNON.Body({ mass: 0, material: this.defaultPhysMat });
    riftBridgeBody.addShape(new CANNON.Box(new CANNON.Vec3(5, 0.5, 18)));
    riftBridgeBody.position.set(0, 15.5, -28);
    this.world.addBody(riftBridgeBody);
  }

  private buildOpenWorld() {
    disposeObject3D(this.worldGroup);
    this.worldGroup.clear();
    disposeObject3D(this.dynamicGroup);
    this.dynamicGroup.clear();

    this.dynamicEntries = [];
    this.gatePuzzles = [];
    this.chains = [];
    this.shrines = [];
    this.weaponAltars = [];
    this.urns = [];
    this.enemies = [];
    this.projectiles = [];
    this.particles = [];
    this.weatherDrops = [];
    this.rotatingGears = [];
    this.waterfallMeshes = [];
    this.torchPositions = [];
    this.worldScenery = null;
    this.cameraOccluders = [];

    this.initPhysicsWorld();

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    // 1. Continuous 600x600 Island Terrain, Animated Ocean & Lava Trench
    const { terrainMesh, oceanMesh, lavaMesh, oceanUniforms } =
      createIslandTerrainMesh(terrainHeightAt, maxAniso);
    this.lavaMesh = lavaMesh;
    this.oceanUniforms = oceanUniforms;
    this.worldGroup.add(terrainMesh, oceanMesh, lavaMesh);
    this.cameraOccluders.push(terrainMesh);

    // 2. Monumental Open-World Landmarks
    const landmarks = createOpenWorldLandmarks(maxAniso);
    this.rotatingGears = landmarks.rotatingGears;
    this.waterfallMeshes = landmarks.waterfallMeshes;
    this.torchPositions = landmarks.torchPositions;
    this.worldGroup.add(landmarks.group);
    this.cameraOccluders.push(landmarks.group);

    // 2b. Stormy Twilight Sky Dome, Sea Cliffs & Instanced Ruins/Nature
    this.worldScenery = createWorldScenery(terrainHeightAt, maxAniso);
    this.worldGroup.add(this.worldScenery.group);

    // 3. Time Shrines across all major regions
    let discoveredIds: string[] = [];
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.shrines)) discoveredIds = parsed.shrines;
        if (Array.isArray(parsed.weapons)) {
          for (const w of parsed.weapons as WeaponId[]) {
            if (!this.unlockedWeapons.includes(w)) this.unlockedWeapons.push(w);
          }
        }
      }
    } catch {
      // ignore storage errors
    }

    for (const sh of TIME_SHRINES) {
      const reg = REGIONS[sh.regionId];
      const { group, crystal } = createLoreShrineMesh(reg.accentColor);
      const y = terrainHeightAt(sh.x, sh.z);
      group.position.set(sh.x, y, sh.z);
      this.worldGroup.add(group);
      this.shrines.push({
        id: sh.id,
        regionId: sh.regionId,
        name: sh.name,
        x: sh.x,
        y,
        z: sh.z,
        narrativeId: sh.narrativeId,
        group,
        crystal,
        discovered: discoveredIds.includes(sh.id) || sh.id === 'shrine_shore',
        cutscenePlayed: discoveredIds.includes(sh.id),
      });
    }

    // 4. Weapon Relic Altars
    for (const alt of WEAPON_ALTARS) {
      const meta = WEAPON_META[alt.weapon];
      const { group, orb } = createWeaponAltarMesh(meta.color);
      const y = alt.regionId === 'rift' ? 16.0 : terrainHeightAt(alt.x, alt.z);
      group.position.set(alt.x, y, alt.z);
      this.worldGroup.add(group);
      this.weaponAltars.push({
        def: alt,
        y,
        group,
        orb,
        claimed: this.unlockedWeapons.includes(alt.weapon),
      });
    }

    // 5. Interactive cannon-es Physics Puzzles & Props
    this.spawnPhysicsPuzzles(maxAniso);

    // 6. Health & Sand Urns scattered near landmarks
    const urnCoords: Array<{ id: string; x: number; z: number; kind: 'sand' | 'health' }> = [
      { id: 'u1', x: -5, z: 208, kind: 'sand' },
      { id: 'u2', x: 10, z: 145, kind: 'health' },
      { id: 'u3', x: -58, z: 98, kind: 'sand' },
      { id: 'u4', x: -162, z: 48, kind: 'health' },
      { id: 'u5', x: 158, z: 16, kind: 'sand' },
      { id: 'u6', x: 170, z: 32, kind: 'health' },
      { id: 'u7', x: -170, z: -70, kind: 'sand' },
      { id: 'u8', x: 6, z: 54, kind: 'health' },
      { id: 'u9', x: -6, z: -90, kind: 'sand' },
      { id: 'u10', x: 14, z: -176, kind: 'health' },
      { id: 'u11', x: -14, z: -176, kind: 'sand' },
    ];
    for (const u of urnCoords) {
      const y = terrainHeightAt(u.x, u.z);
      const mesh = createUrnMesh(u.kind);
      mesh.position.set(u.x, y, u.z);
      this.worldGroup.add(mesh);
      this.urns.push({ id: u.id, x: u.x, y, z: u.z, kind: u.kind, mesh, broken: false });
    }

    // 7. Enemies & World Bosses
    for (const eDef of OPEN_WORLD_ENEMIES) {
      const rig = createEnemyRig(eDef.kind);
      const y = eDef.regionId === 'rift' ? 16.0 : terrainHeightAt(eDef.x, eDef.z);
      rig.root.position.set(eDef.x, y, eDef.z);
      this.worldGroup.add(rig.root);
      this.enemies.push({
        def: eDef,
        rig,
        x: eDef.x,
        y,
        z: eDef.z,
        vx: 0,
        vy: 0,
        vz: 0,
        hp: eDef.hp,
        maxHp: eDef.hp,
        yaw: 0,
        shielded: !!eDef.shielded,
        slowTimer: 0,
        staggerTimer: 0,
        attackTimer: 0,
        attackCooldown: 0.7,
        state: 'patrol',
        ragdollSpin: 0,
        phase: 1,
        animTime: 0,
      });
    }

    // 8. Ambient Weather System
    this.spawnWeatherSystem();

    // 9. Spawn Player on Storm-Lashed Shore
    this.px = 0;
    this.pz = 222;
    this.py = terrainHeightAt(this.px, this.pz) + 0.1;
    this.respawnPoint = { x: this.px, y: this.py, z: this.pz };
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.y = this.playerYaw;

    this.scene.background = null;
    this.scene.fog = new THREE.FogExp2(0x281318, 0.0024);
    this.pushHud(true);
  }

  private registerDynamicBody(entry: DynamicBodyEntry) {
    this.world.addBody(entry.body);
    this.dynamicGroup.add(entry.mesh);
    this.dynamicEntries.push(entry);
  }

  private spawnPhysicsPuzzles(maxAniso: number) {
    for (const p of PHYSICS_PUZZLES) {
      if (p.kind === 'gate_puzzle') {
        const bx = p.x;
        const bz = p.z;
        const by = terrainHeightAt(bx, bz) + 1.1;
        const size = 2.1;
        const blockMesh = createPushBlockMesh(size, maxAniso);
        blockMesh.position.set(bx, by, bz);
        const blockBody = new CANNON.Body({
          mass: 42,
          material: this.defaultPhysMat,
          linearDamping: 0.55,
          angularDamping: 0.85,
        });
        blockBody.addShape(new CANNON.Box(new CANNON.Vec3(size / 2, size / 2, size / 2)));
        blockBody.position.set(bx, by, bz);
        const blockEntry: DynamicBodyEntry = {
          id: `${p.id}_block`,
          kind: 'pushblock',
          body: blockBody,
          mesh: blockMesh,
          frozenInStasis: false,
          savedVel: new CANNON.Vec3(),
          savedAngVel: new CANNON.Vec3(),
          savedMass: 42,
        };
        this.registerDynamicBody(blockEntry);

        const px = p.plateX ?? bx - 8;
        const pz = p.plateZ ?? bz - 8;
        const py = terrainHeightAt(px, pz);
        const plate = createPressurePlateMesh();
        plate.group.position.set(px, py + 0.08, pz);
        this.worldGroup.add(plate.group);

        const gx = p.gateX ?? 0;
        const gz = p.gateZ ?? 114;
        const gy = terrainHeightAt(gx, gz);
        const gRot = p.gateRotY ?? 0;
        const gate = createFortressGateMesh(maxAniso);
        gate.group.position.set(gx, gy, gz);
        gate.group.rotation.y = gRot;
        this.worldGroup.add(gate.group);
        this.cameraOccluders.push(gate.group);

        const gateBody = new CANNON.Body({
          mass: 0,
          type: CANNON.Body.KINEMATIC,
          material: this.defaultPhysMat,
        });
        gateBody.addShape(new CANNON.Box(new CANNON.Vec3(3.5, 2.5, 0.5)));
        gateBody.position.set(gx, gy + 2.5, gz);
        gateBody.quaternion.setFromEuler(0, gRot, 0);
        this.world.addBody(gateBody);

        this.gatePuzzles.push({
          id: p.id,
          blockEntry,
          plateX: px,
          plateY: py,
          plateZ: pz,
          plateRing: plate.ring,
          gateX: gx,
          gateY: gy,
          gateZ: gz,
          gateRotY: gRot,
          gateGroup: gate.group,
          gateDoor: gate.door,
          gateBody,
          opened: false,
          openProgress: 0,
        });
      } else if (p.kind === 'barrel') {
        const y = terrainHeightAt(p.x, p.z) + 0.72;
        const mesh = createExplosiveBarrelMesh();
        mesh.position.set(p.x, y, p.z);
        const body = new CANNON.Body({
          mass: 16,
          material: this.defaultPhysMat,
          linearDamping: 0.35,
          angularDamping: 0.45,
        });
        body.addShape(new CANNON.Cylinder(0.54, 0.54, 1.35, 10));
        body.position.set(p.x, y, p.z);
        this.registerDynamicBody({
          id: p.id,
          kind: 'barrel',
          body,
          mesh,
          frozenInStasis: false,
          savedVel: new CANNON.Vec3(),
          savedAngVel: new CANNON.Vec3(),
          savedMass: 16,
          exploded: false,
        });
      } else if (p.kind === 'chain') {
        const baseY = p.regionId === 'rift' ? 16.0 : terrainHeightAt(p.x, p.z);
        const topY = baseY + (p.height ?? 9.5);
        // Overhead sculpted stone arch anchor post
        const beamMat = new THREE.MeshStandardMaterial({
          color: 0x3b3244,
          roughness: 0.72,
          metalness: 0.28,
        });
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.55, 0.72, topY - baseY + 1, 8),
          beamMat
        );
        post.position.set(p.x + 3.6, (topY + baseY) / 2, p.z);
        post.castShadow = true;
        const arm = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.38, 5.2, 8),
          beamMat
        );
        arm.rotation.z = Math.PI / 2;
        arm.position.set(p.x + 1.6, topY + 0.35, p.z);
        arm.castShadow = true;
        this.worldGroup.add(post, arm);

        const anchor = new CANNON.Body({ mass: 0 });
        anchor.position.set(p.x, topY, p.z);
        this.world.addBody(anchor);

        const links: DynamicBodyEntry[] = [];
        let prevBody = anchor;
        const linkCount = 5;
        const linkStep = 1.2;
        for (let i = 0; i < linkCount; i++) {
          const isLast = i === linkCount - 1;
          const ly = topY - (i + 1) * linkStep;
          const linkBody = new CANNON.Body({
            mass: isLast ? 14 : 6,
            material: this.defaultPhysMat,
            linearDamping: 0.08,
            angularDamping: 0.15,
          });
          linkBody.addShape(new CANNON.Sphere(isLast ? 0.42 : 0.22));
          linkBody.position.set(p.x, ly, p.z);
          const linkMesh = createChainLinkMesh(isLast);
          linkMesh.position.set(p.x, ly, p.z);

          const entry: DynamicBodyEntry = {
            id: `${p.id}_link_${i}`,
            kind: 'chain',
            body: linkBody,
            mesh: linkMesh,
            frozenInStasis: false,
            savedVel: new CANNON.Vec3(),
            savedAngVel: new CANNON.Vec3(),
            savedMass: isLast ? 14 : 6,
            groupId: p.id,
          };
          this.registerDynamicBody(entry);
          links.push(entry);

          const pivotA =
            i === 0 ? new CANNON.Vec3(0, 0, 0) : new CANNON.Vec3(0, -linkStep * 0.5, 0);
          const pivotB = new CANNON.Vec3(0, linkStep * 0.5, 0);
          const constraint = new CANNON.PointToPointConstraint(
            prevBody,
            pivotA,
            linkBody,
            pivotB
          );
          this.world.addConstraint(constraint);
          prevBody = linkBody;
        }
        // Subtle initial swing motion
        prevBody.velocity.set(2.2, 0, 0.8);
        this.chains.push({
          id: p.id,
          x: p.x,
          y: topY,
          z: p.z,
          links,
          grappleBody: prevBody,
        });
      } else if (p.kind === 'pillar') {
        const baseY = terrainHeightAt(p.x, p.z);
        const segH = 1.25;
        for (let i = 0; i < 5; i++) {
          const sy = baseY + segH * (i + 0.5);
          const mesh = createFracturedPillarSegmentMesh(1.4, segH, 1.4, maxAniso);
          mesh.position.set(p.x, sy, p.z);
          const body = new CANNON.Body({
            mass: 0,
            type: CANNON.Body.KINEMATIC,
            material: this.defaultPhysMat,
            linearDamping: 0.25,
            angularDamping: 0.35,
          });
          body.addShape(new CANNON.Box(new CANNON.Vec3(0.7, segH / 2, 0.7)));
          body.position.set(p.x, sy, p.z);
          this.registerDynamicBody({
            id: `${p.id}_seg_${i}`,
            kind: 'pillar',
            body,
            mesh,
            frozenInStasis: false,
            savedVel: new CANNON.Vec3(),
            savedAngVel: new CANNON.Vec3(),
            savedMass: 24,
            groupId: p.id,
            intact: true,
          });
        }
      } else if (p.kind === 'bridge') {
        // Wooden bridge planks across the Foundry lava trench (x = 115..137, z = 22, y = 11.0)
        const plankCount = 8;
        const startX = p.x - (p.span ?? 22) / 2 + 1.3;
        for (let i = 0; i < plankCount; i++) {
          const px = startX + i * 2.75;
          const py = 10.85;
          const mesh = createBridgePlankMesh(maxAniso);
          mesh.position.set(px, py, p.z);
          const body = new CANNON.Body({
            mass: 0,
            type: CANNON.Body.KINEMATIC,
            material: this.defaultPhysMat,
            linearDamping: 0.2,
          });
          body.addShape(new CANNON.Box(new CANNON.Vec3(1.3, 0.18, 2.3)));
          body.position.set(px, py, p.z);
          this.registerDynamicBody({
            id: `${p.id}_plank_${i}`,
            kind: 'plank',
            body,
            mesh,
            frozenInStasis: false,
            savedVel: new CANNON.Vec3(),
            savedAngVel: new CANNON.Vec3(),
            savedMass: 18,
            groupId: p.id,
            intact: true,
          });
        }
      }
    }
  }

  private spawnWeatherSystem() {
    for (let i = 0; i < 64; i++) {
      const mesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.055, 0),
        new THREE.MeshBasicMaterial({
          color: 0xfbbf24,
          transparent: true,
          opacity: 0.65,
        })
      );
      const ox = (Math.random() - 0.5) * 34;
      const oy = (Math.random() - 0.5) * 18;
      const oz = (Math.random() - 0.5) * 34;
      mesh.position.set(this.px + ox, this.py + oy, this.pz + oz);
      this.worldGroup.add(mesh);
      this.weatherDrops.push({
        mesh,
        ox,
        oy,
        oz,
        speed: 1.5 + Math.random() * 2.5,
        drift: Math.random() * Math.PI * 2,
      });
    }
  }

  private updateWeather(dt: number) {
    const kind = this.currentRegion.weather;
    for (const w of this.weatherDrops) {
      const mat = w.mesh.material as THREE.MeshBasicMaterial;
      if (kind === 'rain') {
        mat.color.setHex(0x93c5fd);
        w.oy -= (10 + w.speed * 2) * dt;
        w.ox -= 1.8 * dt;
        w.mesh.scale.set(0.45, 5.5, 0.45);
        if (w.oy < -6) w.oy += 18;
        if (w.ox < -17) w.ox += 34;
      } else if (kind === 'ash') {
        mat.color.setHex(w.drift > 3.1 ? 0xf97316 : 0xfbbf24);
        w.oy += w.speed * dt;
        w.ox += Math.sin(this.elapsedTotal * 1.5 + w.drift) * 0.9 * dt;
        w.mesh.scale.setScalar(1.0);
        if (w.oy > 12) w.oy -= 18;
      } else {
        mat.color.set(this.currentRegion.accentColor);
        w.oy += Math.sin(this.elapsedTotal + w.drift) * 0.6 * dt;
        w.ox += Math.cos(this.elapsedTotal * 0.8 + w.drift) * 0.5 * dt;
        w.mesh.scale.setScalar(0.9);
      }
      w.mesh.position.set(this.px + w.ox, this.py + w.oy, this.pz + w.oz);
    }
  }

  public startNewCampaign() {
    sound.unlock();
    this.enemiesSlain = 0;
    this.hp = 100;
    this.maxHp = 100;
    this.sandOrbs = 4;
    this.activeForm = 'EXILE';
    this.unlockedWeapons = ['SCIMITARS'];
    this.equippedWeapon = 'SCIMITARS';
    this.bossTriggersFired.clear();
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      // ignore
    }
    this.rebuildPlayerRig();
    this.buildOpenWorld();

    const intro = LEVEL_NARRATIVES[1]?.intro;
    if (intro?.length) {
      this.startCutscene(intro);
    } else {
      this.phase = 'PLAYING';
      this.pushHud(true);
    }
  }

  public continueOpenWorld() {
    sound.unlock();
    this.phase = 'PLAYING';
    this.pushHud(true);
  }

  public togglePause() {
    if (this.phase === 'PLAYING') {
      document.exitPointerLock?.();
      this.phase = 'PAUSED';
      this.keysDown.clear();
      this.pushHud(true);
    } else if (this.phase === 'PAUSED' || this.phase === 'MAP') {
      this.phase = 'PLAYING';
      this.pushHud(true);
    }
  }

  public toggleMap() {
    if (this.phase === 'PLAYING' || this.phase === 'PAUSED') {
      document.exitPointerLock?.();
      this.phase = 'MAP';
      this.keysDown.clear();
      this.pushHud(true);
    } else if (this.phase === 'MAP') {
      this.phase = 'PLAYING';
      this.pushHud(true);
    }
  }

  public fastTravelToShrine(shrineId: string) {
    const sh = this.shrines.find((s) => s.id === shrineId && s.discovered);
    if (!sh) return;
    sound.portalEnter();
    this.px = sh.x;
    this.pz = sh.z + 3.2;
    this.py = terrainHeightAt(this.px, this.pz) + 0.15;
    this.pvx = 0;
    this.pvy = 0;
    this.pvz = 0;
    this.grabbedChain = null;
    this.respawnPoint = { x: this.px, y: this.py, z: this.pz };
    this.hp = this.maxHp;
    this.sandOrbs = this.maxSandOrbs;
    this.phase = 'PLAYING';
    this.showBanner(`Fast Traveled · ${sh.name}`);
    this.pushHud(true);
  }

  public retryFromCheckpoint() {
    sound.unlock();
    this.hp = this.maxHp;
    this.sandOrbs = Math.max(3, this.sandOrbs);
    this.px = this.respawnPoint.x;
    this.py = this.respawnPoint.y;
    this.pz = this.respawnPoint.z;
    this.pvx = 0;
    this.pvy = 0;
    this.pvz = 0;
    this.grabbedChain = null;
    this.wallRunning = false;
    this.invulnTimer = 1.2;
    this.recallBuffer = [];
    this.phase = 'PLAYING';
    this.pushHud(true);
  }

  public returnToTitle() {
    document.exitPointerLock?.();
    this.phase = 'TITLE';
    this.pushHud(true);
  }

  public selectForm(form: FormId) {
    if (this.activeForm === form) return;
    this.activeForm = form;
    this.rebuildPlayerRig();
    sound.formShift(form);
    const col =
      form === 'WRAITH' ? 0xf97316 : form === 'ASCETIC' ? 0x8b5cf6 : 0x94a3b8;
    this.spawnBurst(this.px, this.py + 1.0, this.pz, 14, col);
    this.showBanner(
      form === 'WRAITH'
        ? 'Sand Wraith Form · +50% Damage & Shadow Dash'
        : form === 'ASCETIC'
        ? 'Iron Ascetic Form · Armor Breaker & Stagger Immune'
        : 'Exile Form · Agile Wall-Runner'
    );
    this.pushHud(true);
  }

  public cycleWeapon() {
    if (this.unlockedWeapons.length <= 1) return;
    const idx = this.unlockedWeapons.indexOf(this.equippedWeapon);
    const next = this.unlockedWeapons[(idx + 1) % this.unlockedWeapons.length];
    this.selectWeapon(next);
  }

  public selectWeapon(weapon: WeaponId) {
    if (!this.unlockedWeapons.includes(weapon)) return;
    if (this.equippedWeapon === weapon) return;
    this.equippedWeapon = weapon;
    this.rebuildPlayerRig();
    sound.weaponSwap();
    this.pushHud(true);
  }

  private rebuildPlayerRig() {
    const prevPos = this.playerRig.root.position.clone();
    const prevRot = this.playerRig.root.rotation.y;
    this.scene.remove(this.playerRig.root);
    this.scene.remove(this.playerRig.trailMesh);
    this.playerRig.dispose();

    this.playerRig = new PrinceRig(this.activeForm, this.equippedWeapon);
    this.playerRig.root.position.copy(prevPos);
    this.playerRig.root.rotation.y = prevRot;
    this.scene.add(this.playerRig.root);
    this.scene.add(this.playerRig.trailMesh);
  }

  private startCutscene(lines: DialogueLine[], onComplete?: () => void) {
    if (!lines.length) {
      if (onComplete) onComplete();
      else {
        this.phase = 'PLAYING';
        this.pushHud(true);
      }
      return;
    }
    document.exitPointerLock?.();
    this.phase = 'CUTSCENE';
    this.cutsceneQueue = lines;
    this.cutsceneIndex = 0;
    this.cutsceneOnComplete = onComplete ?? null;
    this.keysDown.clear();
    this.keysJustPressed.clear();
    this.pvx = 0;
    this.pvz = 0;
    this.attackTimer = 0;
    this.rollTimer = 0;
    this.dashTimer = 0;
    this.playCueForLine(lines[0]);
    this.pushHud(true);
  }

  private playCueForLine(line: DialogueLine) {
    if (line.cue === 'riser') sound.cutsceneRiser();
    else if (line.cue === 'impact') sound.dramaticImpact();
    else if (line.cue === 'chime') sound.checkpoint();
  }

  public advanceCutscene() {
    if (this.phase !== 'CUTSCENE') return;
    this.cutsceneIndex += 1;
    if (this.cutsceneIndex >= this.cutsceneQueue.length) {
      this.finishCutscene();
    } else {
      this.playCueForLine(this.cutsceneQueue[this.cutsceneIndex]);
      this.pushHud(true);
    }
  }

  public skipCutscene() {
    if (this.phase !== 'CUTSCENE') return;
    this.finishCutscene();
  }

  private finishCutscene() {
    this.cutsceneQueue = [];
    this.cutsceneIndex = 0;
    const cb = this.cutsceneOnComplete;
    this.cutsceneOnComplete = null;
    this.phase = 'PLAYING';
    if (cb) cb();
    this.pushHud(true);
  }

  public handleKeyDown(code: string) {
    if (!this.keysDown.has(code)) {
      this.keysJustPressed.add(code);
    }
    this.keysDown.add(code);

    if (this.phase === 'CUTSCENE') {
      if (code === 'Escape') this.skipCutscene();
      return;
    }

    if (code === 'KeyM') {
      if (this.phase === 'PLAYING' || this.phase === 'PAUSED' || this.phase === 'MAP') {
        this.toggleMap();
      }
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.phase === 'PLAYING' || this.phase === 'PAUSED' || this.phase === 'MAP') {
        this.togglePause();
      }
      return;
    }

    if (this.phase !== 'PLAYING') return;

    if (code === 'Digit1') this.selectForm('EXILE');
    else if (code === 'Digit2') this.selectForm('WRAITH');
    else if (code === 'Digit3') this.selectForm('ASCETIC');
    else if (code === 'KeyQ') this.cycleWeapon();
    else if (code === 'KeyJ') this.triggerPlayerAttack();
  }

  public handleKeyUp(code: string) {
    this.keysDown.delete(code);
  }

  private isDown(codes: string[]): boolean {
    return codes.some((c) => this.keysDown.has(c));
  }

  private wasPressed(codes: string[]): boolean {
    return codes.some((c) => this.keysJustPressed.has(c));
  }

  private showBanner(msg: string) {
    this.bannerMessage = msg;
    this.bannerTimer = 2.8;
  }

  private saveProgress() {
    try {
      const data = {
        shrines: this.shrines.filter((s) => s.discovered).map((s) => s.id),
        weapons: this.unlockedWeapons,
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch {
      // ignore
    }
  }

  private tick = () => {
    if (this.destroyed) return;
    const now = performance.now();
    const dt = Math.min(0.035, Math.max(0.001, (now - this.lastTickTime) / 1000));
    this.lastTickTime = now;
    this.elapsedTotal += dt;

    if (this.bannerTimer > 0) {
      this.bannerTimer = Math.max(0, this.bannerTimer - dt);
      if (this.bannerTimer === 0) this.bannerMessage = null;
    }

    // Animate gears, shrines, altars, ocean waves, molten waterfalls, torches, and sky dome
    for (const g of this.rotatingGears) {
      g.rotation.z += dt * (g.userData.rotSpeed || 0.4);
    }
    for (const sh of this.shrines) {
      sh.crystal.rotation.y += dt * 1.8;
      sh.crystal.position.y = 1.9 + Math.sin(this.elapsedTotal * 2.8) * 0.14;
    }
    for (const alt of this.weaponAltars) {
      alt.orb.rotation.y += dt * 2.2;
      alt.orb.position.y = 1.85 + Math.sin(this.elapsedTotal * 3.1) * 0.12;
    }
    if (this.oceanUniforms) {
      this.oceanUniforms.uTime.value = this.elapsedTotal;
    }
    if (this.lavaMesh) {
      const mat = this.lavaMesh.material as THREE.MeshStandardMaterial;
      if (mat.map) mat.map.offset.y = (this.elapsedTotal * 0.08) % 1;
    }
    for (const wf of this.waterfallMeshes) {
      const mat = wf.material as THREE.MeshStandardMaterial;
      if (mat.map) mat.map.offset.y = (this.elapsedTotal * -0.75) % 1;
    }
    if (this.worldScenery) {
      const skyCenterX = this.phase === 'TITLE' ? 0 : this.px;
      const skyCenterZ = this.phase === 'TITLE' ? 210 : this.pz;
      this.worldScenery.update(dt, this.elapsedTotal, skyCenterX, skyCenterZ);
    }
    this.updatePooledTorchLights();

    if (this.phase === 'PLAYING') {
      this.updatePlaying(dt);
    } else if (this.phase === 'CUTSCENE') {
      this.updateParticles(dt);
      this.updateWeather(dt);
      this.updateCutsceneCameraAndRig(dt);
    } else {
      this.updateWeather(dt);
      if (this.phase === 'TITLE') {
        const orbit = this.elapsedTotal * 0.16;
        this.camera.position.set(
          Math.sin(orbit) * 26,
          12.5,
          210 + Math.cos(orbit) * 26
        );
        this.camera.lookAt(-4, 4, 210);
      }
    }

    this.keysJustPressed.clear();
    if (this.composer && !this.isSoftwareGl) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.destroyed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateCutsceneCameraAndRig(dt: number) {
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.playerRig.root.visible = true;
    this.playerRig.updateAnimation(
      {
        vx: 0,
        vy: 0,
        grounded: true,
        facing: 1,
        wallRunning: false,
        rolling: false,
        swinging: false,
        swingAngle: 0,
        attacking: false,
        attackProgress: 0,
        comboStep: 0,
        cutscenePose: true,
      },
      dt,
      this.elapsedTotal
    );

    const line = this.cutsceneQueue[this.cutsceneIndex];
    if (!line) return;

    const fwdX = Math.cos(this.playerYaw);
    const fwdZ = -Math.sin(this.playerYaw);
    let camX = this.px + fwdX * 3.0;
    let camY = this.py + 1.8;
    let camZ = this.pz + fwdZ * 3.0;
    let lookX = this.px;
    let lookY = this.py + 1.5;
    let lookZ = this.pz;

    if (line.camera === 'prince_closeup') {
      this.playerRig.getFaceWorldPosition(_facePos);
      camX = _facePos.x + fwdX * 2.4 + -fwdZ * 0.9;
      camY = _facePos.y + 0.18;
      camZ = _facePos.z + fwdZ * 2.4 + fwdX * 0.9;
      lookX = _facePos.x;
      lookY = _facePos.y - 0.04;
      lookZ = _facePos.z;
    } else if (line.camera === 'boss_closeup') {
      const boss =
        this.enemies.find(
          (e) =>
            e.def.isBoss &&
            e.state !== 'dead' &&
            Math.hypot(e.x - this.px, e.z - this.pz) < 42
        ) || this.enemies.find((e) => e.def.kind === 'colossus');
      if (boss) {
        const yOff = boss.def.kind === 'colossus' ? 3.2 : 2.1;
        const bxFwd = Math.cos(boss.yaw);
        const bzFwd = -Math.sin(boss.yaw);
        camX = boss.x + bxFwd * 4.2;
        camY = boss.y + yOff + 0.4;
        camZ = boss.z + bzFwd * 4.2;
        lookX = boss.x;
        lookY = boss.y + yOff;
        lookZ = boss.z;
      }
    } else if (line.camera === 'wide') {
      camX = this.px - Math.sin(this.camYaw) * 16;
      camY = this.py + 10;
      camZ = this.pz - Math.cos(this.camYaw) * 16;
      lookX = this.px;
      lookY = this.py + 3.0;
      lookZ = this.pz;
    }

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, camX, 5.2, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, camY, 5.2, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, camZ, 5.2, dt);
    _lookTarget.set(lookX, lookY, lookZ);
    this.camera.lookAt(_lookTarget);
  }

  private updatePlaying(dt: number) {
    this.animTime += dt;

    // Update current biome & smooth fog/sky transitions
    const reg = getRegionAt(this.px, this.pz);
    if (reg.id !== this.currentRegion.id) {
      this.currentRegion = reg;
      this.showBanner(`${reg.name} · ${reg.subtitle}`);
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      _fogColorTarget.set(this.currentRegion.fogColor);
      _skyColorTarget.setHex(0x2d1419);
      _fogColorTarget.lerp(_skyColorTarget, 0.45);
      this.scene.fog.color.lerp(_fogColorTarget, dt * 1.8);
    }

    // Cooldowns
    for (const k of ['RECALL', 'STASIS', 'SAND_STRIKE', 'ASTRAL_CLONE'] as PowerId[]) {
      if (this.powerCooldowns[k] > 0) {
        this.powerCooldowns[k] = Math.max(0, this.powerCooldowns[k] - dt);
      }
    }

    // Chronos Stasis Dome & Physics Freeze/Restore
    if (this.stasisTimer > 0) {
      this.stasisTimer = Math.max(0, this.stasisTimer - dt);
      this.stasisDomeMesh.visible = true;
      this.stasisDomeMesh.position.set(this.px, this.py + 1.0, this.pz);
      this.stasisDomeMesh.rotation.y += dt * 0.9;
      if (this.stasisTimer === 0) {
        this.releaseStasisOnBodies();
      }
    } else {
      this.stasisDomeMesh.visible = false;
    }

    const worldDt = this.stasisTimer > 0 ? dt * 0.2 : dt;

    // 1. Recall Power (Hold R)
    const recallHeld = this.isDown(['KeyR']);
    if (recallHeld && this.recallBuffer.length > 2) {
      if (!this.recalling) {
        if (this.sandOrbs >= 1) {
          this.sandOrbs -= 1;
          this.recalling = true;
          sound.recallPulse();
        }
      }
      if (this.recalling) {
        const snap = this.recallBuffer.pop() || this.recallBuffer[0];
        if (this.recallBuffer.length > 1) this.recallBuffer.pop();
        if (snap) {
          this.px = snap.x;
          this.py = snap.y;
          this.pz = snap.z;
          this.pvx = snap.vx;
          this.pvy = snap.vy;
          this.pvz = snap.vz;
          this.hp = Math.max(this.hp, snap.hp);
          this.playerYaw = snap.playerYaw;
          this.grabbedChain = null;
          this.wallRunning = false;
          // Rewind recorded dynamic physics objects
          for (const bSnap of snap.bodies) {
            const entry = this.dynamicEntries.find((d) => d.id === bSnap.id);
            if (entry && !entry.frozenInStasis) {
              entry.body.wakeUp();
              entry.body.position.set(bSnap.px, bSnap.py, bSnap.pz);
              entry.body.quaternion.set(bSnap.qx, bSnap.qy, bSnap.qz, bSnap.qw);
              entry.body.velocity.set(bSnap.vx, bSnap.vy, bSnap.vz);
            }
          }
          if (Math.random() < 0.4) {
            this.spawnBurst(this.px, this.py + 1, this.pz, 2, 0x38bdf8);
          }
        }
        if (this.recallBuffer.length <= 1) {
          this.recalling = false;
        }
        this.syncPhysicsToMeshes();
        this.updateOrbitCameraAndRig(dt);
        this.updateWeather(dt);
        this.pushHud(false);
        return;
      }
    } else {
      this.recalling = false;
      this.recallSampleAcc += dt;
      if (this.recallSampleAcc >= 1 / 45) {
        this.recallSampleAcc = 0;
        const bodySnaps: BodyRecallSnap[] = [];
        for (const entry of this.dynamicEntries) {
          if (entry.kind === 'debris') continue;
          const dx = entry.body.position.x - this.px;
          const dz = entry.body.position.z - this.pz;
          if (dx * dx + dz * dz < 45 * 45) {
            bodySnaps.push({
              id: entry.id,
              px: entry.body.position.x,
              py: entry.body.position.y,
              pz: entry.body.position.z,
              qx: entry.body.quaternion.x,
              qy: entry.body.quaternion.y,
              qz: entry.body.quaternion.z,
              qw: entry.body.quaternion.w,
              vx: entry.body.velocity.x,
              vy: entry.body.velocity.y,
              vz: entry.body.velocity.z,
            });
          }
        }
        this.recallBuffer.push({
          x: this.px,
          y: this.py,
          z: this.pz,
          vx: this.pvx,
          vy: this.pvy,
          vz: this.pvz,
          hp: this.hp,
          playerYaw: this.playerYaw,
          bodies: bodySnaps,
        });
        if (this.recallBuffer.length > 200) this.recallBuffer.shift();
      }
    }

    // 2. Time Powers (E, F, C)
    if (this.wasPressed(['KeyE']) && this.powerCooldowns.STASIS <= 0 && this.sandOrbs >= 2) {
      this.sandOrbs -= 2;
      this.stasisTimer = 5.0;
      this.powerCooldowns.STASIS = 10.0;
      sound.stasisDome();
      this.applyStasisToBodies();
      this.showBanner('Chronos Stasis · Physics & Foes Frozen');
    }

    if (
      this.wasPressed(['KeyF']) &&
      this.powerCooldowns.SAND_STRIKE <= 0 &&
      this.sandOrbs >= 1
    ) {
      this.sandOrbs -= 1;
      this.powerCooldowns.SAND_STRIKE = 5.0;
      sound.sandStrike();
      const fx = Math.cos(this.playerYaw);
      const fz = -Math.sin(this.playerYaw);
      this.spawnProjectile(
        this.px + fx * 1.1,
        this.py + 1.0,
        this.pz + fz * 1.1,
        fx * 20,
        0,
        fz * 20,
        52,
        true,
        true,
        0xfbbf24,
        1.25
      );
      this.spawnBurst(this.px + fx * 0.9, this.py + 1.0, this.pz + fz * 0.9, 14, 0xfbbf24);
    }

    if (
      this.wasPressed(['KeyC']) &&
      this.powerCooldowns.ASTRAL_CLONE <= 0 &&
      this.sandOrbs >= 2
    ) {
      this.sandOrbs -= 2;
      this.powerCooldowns.ASTRAL_CLONE = 12.0;
      this.spawnAstralClone();
      sound.cloneSpawn();
    }

    if (this.cloneState.active && this.cloneRig) {
      this.cloneState.timer -= dt;
      this.cloneRig.root.rotation.y += dt * 1.4;
      this.cloneRig.updateAnimation(
        {
          vx: 0,
          vy: 0,
          grounded: true,
          facing: 1,
          wallRunning: false,
          rolling: false,
          swinging: false,
          swingAngle: 0,
          attacking: false,
          attackProgress: 0,
          comboStep: 0,
          cutscenePose: true,
        },
        dt,
        this.elapsedTotal
      );
      if (this.cloneState.timer <= 0) {
        this.detonateAstralClone();
      }
    }

    // 3. Sand Wraith passive drain
    if (this.activeForm === 'WRAITH') {
      this.hp = Math.max(5, this.hp - 1.5 * dt);
      if (Math.random() < 0.22) {
        this.spawnBurst(
          this.px + (Math.random() - 0.5) * 0.6,
          this.py + 1.0,
          this.pz + (Math.random() - 0.5) * 0.6,
          1,
          0xf97316
        );
      }
    }

    // 4. Arrow-Key Orbit Camera Rotation Fallback
    const rotYaw =
      (this.isDown(['ArrowLeft']) ? 1 : 0) - (this.isDown(['ArrowRight']) ? 1 : 0);
    const rotPitch =
      (this.isDown(['ArrowDown']) ? 1 : 0) - (this.isDown(['ArrowUp']) ? 1 : 0);
    if (rotYaw !== 0) this.camYaw += rotYaw * 2.2 * dt;
    if (rotPitch !== 0) {
      this.camPitch = THREE.MathUtils.clamp(
        this.camPitch + rotPitch * 1.6 * dt,
        -0.32,
        1.15
      );
    }

    // 5. Distance-Culled Physics Step (120-unit active bubble)
    this.stepPhysicsWorld(dt);
    this.updateGatePuzzles(dt);
    this.updatePlayer3D(dt);
    this.updateEnemies3D(worldDt);
    this.updateProjectiles3D(worldDt);
    this.updateParticles(dt);
    this.updateWeather(dt);
    this.checkOpenWorldInteractions();
    this.updateQuestWaypoint();
    this.updateOrbitCameraAndRig(dt);

    if (this.elapsedTotal - this.lastHudPush > 0.05) {
      this.pushHud(false);
    }
  }

  private applyStasisToBodies() {
    for (const entry of this.dynamicEntries) {
      if (entry.intact) continue; // intact pillars/bridges stay kinematic until shattered
      const d = Math.hypot(
        entry.body.position.x - this.px,
        entry.body.position.y - this.py,
        entry.body.position.z - this.pz
      );
      if (d <= 16.5 && !entry.frozenInStasis) {
        entry.frozenInStasis = true;
        entry.savedVel.copy(entry.body.velocity);
        entry.savedAngVel.copy(entry.body.angularVelocity);
        entry.body.velocity.setZero();
        entry.body.angularVelocity.setZero();
        entry.body.type = CANNON.Body.KINEMATIC;
        entry.body.mass = 0;
        entry.body.updateMassProperties();
      }
    }
  }

  private releaseStasisOnBodies() {
    for (const entry of this.dynamicEntries) {
      if (entry.frozenInStasis) {
        entry.frozenInStasis = false;
        entry.body.type = CANNON.Body.DYNAMIC;
        entry.body.mass = entry.savedMass;
        entry.body.updateMassProperties();
        entry.body.wakeUp();
        entry.body.velocity.copy(entry.savedVel);
        entry.body.angularVelocity.copy(entry.savedAngVel);
      }
    }
  }

  private stepPhysicsWorld(dt: number) {
    // 120-unit active radius culling for physics bodies
    for (let i = this.dynamicEntries.length - 1; i >= 0; i--) {
      const entry = this.dynamicEntries[i];
      if (entry.life !== undefined) {
        entry.life -= dt;
        if (entry.life <= 0) {
          this.world.removeBody(entry.body);
          this.dynamicGroup.remove(entry.mesh);
          disposeObject3D(entry.mesh);
          this.dynamicEntries.splice(i, 1);
          continue;
        }
      }
      const dx = entry.body.position.x - this.px;
      const dz = entry.body.position.z - this.pz;
      if (dx * dx + dz * dz > ACTIVE_RADIUS * ACTIVE_RADIUS) {
        entry.body.sleep();
      }
    }

    this.world.step(1 / 60, dt, 3);
    this.syncPhysicsToMeshes();
  }

  private syncPhysicsToMeshes() {
    for (const entry of this.dynamicEntries) {
      entry.mesh.position.set(
        entry.body.position.x,
        entry.body.position.y,
        entry.body.position.z
      );
      entry.mesh.quaternion.set(
        entry.body.quaternion.x,
        entry.body.quaternion.y,
        entry.body.quaternion.z,
        entry.body.quaternion.w
      );
    }
  }

  private updateGatePuzzles(dt: number) {
    for (const gp of this.gatePuzzles) {
      const bx = gp.blockEntry.body.position.x;
      const bz = gp.blockEntry.body.position.z;
      const onPlate = Math.hypot(bx - gp.plateX, bz - gp.plateZ) < 2.25;
      if (onPlate && !gp.opened) {
        gp.opened = true;
        sound.parry();
        this.showBanner('Pressure Plate Depressed · Fortress Gate Unsealed!');
        this.spawnBurst(gp.gateX, gp.gateY + 2.5, gp.gateZ, 18, 0xfbbf24);
      }

      const ringMat = gp.plateRing.material as THREE.MeshBasicMaterial;
      ringMat.color.setHex(gp.opened ? 0xfbbf24 : 0x38bdf8);

      const targetProg = gp.opened ? 1 : 0;
      gp.openProgress = THREE.MathUtils.damp(gp.openProgress, targetProg, 4.5, dt);
      const liftY = gp.openProgress * 5.2;
      gp.gateDoor.position.y = 2.5 + liftY;
      gp.gateBody.position.y = gp.gateY + 2.5 + liftY;
    }
  }

  private triggerPlayerAttack() {
    if (this.phase !== 'PLAYING' || this.attackTimer > 0) return;
    const atkSpd = this.activeForm === 'WRAITH' ? 1.45 : 1.0;
    const baseDur =
      this.equippedWeapon === 'GREATSWORD'
        ? 0.4
        : this.equippedWeapon === 'CHRONO_DAGGERS'
        ? 0.17
        : this.equippedWeapon === 'WHIP_BLADE'
        ? 0.28
        : 0.24;
    this.attackDuration = baseDur / atkSpd;
    this.attackTimer = this.attackDuration;
    this.comboStep = (this.comboStep + 1) % 4;
    this.comboResetTimer = 0.7;
    this.attackHitIds.clear();
    sound.slash(this.equippedWeapon === 'GREATSWORD');

    // Orient toward camera forward when attacking from idle
    const camFwdX = -Math.sin(this.camYaw);
    const camFwdZ = -Math.cos(this.camYaw);
    if (!this.isDown(['KeyW', 'KeyA', 'KeyS', 'KeyD'])) {
      this.playerYaw = Math.atan2(-camFwdZ, camFwdX);
    }

    if (this.activeForm === 'ASCETIC' && !this.grounded) {
      this.slamPending = true;
      this.pvy = Math.min(this.pvy, -14);
    }
  }

  private getSurfaceHeightAt(x: number, z: number, curY: number): number {
    let h = terrainHeightAt(x, z);

    // Abyssal Rift stone bridge (0, 15.5, -28, size 10x1x36)
    if (Math.abs(x) <= 5.0 && z >= -46 && z <= -10 && curY >= 14.5) {
      h = Math.max(h, 16.0);
    }

    // Dynamic & Intact walkable physics surfaces (planks, pushblocks, frozen pillars)
    for (const entry of this.dynamicEntries) {
      if (entry.kind === 'plank') {
        const bx = entry.body.position.x;
        const by = entry.body.position.y;
        const bz = entry.body.position.z;
        if (
          Math.abs(x - bx) <= 1.45 &&
          Math.abs(z - bz) <= 2.4 &&
          curY >= by - 0.35
        ) {
          h = Math.max(h, by + 0.18);
        }
      } else if (entry.kind === 'pushblock') {
        const bx = entry.body.position.x;
        const by = entry.body.position.y;
        const bz = entry.body.position.z;
        if (
          Math.abs(x - bx) <= 1.2 &&
          Math.abs(z - bz) <= 1.2 &&
          curY >= by + 0.45
        ) {
          h = Math.max(h, by + 1.05);
        }
      } else if (entry.kind === 'chain' && entry.frozenInStasis) {
        const bx = entry.body.position.x;
        const by = entry.body.position.y;
        const bz = entry.body.position.z;
        if (Math.hypot(x - bx, z - bz) <= 0.85 && curY >= by - 0.1) {
          h = Math.max(h, by + 0.45);
        }
      }
    }

    return h;
  }

  private updatePlayer3D(dt: number) {
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.coyoteTimer > 0) this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    if (this.jumpBuffer > 0) this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    if (this.comboResetTimer > 0) {
      this.comboResetTimer = Math.max(0, this.comboResetTimer - dt);
      if (this.comboResetTimer === 0) this.comboStep = 0;
    }

    const fwdInput = (this.isDown(['KeyW']) ? 1 : 0) - (this.isDown(['KeyS']) ? 1 : 0);
    const sideInput = (this.isDown(['KeyD']) ? 1 : 0) - (this.isDown(['KeyA']) ? 1 : 0);
    const jumpPressed = this.wasPressed(['Space']);
    const dodgePressed = this.wasPressed(['ShiftLeft', 'ShiftRight']);

    if (jumpPressed) this.jumpBuffer = 0.15;

    // Camera-relative world movement direction
    const camFwdX = -Math.sin(this.camYaw);
    const camFwdZ = -Math.cos(this.camYaw);
    const camRightX = Math.cos(this.camYaw);
    const camRightZ = -Math.sin(this.camYaw);

    let dirX = camFwdX * fwdInput + camRightX * sideInput;
    let dirZ = camFwdZ * fwdInput + camRightZ * sideInput;
    const dirLen = Math.hypot(dirX, dirZ);
    if (dirLen > 0.01) {
      dirX /= dirLen;
      dirZ /= dirLen;
    }

    // Swinging on a cannon-es PointToPointConstraint chain
    if (this.grabbedChain) {
      const gBody = this.grabbedChain.grappleBody;
      gBody.wakeUp();
      if (dirLen > 0.01) {
        gBody.applyForce(
          new CANNON.Vec3(dirX * 360, 0, dirZ * 360),
          new CANNON.Vec3(0, 0, 0)
        );
        this.playerYaw = Math.atan2(-dirZ, dirX);
      }
      this.px = gBody.position.x;
      this.py = gBody.position.y - 1.55;
      this.pz = gBody.position.z;
      this.pvx = gBody.velocity.x;
      this.pvy = gBody.velocity.y;
      this.pvz = gBody.velocity.z;

      if (this.jumpBuffer > 0) {
        this.jumpBuffer = 0;
        const launchBoostX =
          dirLen > 0.01 ? dirX * 9.5 : Math.cos(this.playerYaw) * 8.5;
        const launchBoostZ =
          dirLen > 0.01 ? dirZ * 9.5 : -Math.sin(this.playerYaw) * 8.5;
        this.pvx = gBody.velocity.x * 1.15 + launchBoostX;
        this.pvz = gBody.velocity.z * 1.15 + launchBoostZ;
        this.pvy = 11.8;
        this.grabbedChain = null;
        sound.jump();
      }
      return;
    }

    // Dodge / Wraith Shadow-Dash
    if (dodgePressed && this.dashTimer <= 0 && this.rollTimer <= 0) {
      const dX = dirLen > 0.01 ? dirX : Math.cos(this.playerYaw);
      const dZ = dirLen > 0.01 ? dirZ : -Math.sin(this.playerYaw);
      this.playerYaw = Math.atan2(-dZ, dX);
      if (this.activeForm === 'WRAITH') {
        this.dashTimer = 0.2;
        this.invulnTimer = Math.max(this.invulnTimer, 0.28);
        this.pvx = dX * 22;
        this.pvz = dZ * 22;
        this.pvy = 0;
        sound.dash();
        this.spawnBurst(this.px, this.py + 0.9, this.pz, 12, 0xf97316);
      } else {
        this.rollTimer = 0.34;
        this.invulnTimer = Math.max(this.invulnTimer, 0.32);
        const rollSpd = this.activeForm === 'ASCETIC' ? 10 : 13.5;
        this.pvx = dX * rollSpd;
        this.pvz = dZ * rollSpd;
        sound.dash();
      }
    }

    if (this.dashTimer > 0) {
      this.dashTimer = Math.max(0, this.dashTimer - dt);
      this.px += this.pvx * dt;
      this.pz += this.pvz * dt;
      return;
    }

    if (this.rollTimer > 0) {
      this.rollTimer = Math.max(0, this.rollTimer - dt);
    }

    // Combat Swing Resolution
    if (this.attackTimer > 0) {
      this.attackTimer = Math.max(0, this.attackTimer - dt);
      this.resolvePlayerAttack3D();
    }

    // Horizontal Velocity Steering
    const maxSpeed =
      this.activeForm === 'WRAITH'
        ? 10.2
        : this.activeForm === 'ASCETIC'
        ? 7.8
        : 9.4;

    if (this.rollTimer <= 0) {
      if (dirLen > 0.01) {
        const targetYaw = Math.atan2(-dirZ, dirX);
        // Shortest-angle angular damp
        let diff = targetYaw - this.playerYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.playerYaw += diff * Math.min(1, 14 * dt);

        const accel = this.grounded ? 52 : 30;
        this.pvx += dirX * accel * dt;
        this.pvz += dirZ * accel * dt;
        const hSpd = Math.hypot(this.pvx, this.pvz);
        if (hSpd > maxSpeed) {
          this.pvx = (this.pvx / hSpd) * maxSpeed;
          this.pvz = (this.pvz / hSpd) * maxSpeed;
        }
      } else {
        const decel = this.grounded ? 42 : 10;
        const hSpd = Math.hypot(this.pvx, this.pvz);
        if (hSpd <= decel * dt) {
          this.pvx = 0;
          this.pvz = 0;
        } else {
          this.pvx -= (this.pvx / hSpd) * decel * dt;
          this.pvz -= (this.pvz / hSpd) * decel * dt;
        }
      }
    }

    // Wall-run along steep cliff edges or fortress walls when airborne
    this.wallRunning = false;
    if (!this.grounded && dirLen > 0.01 && this.activeForm !== 'ASCETIC') {
      const perpX = -dirZ;
      const perpZ = dirX;
      const steepLeft = terrainHeightAt(this.px + perpX * 1.4, this.pz + perpZ * 1.4) - this.py > 1.7;
      const steepRight = terrainHeightAt(this.px - perpX * 1.4, this.pz - perpZ * 1.4) - this.py > 1.7;
      if ((steepLeft || steepRight) && this.wallRunTimer < 1.35) {
        this.wallRunning = true;
        this.wallRunTimer += dt;
        this.pvy = Math.max(this.pvy, 1.3);
      }
    }

    // Chain Grapple Check (press Space near bottom link)
    this.nearbyHint = null;
    for (const ch of this.chains) {
      const gx = ch.grappleBody.position.x;
      const gy = ch.grappleBody.position.y;
      const gz = ch.grappleBody.position.z;
      const distToHook = Math.hypot(this.px - gx, this.py + 1.2 - gy, this.pz - gz);
      if (distToHook < 2.8) {
        this.nearbyHint = 'Press [Space] to Grab Physics Chain';
        if (!this.grounded && this.jumpBuffer > 0) {
          this.jumpBuffer = 0;
          this.grabbedChain = ch;
          ch.grappleBody.wakeUp();
          ch.grappleBody.applyImpulse(
            new CANNON.Vec3(this.pvx * 8, 0, this.pvz * 8),
            new CANNON.Vec3(0, 0, 0)
          );
          return;
        }
      }
    }

    // Jump (Ground, Coyote, or Wall-Run)
    if (
      this.jumpBuffer > 0 &&
      (this.grounded || this.coyoteTimer > 0 || this.wallRunning)
    ) {
      this.pvy = 12.2;
      this.grounded = false;
      this.coyoteTimer = 0;
      this.jumpBuffer = 0;
      this.wallRunning = false;
      sound.jump();
    }

    if (!this.wallRunning) {
      this.pvy = Math.max(-28, this.pvy - 28 * dt);
    }

    // Integrate 3D position & clamp inside 600x600 island perimeter
    this.px = THREE.MathUtils.clamp(this.px + this.pvx * dt, -280, 280);
    this.pz = THREE.MathUtils.clamp(this.pz + this.pvz * dt, -280, 280);
    this.py += this.pvy * dt;

    // Pushable Stone Blocks & Closed Fortress Gates Collision
    for (const entry of this.dynamicEntries) {
      if (entry.kind === 'pushblock' && !entry.frozenInStasis) {
        const bx = entry.body.position.x;
        const by = entry.body.position.y;
        const bz = entry.body.position.z;
        const dx = this.px - bx;
        const dz = this.pz - bz;
        if (Math.abs(this.py + 0.5 - by) < 1.25 && Math.abs(dx) < 1.55 && Math.abs(dz) < 1.55) {
          entry.body.wakeUp();
          const pushScale = this.activeForm === 'ASCETIC' ? 1.3 : 1.0;
          entry.body.velocity.x = this.pvx * 0.9 * pushScale;
          entry.body.velocity.z = this.pvz * 0.9 * pushScale;
          if (Math.abs(dx) > Math.abs(dz)) {
            this.px = bx + Math.sign(dx || 1) * 1.56;
          } else {
            this.pz = bz + Math.sign(dz || 1) * 1.56;
          }
          this.nearbyHint = 'Pushing Heavy Stone Block toward Pressure Plate';
        }
      }
    }

    for (const gp of this.gatePuzzles) {
      if (gp.openProgress < 0.72) {
        const dx = this.px - gp.gateX;
        const dz = this.pz - gp.gateZ;
        // Local transform into gate space
        const cos = Math.cos(-gp.gateRotY);
        const sin = Math.sin(-gp.gateRotY);
        const lx = dx * cos - dz * sin;
        const lz = dx * sin + dz * cos;
        if (Math.abs(lx) < 3.6 && Math.abs(lz) < 0.95 && this.py < gp.gateY + 4.8) {
          const pushZ = Math.sign(lz || 1) * 0.98 - lz;
          const wCos = Math.cos(gp.gateRotY);
          const wSin = Math.sin(gp.gateRotY);
          this.px += -pushZ * wSin;
          this.pz += pushZ * wCos;
          this.nearbyHint = 'Gate Sealed · Push Stone Block onto Pressure Plate';
        }
      }
    }

    // Ground & Slope Check
    const surfaceY = this.getSurfaceHeightAt(this.px, this.pz, this.py);
    const wasGrounded = this.grounded;
    if (this.py <= surfaceY + 0.08 && this.pvy <= 0) {
      this.py = surfaceY;
      this.pvy = 0;
      this.grounded = true;
      this.coyoteTimer = 0.14;
      this.wallRunTimer = 0;
      if (!wasGrounded) {
        sound.land();
        if (this.slamPending && this.activeForm === 'ASCETIC') {
          this.slamPending = false;
          this.triggerAsceticSlam();
        }
      }
    } else {
      this.grounded = false;
    }

    if (this.grounded && Math.hypot(this.pvx, this.pvz) > 1.8) {
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        sound.step();
        this.stepTimer = 0.25;
      }
    }

    // Environmental Hazards: Deep Ocean or Eastern Caldera Lava
    if (this.py < 0.15) {
      this.damagePlayer(35, 'Swept Beneath the Asuran Tides', 0, 0, true);
      if (this.phase === 'PLAYING') {
        this.px = this.respawnPoint.x;
        this.py = this.respawnPoint.y;
        this.pz = this.respawnPoint.z;
        this.pvx = this.pvy = this.pvz = 0;
      }
    } else if (
      this.px > 113 &&
      this.px < 139 &&
      this.pz > -14 &&
      this.pz < 58 &&
      this.py < 6.6
    ) {
      this.damagePlayer(45, 'Consumed by the Molten Foundry', 0, 0, true);
      if (this.phase === 'PLAYING') {
        this.px = this.respawnPoint.x;
        this.py = this.respawnPoint.y;
        this.pz = this.respawnPoint.z;
        this.pvx = this.pvy = this.pvz = 0;
      }
    }
  }

  private triggerAsceticSlam() {
    sound.sandStrike();
    this.cameraShake = 0.42;
    this.spawnBurst(this.px, this.py + 0.3, this.pz, 22, 0x8b5cf6);
    this.shatterStructuresInRadius(this.px, this.py, this.pz, 5.0);
    for (const e of this.enemies) {
      if (e.state === 'dead' || e.def.kind === 'colossus') continue;
      const d = Math.hypot(e.x - this.px, e.z - this.pz);
      if (d <= 5.0 && Math.abs(e.y - this.py) < 3.5) {
        e.shielded = false;
        const kx = (e.x - this.px) / Math.max(0.2, d);
        const kz = (e.z - this.pz) / Math.max(0.2, d);
        this.damageEnemy(e, 48, kx * 14, kz * 14, true);
      }
    }
  }

  private shatterStructuresInRadius(x: number, y: number, z: number, radius: number) {
    const affectedGroups = new Set<string>();
    for (const entry of this.dynamicEntries) {
      if (entry.kind === 'barrel' && !entry.exploded) {
        if (
          Math.hypot(
            entry.body.position.x - x,
            entry.body.position.y - y,
            entry.body.position.z - z
          ) <= radius
        ) {
          this.detonateBarrel(entry);
        }
      } else if (
        (entry.kind === 'pillar' || entry.kind === 'plank') &&
        entry.intact
      ) {
        if (
          Math.hypot(
            entry.body.position.x - x,
            entry.body.position.y - y,
            entry.body.position.z - z
          ) <= radius + 0.8
        ) {
          if (entry.groupId && entry.kind === 'pillar') {
            affectedGroups.add(entry.groupId);
          } else {
            this.activateFracturePiece(entry, x, y, z, 11);
          }
        }
      }
    }

    if (affectedGroups.size > 0) {
      sound.dramaticImpact();
      this.cameraShake = Math.max(this.cameraShake, 0.38);
      for (const entry of this.dynamicEntries) {
        if (entry.intact && entry.groupId && affectedGroups.has(entry.groupId)) {
          this.activateFracturePiece(entry, x, y, z, 14);
        }
      }
    }
  }

  private activateFracturePiece(
    entry: DynamicBodyEntry,
    blastX: number,
    blastY: number,
    blastZ: number,
    force: number
  ) {
    entry.intact = false;
    entry.body.type = CANNON.Body.DYNAMIC;
    entry.body.mass = entry.savedMass;
    entry.body.updateMassProperties();
    entry.body.wakeUp();
    const dx = entry.body.position.x - blastX;
    const dy = entry.body.position.y - blastY + 0.5;
    const dz = entry.body.position.z - blastZ;
    const len = Math.max(0.2, Math.hypot(dx, dy, dz));
    entry.body.applyImpulse(
      new CANNON.Vec3(
        (dx / len) * force * entry.savedMass * 0.55,
        (dy / len) * force * entry.savedMass * 0.45,
        (dz / len) * force * entry.savedMass * 0.55
      ),
      new CANNON.Vec3(0.2, 0.1, -0.2)
    );
  }

  private detonateBarrel(entry: DynamicBodyEntry) {
    if (entry.exploded) return;
    entry.exploded = true;
    const bx = entry.body.position.x;
    const by = entry.body.position.y;
    const bz = entry.body.position.z;

    this.world.removeBody(entry.body);
    this.dynamicGroup.remove(entry.mesh);
    disposeObject3D(entry.mesh);

    sound.cloneBlast();
    this.cameraShake = 0.5;
    this.spawnBurst(bx, by + 0.4, bz, 28, 0xf97316);

    // Spawn flying rigid-body debris fragments
    for (let i = 0; i < 6; i++) {
      const debrisMesh = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.22, 0),
        new THREE.MeshStandardMaterial({
          color: i % 2 === 0 ? 0x7f1d1d : 0x52525b,
          emissive: 0xea580c,
          emissiveIntensity: 0.7,
        })
      );
      const a = (i / 6) * Math.PI * 2;
      const dBody = new CANNON.Body({
        mass: 4,
        material: this.defaultPhysMat,
      });
      dBody.addShape(new CANNON.Box(new CANNON.Vec3(0.18, 0.18, 0.18)));
      dBody.position.set(bx + Math.cos(a) * 0.4, by + 0.5, bz + Math.sin(a) * 0.4);
      dBody.velocity.set(Math.cos(a) * 11, 8 + Math.random() * 5, Math.sin(a) * 11);
      dBody.angularVelocity.set(6, 8, -5);
      this.registerDynamicBody({
        id: `${entry.id}_deb_${i}_${Math.random()}`,
        kind: 'debris',
        body: dBody,
        mesh: debrisMesh,
        frozenInStasis: false,
        savedVel: new CANNON.Vec3(),
        savedAngVel: new CANNON.Vec3(),
        savedMass: 4,
        life: 3.5,
      });
    }

    // Blast damage + knockback impulse on nearby enemies & destructible pillars
    this.shatterStructuresInRadius(bx, by, bz, 5.5);
    for (const e of this.enemies) {
      if (e.state === 'dead' || e.def.kind === 'colossus') continue;
      const dist = Math.hypot(e.x - bx, e.z - bz);
      if (dist <= 6.2) {
        e.shielded = false;
        const nx = (e.x - bx) / Math.max(0.2, dist);
        const nz = (e.z - bz) / Math.max(0.2, dist);
        this.damageEnemy(e, 75, nx * 16, nz * 16, true);
      }
    }
  }

  private resolvePlayerAttack3D() {
    const reach =
      this.equippedWeapon === 'WHIP_BLADE'
        ? 4.6
        : this.equippedWeapon === 'GREATSWORD'
        ? 3.4
        : 2.65;

    const dmgBase =
      this.equippedWeapon === 'GREATSWORD'
        ? 42
        : this.equippedWeapon === 'WHIP_BLADE'
        ? 25
        : this.equippedWeapon === 'CHRONO_DAGGERS'
        ? 21
        : 20;

    const formMult =
      this.activeForm === 'WRAITH'
        ? 1.5
        : this.activeForm === 'ASCETIC'
        ? 1.25
        : 1.0;

    const damage = Math.round(dmgBase * formMult);
    const fwdX = Math.cos(this.playerYaw);
    const fwdZ = -Math.sin(this.playerYaw);

    // Hit Urns
    for (const u of this.urns) {
      if (u.broken) continue;
      if (Math.hypot(u.x - this.px, u.z - this.pz) <= reach && Math.abs(u.y - this.py) < 2.2) {
        u.broken = true;
        u.mesh.visible = false;
        sound.urnBreak();
        this.spawnBurst(
          u.x,
          u.y + 0.5,
          u.z,
          14,
          u.kind === 'sand' ? 0xfbbf24 : 0xef4444
        );
        if (u.kind === 'sand') {
          this.sandOrbs = Math.min(this.maxSandOrbs, this.sandOrbs + 1.5);
        } else {
          this.hp = Math.min(this.maxHp, this.hp + 30);
        }
      }
    }

    // Smash Barrels / Destructible Pillars / Bridges on Heavy Hits or Combo Finisher
    const heavyHit =
      this.equippedWeapon === 'GREATSWORD' ||
      this.activeForm === 'ASCETIC' ||
      this.comboStep === 0;
    if (!this.attackHitIds.has('__phys_hit')) {
      this.attackHitIds.add('__phys_hit');
      const strikeX = this.px + fwdX * (reach * 0.65);
      const strikeZ = this.pz + fwdZ * (reach * 0.65);
      for (const entry of this.dynamicEntries) {
        if (entry.kind === 'pushblock' && !entry.frozenInStasis) {
          if (
            Math.hypot(entry.body.position.x - strikeX, entry.body.position.z - strikeZ) <=
            2.4
          ) {
            entry.body.wakeUp();
            entry.body.applyImpulse(
              new CANNON.Vec3(fwdX * 260, 40, fwdZ * 260),
              new CANNON.Vec3(0, 0, 0)
            );
          }
        }
      }
      if (heavyHit) {
        this.shatterStructuresInRadius(strikeX, this.py + 0.8, strikeZ, reach * 0.85);
      } else {
        // Any hit can still detonate an explosive barrel right in front
        for (const entry of this.dynamicEntries) {
          if (
            entry.kind === 'barrel' &&
            !entry.exploded &&
            Math.hypot(entry.body.position.x - strikeX, entry.body.position.z - strikeZ) <=
              2.2
          ) {
            this.detonateBarrel(entry);
          }
        }
      }
    }

    // Greatsword fiery shockwave
    if (
      this.equippedWeapon === 'GREATSWORD' &&
      !this.attackHitIds.has('__greatsword_wave') &&
      this.attackTimer < this.attackDuration * 0.7
    ) {
      this.attackHitIds.add('__greatsword_wave');
      this.spawnProjectile(
        this.px + fwdX * 1.1,
        this.py + 0.9,
        this.pz + fwdZ * 1.1,
        fwdX * 14,
        0,
        fwdZ * 14,
        26,
        true,
        true,
        0xf97316,
        0.5
      );
    }

    // Hit Enemies in 3D forward cone
    for (const e of this.enemies) {
      if (e.state === 'dead' || e.def.kind === 'colossus') continue;
      if (this.attackHitIds.has(e.def.id)) continue;

      const dx = e.x - this.px;
      const dz = e.z - this.pz;
      const dist = Math.hypot(dx, dz);
      const dot = dist > 0.05 ? (dx * fwdX + dz * fwdZ) / dist : 1;

      const anglePass = this.equippedWeapon === 'WHIP_BLADE' ? dot >= -0.2 : dot >= 0.25;
      if (dist <= reach && anglePass && Math.abs(e.y - this.py) <= 2.8) {
        this.attackHitIds.add(e.def.id);

        if (e.shielded) {
          if (
            this.activeForm === 'ASCETIC' ||
            this.equippedWeapon === 'GREATSWORD'
          ) {
            e.shielded = false;
            if (e.rig.shieldMesh) e.rig.shieldMesh.visible = false;
            sound.parry();
            this.spawnBurst(e.x, e.y + 1.1, e.z, 18, 0xfbbf24);
            this.showBanner('Armor Shattered!');
          } else {
            sound.hit(true);
            this.spawnBurst(e.x, e.y + 1.0, e.z, 10, 0xfbbf24);
            this.damageEnemy(
              e,
              Math.round(damage * 0.35),
              fwdX * 3.5,
              fwdZ * 3.5,
              false
            );
            continue;
          }
        }

        if (this.equippedWeapon === 'WHIP_BLADE' && dist > 2.2) {
          e.x -= fwdX * 1.4;
          e.z -= fwdZ * 1.4;
        } else if (this.equippedWeapon === 'CHRONO_DAGGERS') {
          e.slowTimer = 4.0;
        }

        const isFinisher = this.comboStep === 0 || this.equippedWeapon === 'GREATSWORD';
        const knockMult = isFinisher ? 13.5 : 5.5;
        this.spawnBurst(
          (this.px + e.x) / 2,
          e.y + 1.1,
          (this.pz + e.z) / 2,
          8,
          0xfef08a
        );
        this.damageEnemy(e, damage, fwdX * knockMult, fwdZ * knockMult, isFinisher);
      }
    }
  }

  private damageEnemy(
    e: RuntimeEnemy,
    amount: number,
    knockX: number,
    knockZ: number,
    launchRagdoll: boolean
  ) {
    e.hp = Math.max(0, e.hp - amount);
    const scale = e.def.isBoss ? 0.35 : 1.0;
    e.vx = knockX * scale;
    e.vz = knockZ * scale;
    if (launchRagdoll && !e.def.isBoss) {
      e.vy = Math.max(e.vy, 7.5);
      e.state = 'ragdoll';
      e.staggerTimer = 0.95;
    } else if (launchRagdoll) {
      e.state = 'stagger';
      e.staggerTimer = 0.65;
    }

    sound.hit(false);
    this.cameraShake = Math.max(this.cameraShake, 0.18);
    this.spawnBurst(e.x, e.y + 1.0, e.z, 10, 0xef4444);

    if (e.hp <= 0) {
      e.state = 'dead';
      e.rig.root.rotation.z = Math.PI / 2;
      e.rig.root.position.y = e.y + 0.25;
      this.enemiesSlain += 1;
      this.sandOrbs = Math.min(this.maxSandOrbs, this.sandOrbs + 1.0);
      if (this.activeForm === 'WRAITH') {
        this.hp = Math.min(this.maxHp, this.hp + 22);
      }
      this.spawnBurst(e.x, e.y + 1.0, e.z, 22, 0xfbbf24);

      if (e.def.kind === 'vespera') {
        const lines = LEVEL_NARRATIVES[4]?.bossPost;
        if (lines?.length) {
          this.startCutscene(lines, () => {
            this.showBanner('Vespera Vanquished · Way to the Central Spire Open');
          });
        }
      } else if (e.def.kind === 'architect') {
        const lines = LEVEL_NARRATIVES[10]?.bossPost;
        if (lines?.length) {
          this.startCutscene(lines, () => {
            sound.victory();
            this.phase = 'VICTORY';
            this.pushHud(true);
          });
        } else {
          sound.victory();
          this.phase = 'VICTORY';
          this.pushHud(true);
        }
      }
    }
  }

  private updateEnemies3D(dt: number) {
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      const distPlayer = Math.hypot(this.px - e.x, this.pz - e.z);
      // 120-unit active radius culling
      if (distPlayer > ACTIVE_RADIUS) continue;

      const eDt = e.slowTimer > 0 ? dt * 0.6 : dt;
      if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);
      e.animTime += eDt;

      // Shadow Colossus patrol/pursuit across the Abyssal Rift
      if (e.def.kind === 'colossus') {
        const targetX = distPlayer < 28 ? this.px : Math.sin(this.elapsedTotal * 0.35) * 14;
        const targetZ = distPlayer < 28 ? this.pz : -28;
        const dx = targetX - e.x;
        const dz = targetZ - e.z;
        const len = Math.max(0.1, Math.hypot(dx, dz));
        if (len > 1.8) {
          e.x += (dx / len) * 5.2 * eDt;
          e.z += (dz / len) * 5.2 * eDt;
          e.yaw = Math.atan2(-dz, dx);
        }
        e.y = Math.max(15.5, terrainHeightAt(e.x, e.z));
        e.rig.root.position.set(e.x, e.y, e.z);
        e.rig.root.rotation.y = e.yaw;
        e.rig.legL.rotation.z = Math.sin(e.animTime * 6) * 0.45;
        e.rig.legR.rotation.z = -Math.sin(e.animTime * 6) * 0.45;

        if (
          !this.bossTriggersFired.has('colossus_intro') &&
          distPlayer < 24 &&
          LEVEL_NARRATIVES[8]?.intro?.length
        ) {
          this.bossTriggersFired.add('colossus_intro');
          this.startCutscene(LEVEL_NARRATIVES[8].intro);
          return;
        }
        if (distPlayer < 2.2 && Math.abs(this.py - e.y) < 3.6) {
          this.damagePlayer(100, 'Crushed by the Shadow Colossus', dx / len, dz / len, true);
        }
        continue;
      }

      // Boss Pre-Fight Cutscenes
      if (
        e.def.kind === 'vespera' &&
        !this.bossTriggersFired.has('vespera_pre') &&
        distPlayer < 16 &&
        LEVEL_NARRATIVES[4]?.bossPre?.length
      ) {
        this.bossTriggersFired.add('vespera_pre');
        e.yaw = Math.atan2(-(this.pz - e.z), this.px - e.x);
        this.startCutscene(LEVEL_NARRATIVES[4].bossPre);
        return;
      }
      if (
        e.def.kind === 'architect' &&
        !this.bossTriggersFired.has('malakor_pre') &&
        distPlayer < 19 &&
        LEVEL_NARRATIVES[10]?.bossPre?.length
      ) {
        this.bossTriggersFired.add('malakor_pre');
        e.yaw = Math.atan2(-(this.pz - e.z), this.px - e.x);
        this.startCutscene(LEVEL_NARRATIVES[10].bossPre);
        return;
      }

      // Malakor 3-Phase transitions
      if (e.def.kind === 'architect') {
        if (e.phase === 1 && e.hp <= e.maxHp * 0.66) {
          e.phase = 2;
          this.spawnBurst(e.x, e.y + 1.5, e.z, 26, 0xfbbf24);
          if (!this.bossTriggersFired.has('malakor_p2') && LEVEL_NARRATIVES[10]?.bossPhase2?.length) {
            this.bossTriggersFired.add('malakor_p2');
            this.startCutscene(LEVEL_NARRATIVES[10].bossPhase2);
            return;
          }
        } else if (e.phase === 2 && e.hp <= e.maxHp * 0.33) {
          e.phase = 3;
          this.spawnBurst(e.x, e.y + 1.5, e.z, 32, 0xf43f5e);
          if (!this.bossTriggersFired.has('malakor_p3') && LEVEL_NARRATIVES[10]?.bossPhase3?.length) {
            this.bossTriggersFired.add('malakor_p3');
            this.startCutscene(LEVEL_NARRATIVES[10].bossPhase3);
            return;
          }
        }
      }

      // Ragdoll / Airborne Knockback Physics
      if (e.state === 'ragdoll' || e.state === 'stagger') {
        e.staggerTimer -= eDt;
        e.x += e.vx * eDt;
        e.z += e.vz * eDt;
        e.vy -= 24 * eDt;
        e.y += e.vy * eDt;
        e.vx *= 0.92;
        e.vz *= 0.92;
        const groundY = terrainHeightAt(e.x, e.z);
        if (e.y <= groundY) {
          e.y = groundY;
          e.vy = 0;
        }
        if (e.state === 'ragdoll') {
          e.ragdollSpin += eDt * 9;
          e.rig.bodyPivot.rotation.z = Math.min(1.3, e.ragdollSpin * 0.3);
        }
        e.rig.root.position.set(e.x, e.y, e.z);
        // Cliff/ocean knockoff instant defeat!
        if (e.y < 0.25 && !e.def.isBoss) {
          this.damageEnemy(e, 9999, 0, 0, false);
          continue;
        }
        if (e.staggerTimer <= 0 && e.y <= groundY + 0.1) {
          e.state = 'chase';
          e.rig.bodyPivot.rotation.z = 0;
          e.ragdollSpin = 0;
        }
        continue;
      }

      const targetX = this.cloneState.active ? this.cloneState.x : this.px;
      const targetZ = this.cloneState.active ? this.cloneState.z : this.pz;
      const dx = targetX - e.x;
      const dz = targetZ - e.z;
      const dist = Math.hypot(dx, dz);

      if (e.attackCooldown > 0) e.attackCooldown = Math.max(0, e.attackCooldown - eDt);

      if (e.state === 'windup') {
        e.attackTimer -= eDt;
        e.rig.armR.rotation.z = -2.2;
        if (e.attackTimer <= 0) {
          e.state = 'attack';
          e.attackTimer = 0.24;
          const reach = e.def.isBoss ? 3.5 : 2.3;
          const dmg = e.def.isBoss ? 22 : e.def.kind === 'brute' ? 20 : 14;
          if (
            this.cloneState.active &&
            Math.hypot(this.cloneState.x - e.x, this.cloneState.z - e.z) <= reach
          ) {
            this.detonateAstralClone();
          } else if (distPlayer <= reach && Math.abs(this.py - e.y) < 2.5) {
            const nx = (this.px - e.x) / Math.max(0.2, distPlayer);
            const nz = (this.pz - e.z) / Math.max(0.2, distPlayer);
            this.damagePlayer(dmg, `Struck down by ${e.def.name}`, nx, nz);
          }

          if (e.def.kind === 'vespera' || e.def.kind === 'architect') {
            const nx = dx / Math.max(0.2, dist);
            const nz = dz / Math.max(0.2, dist);
            const spd = e.phase >= 3 ? 15 : e.phase === 2 ? 12.5 : 10;
            const col =
              e.def.kind === 'vespera'
                ? 0xc084fc
                : e.phase >= 3
                ? 0xf43f5e
                : 0xfbbf24;
            this.spawnProjectile(
              e.x + nx * 1.1,
              e.y + 1.3,
              e.z + nz * 1.1,
              nx * spd,
              0,
              nz * spd,
              16,
              false,
              false,
              col,
              2.5
            );
          }
        }
      } else if (e.state === 'attack') {
        e.attackTimer -= eDt;
        e.rig.armR.rotation.z = 0.8;
        if (e.attackTimer <= 0) {
          e.state = 'chase';
          e.attackCooldown = e.def.isBoss
            ? e.phase >= 3
              ? 0.55
              : e.phase === 2
              ? 0.72
              : 0.95
            : 1.15;
        }
      } else if (dist < 18) {
        e.state = 'chase';
        e.yaw = Math.atan2(-dz, dx);
        const meleeRange = e.def.isBoss ? 2.9 : 1.9;
        if (dist > meleeRange) {
          const spd =
            e.def.kind === 'assassin' ? 5.2 : e.def.kind === 'brute' ? 2.8 : 3.8;
          e.x += (dx / dist) * spd * eDt;
          e.z += (dz / dist) * spd * eDt;
        } else if (e.attackCooldown <= 0) {
          e.state = 'windup';
          e.attackTimer = e.def.isBoss ? 0.42 : 0.48;
        }
      } else {
        e.state = 'patrol';
        const orbitAngle = this.elapsedTotal * 0.45 + e.def.x;
        const tx = e.def.x + Math.cos(orbitAngle) * e.def.patrolRadius * 0.6;
        const tz = e.def.z + Math.sin(orbitAngle) * e.def.patrolRadius * 0.6;
        const pdx = tx - e.x;
        const pdz = tz - e.z;
        const pLen = Math.hypot(pdx, pdz);
        if (pLen > 0.2) {
          e.x += (pdx / pLen) * 2.2 * eDt;
          e.z += (pdz / pLen) * 2.2 * eDt;
          e.yaw = Math.atan2(-pdz, pdx);
        }
      }

      // Apply horizontal velocity impulse & ground snap
      e.x += e.vx * eDt;
      e.z += e.vz * eDt;
      e.vx *= 0.85;
      e.vz *= 0.85;
      e.y = terrainHeightAt(e.x, e.z);
      e.rig.root.position.set(e.x, e.y, e.z);
      e.rig.root.rotation.y = e.yaw;

      if (e.state === 'chase' || e.state === 'patrol') {
        e.rig.legL.rotation.z = Math.sin(e.animTime * 8) * 0.4;
        e.rig.legR.rotation.z = -Math.sin(e.animTime * 8) * 0.4;
        e.rig.armR.rotation.z = Math.sin(e.animTime * 4) * 0.15;
      }
      if (e.rig.auraRing) {
        e.rig.auraRing.rotation.z += eDt * 1.8;
      }
    }
  }

  private damagePlayer(
    amount: number,
    cause: string,
    knockX: number,
    knockZ: number,
    bypassInvuln = false
  ) {
    if (!bypassInvuln && this.invulnTimer > 0) return;
    this.hp = Math.max(0, this.hp - amount);
    this.invulnTimer = 0.85;
    if (this.activeForm !== 'ASCETIC') {
      this.pvx = knockX * 7.5;
      this.pvz = knockZ * 7.5;
      this.pvy = Math.max(this.pvy, 4.2);
    }
    this.cameraShake = 0.35;
    this.spawnBurst(this.px, this.py + 1.0, this.pz, 12, 0xef4444);

    if (this.hp <= 0) {
      sound.death();
      document.exitPointerLock?.();
      this.deathCause = cause;
      this.phase = 'GAME_OVER';
      this.pushHud(true);
    } else {
      sound.hit(false);
    }
  }

  private spawnAstralClone() {
    if (this.cloneRig) {
      this.scene.remove(this.cloneRig.root);
      this.cloneRig.dispose();
    }
    this.cloneRig = new PrinceRig('WRAITH', this.equippedWeapon);
    this.cloneRig.root.traverse((c) => {
      const m = (c as THREE.Mesh).material as THREE.MeshStandardMaterial;
      if (m && m.color) {
        m.transparent = true;
        m.opacity = 0.65;
        m.emissive?.setHex(0x38bdf8);
        m.emissiveIntensity = 1.1;
      }
    });
    this.cloneRig.root.position.set(this.px, this.py, this.pz);
    this.cloneRig.root.rotation.y = this.playerYaw;
    this.scene.add(this.cloneRig.root);
    this.cloneState = { active: true, x: this.px, y: this.py, z: this.pz, timer: 6.0 };
  }

  private detonateAstralClone() {
    if (!this.cloneState.active) return;
    this.cloneState.active = false;
    sound.cloneBlast();
    this.spawnBurst(this.cloneState.x, this.cloneState.y + 1.0, this.cloneState.z, 24, 0x38bdf8);
    this.cameraShake = 0.38;

    for (const e of this.enemies) {
      if (e.state === 'dead' || e.def.kind === 'colossus') continue;
      const d = Math.hypot(e.x - this.cloneState.x, e.z - this.cloneState.z);
      if (d <= 6.0) {
        const kx = (e.x - this.cloneState.x) / Math.max(0.2, d);
        const kz = (e.z - this.cloneState.z) / Math.max(0.2, d);
        this.damageEnemy(e, 58, kx * 14, kz * 14, true);
      }
    }

    if (this.cloneRig) {
      this.scene.remove(this.cloneRig.root);
      this.cloneRig.dispose();
      this.cloneRig = null;
    }
  }

  private spawnProjectile(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    damage: number,
    fromPlayer: boolean,
    knockdown: boolean,
    colorHex: number,
    life = 1.2
  ) {
    const mesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(fromPlayer ? 0.44 : 0.25, 0),
      new THREE.MeshBasicMaterial({ color: colorHex })
    );
    mesh.position.set(x, y, z);
    this.dynamicGroup.add(mesh);
    this.projectiles.push({
      x,
      y,
      z,
      vx,
      vy,
      vz,
      radius: fromPlayer ? 1.05 : 0.6,
      damage,
      fromPlayer,
      knockdown,
      life,
      mesh,
    });
  }

  private updateProjectiles3D(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.z += pr.vz * dt;
      pr.mesh.position.set(pr.x, pr.y, pr.z);
      pr.mesh.rotation.y += dt * 10;

      let remove = pr.life <= 0;
      if (!remove && pr.fromPlayer) {
        this.shatterStructuresInRadius(pr.x, pr.y, pr.z, pr.radius + 0.8);
        for (const e of this.enemies) {
          if (e.state === 'dead' || e.def.kind === 'colossus') continue;
          if (
            Math.hypot(e.x - pr.x, e.z - pr.z) < pr.radius + 0.9 &&
            Math.abs(e.y + 1.0 - pr.y) < 2.2
          ) {
            e.shielded = false;
            const spd = Math.max(0.2, Math.hypot(pr.vx, pr.vz));
            this.damageEnemy(
              e,
              pr.damage,
              (pr.vx / spd) * 15,
              (pr.vz / spd) * 15,
              pr.knockdown
            );
            remove = true;
            break;
          }
        }
      } else if (!remove && !pr.fromPlayer) {
        if (Math.hypot(this.px - pr.x, this.py + 0.9 - pr.y, this.pz - pr.z) < pr.radius + 0.55) {
          const spd = Math.max(0.2, Math.hypot(pr.vx, pr.vz));
          this.damagePlayer(
            pr.damage,
            'Struck by a cursed projectile',
            pr.vx / spd,
            pr.vz / spd
          );
          remove = true;
        }
      }

      if (remove) {
        this.dynamicGroup.remove(pr.mesh);
        disposeObject3D(pr.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private spawnBurst(x: number, y: number, z: number, count: number, colorHex: number) {
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.11, 0),
        new THREE.MeshBasicMaterial({ color: colorHex })
      );
      mesh.position.set(x, y, z);
      this.dynamicGroup.add(mesh);
      const a = Math.random() * Math.PI * 2;
      const spd = 2.5 + Math.random() * 6;
      this.particles.push({
        x,
        y,
        z,
        vx: Math.cos(a) * spd,
        vy: 2.5 + Math.random() * 5,
        vz: Math.sin(a) * spd,
        life: 0.48,
        maxLife: 0.48,
        mesh,
      });
    }
  }

  private updateParticles(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.vy -= 14 * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.z += pt.vz * dt;
      pt.mesh.position.set(pt.x, pt.y, pt.z);
      const s = Math.max(0.01, pt.life / pt.maxLife);
      pt.mesh.scale.setScalar(s);
      if (pt.life <= 0) {
        this.dynamicGroup.remove(pt.mesh);
        disposeObject3D(pt.mesh);
        this.particles.splice(i, 1);
      }
    }
  }

  private checkOpenWorldInteractions() {
    // 1. Time Shrines (Discover, Heal, Save, Cutscene, Fast Travel)
    for (const sh of this.shrines) {
      if (Math.hypot(this.px - sh.x, this.pz - sh.z) < 3.2) {
        this.respawnPoint = { x: sh.x, y: sh.y + 0.15, z: sh.z + 2.5 };
        if (!sh.discovered) {
          sh.discovered = true;
          this.hp = this.maxHp;
          this.sandOrbs = this.maxSandOrbs;
          this.saveProgress();
          sound.checkpoint();
          this.showBanner(`Time Shrine Discovered · ${sh.name}`);
        } else if (this.hp < this.maxHp) {
          this.hp = this.maxHp;
          this.sandOrbs = this.maxSandOrbs;
        }
        if (!sh.cutscenePlayed) {
          sh.cutscenePlayed = true;
          this.saveProgress();
          const nar = LEVEL_NARRATIVES[sh.narrativeId];
          const lines = nar?.shrine?.lines || nar?.intro;
          if (lines?.length) {
            this.startCutscene(lines);
            return;
          }
        }
        this.nearbyHint = `${sh.name} · Press [M] to Fast Travel`;
      }
    }

    // 2. Weapon Altars
    for (const alt of this.weaponAltars) {
      if (!alt.claimed && Math.hypot(this.px - alt.def.x, this.pz - alt.def.z) < 3.0) {
        alt.claimed = true;
        if (!this.unlockedWeapons.includes(alt.def.weapon)) {
          this.unlockedWeapons.push(alt.def.weapon);
        }
        this.equippedWeapon = alt.def.weapon;
        this.rebuildPlayerRig();
        this.saveProgress();
        sound.victory();
        this.spawnBurst(alt.def.x, alt.y + 1.5, alt.def.z, 22, 0xfbbf24);
        this.showBanner(`Relic Claimed: ${WEAPON_META[alt.def.weapon].name}`);
      }
    }
  }

  private getActiveQuestTarget(): {
    label: string;
    step: number;
    x: number;
    z: number;
  } {
    const courtyardGate = this.gatePuzzles.find((g) => g.id === 'courtyard_gate_puzzle');
    const vespera = this.enemies.find((e) => e.def.kind === 'vespera');
    const malakor = this.enemies.find((e) => e.def.kind === 'architect');

    if (courtyardGate && !courtyardGate.opened) {
      return {
        label: 'Push Stone Block onto Courtyard Plate',
        step: 1,
        x: courtyardGate.plateX,
        z: courtyardGate.plateZ,
      };
    }
    if (!this.unlockedWeapons.includes('WHIP_BLADE')) {
      return {
        label: 'Claim Serpent Whip-Blade in Sunken Catacombs',
        step: 2,
        x: -62,
        z: 106,
      };
    }
    if (vespera && vespera.state !== 'dead') {
      return {
        label: 'Defeat Vespera in Hall of Whispers',
        step: 3,
        x: vespera.x,
        z: vespera.z,
      };
    }
    if (!this.unlockedWeapons.includes('GREATSWORD')) {
      return {
        label: 'Cross Eastern Foundry Bridge for Greatsword',
        step: 4,
        x: 174,
        z: 26,
      };
    }
    if (!this.unlockedWeapons.includes('CHRONO_DAGGERS')) {
      return {
        label: 'Claim Chrono-Daggers at Abyssal Rift',
        step: 5,
        x: 0,
        z: -28,
      };
    }
    return {
      label: 'Ascend Astral Spire & Defeat Malakor',
      step: 6,
      x: malakor ? malakor.x : 0,
      z: malakor ? malakor.z : -182,
    };
  }

  private updateQuestWaypoint() {
    const q = this.getActiveQuestTarget();
    const y = q.x === 0 && q.z === -28 ? 16.0 : terrainHeightAt(q.x, q.z);
    this.questBeamMesh.position.set(q.x, y, q.z);
    this.questBeamMesh.rotation.y = this.elapsedTotal * 0.8;
  }

  private updateOrbitCameraAndRig(dt: number) {
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.playerRig.root.visible =
      this.invulnTimer <= 0 || Math.floor(this.elapsedTotal * 20) % 2 === 0;

    const attackProg =
      this.attackTimer > 0
        ? Math.max(0, Math.min(1, 1 - this.attackTimer / this.attackDuration))
        : 0;

    this.playerRig.updateAnimation(
      {
        vx: Math.hypot(this.pvx, this.pvz),
        vy: this.pvy,
        grounded: this.grounded,
        facing: 1,
        wallRunning: this.wallRunning,
        rolling: this.rollTimer > 0,
        swinging: !!this.grabbedChain,
        swingAngle: 0,
        attacking: this.attackTimer > 0,
        attackProgress: attackProg,
        comboStep: this.comboStep,
        cutscenePose: false,
      },
      dt,
      this.elapsedTotal
    );

    if (this.cameraShake > 0) {
      this.cameraShake = Math.max(0, this.cameraShake - dt * 1.6);
    }

    // Spring-arm Orbit Camera with Wall/Terrain Collision Raycast
    const pivotY = this.py + 1.85;
    _camOrigin.set(this.px, pivotY, this.pz);

    const cosP = Math.cos(this.camPitch);
    const sinP = Math.sin(this.camPitch);
    const dirX = Math.sin(this.camYaw) * cosP;
    const dirY = sinP;
    const dirZ = Math.cos(this.camYaw) * cosP;

    const maxArm = 9.8;
    let targetDist = maxArm;
    _camDir.set(dirX, dirY, dirZ).normalize();
    _raycaster.set(_camOrigin, _camDir);
    _raycaster.far = maxArm;
    const hits = _raycaster.intersectObjects(this.cameraOccluders, true);
    if (hits.length > 0 && hits[0].distance < maxArm) {
      targetDist = Math.max(2.4, hits[0].distance - 0.55);
    }

    this.camCurrentDist = THREE.MathUtils.damp(this.camCurrentDist, targetDist, 14, dt);

    const shakeX = (Math.random() - 0.5) * this.cameraShake;
    const shakeY = (Math.random() - 0.5) * this.cameraShake;

    _camDesired.set(
      this.px + dirX * this.camCurrentDist + shakeX,
      pivotY + dirY * this.camCurrentDist + shakeY,
      this.pz + dirZ * this.camCurrentDist
    );

    const minCamTerrainY = terrainHeightAt(_camDesired.x, _camDesired.z) + 0.9;
    if (_camDesired.y < minCamTerrainY) {
      _camDesired.y = minCamTerrainY;
    }

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camDesired.x, 16, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camDesired.y, 16, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camDesired.z, 16, dt);

    _lookTarget.set(this.px, this.py + 1.55, this.pz);
    this.camera.lookAt(_lookTarget);

    // Follow shadow light centered around the Prince
    this.dirLight.position.set(this.px + 22, this.py + 36, this.pz + 20);
    this.dirLight.target.position.set(this.px, this.py, this.pz);
  }

  public getHudSnapshot(): HudSnapshot {
    const activeBoss = this.enemies.find(
      (e) =>
        e.def.isBoss &&
        e.def.kind !== 'colossus' &&
        e.state !== 'dead' &&
        Math.hypot(e.x - this.px, e.z - this.pz) < 42
    );
    const colossus = this.enemies.find((e) => e.def.kind === 'colossus');
    const colDist = colossus ? Math.hypot(colossus.x - this.px, colossus.z - this.pz) : 999;

    const powers: Record<PowerId, PowerCooldownSnapshot> = {
      RECALL: {
        cooldown: this.powerCooldowns.RECALL,
        maxCooldown: 4,
        activeRemaining: this.recalling ? 1 : 0,
        sandCost: 1,
      },
      STASIS: {
        cooldown: this.powerCooldowns.STASIS,
        maxCooldown: 10,
        activeRemaining: this.stasisTimer,
        sandCost: 2,
      },
      SAND_STRIKE: {
        cooldown: this.powerCooldowns.SAND_STRIKE,
        maxCooldown: 5,
        activeRemaining: 0,
        sandCost: 1,
      },
      ASTRAL_CLONE: {
        cooldown: this.powerCooldowns.ASTRAL_CLONE,
        maxCooldown: 12,
        activeRemaining: this.cloneState.active ? this.cloneState.timer : 0,
        sandCost: 2,
      },
    };

    const currentLine = this.cutsceneQueue[this.cutsceneIndex];
    const cutscene: CutsceneSnapshot | null =
      this.phase === 'CUTSCENE' && currentLine
        ? {
            line: currentLine,
            lineIndex: this.cutsceneIndex,
            totalLines: this.cutsceneQueue.length,
          }
        : null;

    // Build Minimap Blips within radar range
    const blips: MinimapBlip[] = [];
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      const dx = e.x - this.px;
      const dz = e.z - this.pz;
      if (dx * dx + dz * dz < 85 * 85) {
        blips.push({
          id: e.def.id,
          kind: e.def.isBoss ? 'boss' : 'enemy',
          dx,
          dz,
        });
      }
    }
    for (const sh of this.shrines) {
      blips.push({
        id: sh.id,
        kind: 'shrine',
        dx: sh.x - this.px,
        dz: sh.z - this.pz,
        discovered: sh.discovered,
      });
    }
    for (const gp of this.gatePuzzles) {
      if (!gp.opened) {
        blips.push({
          id: gp.id,
          kind: 'puzzle',
          dx: gp.plateX - this.px,
          dz: gp.plateZ - this.pz,
        });
      }
    }
    for (const alt of this.weaponAltars) {
      if (!alt.claimed) {
        blips.push({
          id: alt.def.id,
          kind: 'altar',
          dx: alt.def.x - this.px,
          dz: alt.def.z - this.pz,
        });
      }
    }

    const q = this.getActiveQuestTarget();
    const shrinesSnap: FastTravelShrineSnapshot[] = this.shrines.map((s) => ({
      id: s.id,
      name: s.name,
      regionName: REGIONS[s.regionId].name,
      discovered: s.discovered,
      x: s.x,
      z: s.z,
    }));

    return {
      phase: this.phase,
      regionId: this.currentRegion.id,
      regionName: this.currentRegion.name,
      regionSubtitle: this.currentRegion.subtitle,
      questText: q.label,
      questStep: q.step,
      totalQuestSteps: 6,
      hp: Math.ceil(this.hp),
      maxHp: this.maxHp,
      sandOrbs: this.sandOrbs,
      maxSandOrbs: this.maxSandOrbs,
      activeForm: this.activeForm,
      equippedWeapon: this.equippedWeapon,
      unlockedWeapons: [...this.unlockedWeapons],
      powers,
      recalling: this.recalling,
      stasisActive: this.stasisTimer > 0,
      wraithDraining: this.activeForm === 'WRAITH',
      pointerLocked: this.pointerLocked,
      boss: activeBoss
        ? {
            name: activeBoss.def.name,
            hp: activeBoss.hp,
            maxHp: activeBoss.maxHp,
            phase: activeBoss.phase,
          }
        : null,
      chaseDistance: colDist < 34 ? Math.round(colDist * 10) / 10 : null,
      nearbyHint: this.nearbyHint,
      bannerMessage: this.bannerMessage,
      cutscene,
      minimap: {
        camYaw: this.camYaw,
        playerYaw: this.playerYaw,
        playerX: this.px,
        playerZ: this.pz,
        blips,
        waypoint: {
          label: q.label,
          dx: q.x - this.px,
          dz: q.z - this.pz,
          distance: Math.round(Math.hypot(q.x - this.px, q.z - this.pz)),
        },
      },
      shrines: shrinesSnap,
      deathCause: this.deathCause,
      enemiesSlain: this.enemiesSlain,
      webglLost: this.webglLost,
    };
  }

  private updatePooledTorchLights() {
    if (this.torchLights.length === 0 || this.torchPositions.length === 0) return;
    const refX = this.phase === 'TITLE' ? 0 : this.px;
    const refZ = this.phase === 'TITLE' ? 210 : this.pz;

    // Pick nearest 3 torch braziers without allocating arrays
    let i0 = -1;
    let i1 = -1;
    let i2 = -1;
    let d0 = Infinity;
    let d1 = Infinity;
    let d2 = Infinity;

    for (let i = 0; i < this.torchPositions.length; i++) {
      const [tx, , tz] = this.torchPositions[i];
      const d = (tx - refX) * (tx - refX) + (tz - refZ) * (tz - refZ);
      if (d < d0) {
        d2 = d1;
        i2 = i1;
        d1 = d0;
        i1 = i0;
        d0 = d;
        i0 = i;
      } else if (d < d1) {
        d2 = d1;
        i2 = i1;
        d1 = d;
        i1 = i;
      } else if (d < d2) {
        d2 = d;
        i2 = i;
      }
    }

    const chosen = [i0, i1, i2];
    for (let idx = 0; idx < this.torchLights.length; idx++) {
      const pt = this.torchLights[idx];
      const ti = chosen[idx];
      if (ti >= 0) {
        const [tx, ty, tz] = this.torchPositions[ti];
        pt.position.set(tx, ty + 0.3, tz);
        pt.intensity =
          7.8 +
          Math.sin(this.elapsedTotal * 13.5 + idx * 2.1) * 1.4 +
          Math.cos(this.elapsedTotal * 22.0 + idx) * 0.6;
      }
    }
  }

  private pushHud(force: boolean) {
    if (force || this.elapsedTotal - this.lastHudPush > 0.05) {
      this.lastHudPush = this.elapsedTotal;
      this.onHudUpdate(this.getHudSnapshot());
    }
  }

  public dispose() {
    this.destroyed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    const dom = this.renderer.domElement;
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('mouseup', this.onWindowMouseUp);
    window.removeEventListener('mousemove', this.onWindowMouseMove);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    dom.removeEventListener('mousedown', this.onCanvasMouseDown);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    dom.removeEventListener('webglcontextrestored', this.onContextRestored);

    this.playerRig.dispose();
    if (this.cloneRig) this.cloneRig.dispose();
    disposeObject3D(this.scene);
    this.composer?.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
