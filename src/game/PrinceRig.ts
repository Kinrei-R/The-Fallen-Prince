import * as THREE from 'three';
import { createSeamlessPbrMaps } from './pbrMaterials';
import { FormId, WeaponId } from './types';

export interface PrinceAnimParams {
  vx: number;
  vy: number;
  grounded: boolean;
  facing: 1 | -1;
  wallRunning: boolean;
  rolling: boolean;
  swinging: boolean;
  swingAngle: number;
  attacking: boolean;
  attackProgress: number; // 0..1
  comboStep: number;
  cutscenePose: boolean;
}

const _tipWorld = new THREE.Vector3();
const _baseWorld = new THREE.Vector3();

function createSculptedHeadGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.145, 32, 24);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i); // +X is front face
    let y = pos.getY(i); // +Y is top of head
    let z = pos.getZ(i); // +/-Z is left/right

    // Overall cranial proportions (tall oval, slightly narrower temples)
    x *= 1.03;
    y *= 1.18;
    z *= 0.91;

    // Taper lower jaw & project masculine chin (+X, -Y)
    if (y < -0.02) {
      const jawT = Math.min(1, (-y - 0.02) / 0.14);
      z *= 1.0 - jawT * 0.42;
      if (x > 0) {
        x += jawT * 0.026 * (1 - Math.abs(z) * 5.2);
      } else {
        x *= 1.0 - jawT * 0.25;
      }
    }

    // Pull cranium back slightly at the occiput
    if (x < -0.04 && y > -0.02) {
      x -= 0.018 * (1 - Math.abs(y) * 3.5);
    }

    // Brow ridge protrusion across upper front face
    if (x > 0.05) {
      const browBell = Math.exp(-Math.pow((y - 0.036) / 0.022, 2)) * Math.exp(-Math.pow(z / 0.085, 2));
      x += browBell * 0.022;

      // Orbital eye socket recesses
      const eyeL = Math.exp(-Math.pow((y - 0.012) / 0.02, 2) - Math.pow((z - 0.044) / 0.025, 2));
      const eyeR = Math.exp(-Math.pow((y - 0.012) / 0.02, 2) - Math.pow((z + 0.044) / 0.025, 2));
      x -= (eyeL + eyeR) * 0.02;

      // Sculpted cheekbones
      const cheekL = Math.exp(-Math.pow((y + 0.018) / 0.028, 2) - Math.pow((z - 0.068) / 0.028, 2));
      const cheekR = Math.exp(-Math.pow((y + 0.018) / 0.028, 2) - Math.pow((z + 0.068) / 0.028, 2));
      x += (cheekL + cheekR) * 0.018;
      z += Math.sign(z) * (cheekL + cheekR) * 0.01;

      // Sculpted nose bridge & tip along midline (z ~ 0)
      const noseBridge =
        Math.exp(-Math.pow(z / 0.018, 2)) *
        Math.exp(-Math.pow((y + 0.005) / 0.034, 2));
      x += noseBridge * 0.032;

      // Lips / mouth contour
      const mouth =
        Math.exp(-Math.pow(z / 0.032, 2)) *
        Math.exp(-Math.pow((y + 0.062) / 0.015, 2));
      x += mouth * 0.01;
    }

    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  return geo;
}

function createHighResSkinTextures(isWraith: boolean): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 1024;
  const albedo = document.createElement('canvas');
  albedo.width = size;
  albedo.height = size;
  const ctx = albedo.getContext('2d')!;

  const bump = document.createElement('canvas');
  bump.width = size;
  bump.height = size;
  const bCtx = bump.getContext('2d')!;

  // Base realistic skin gradient (olive-bronze or Wraith charred obsidian)
  const bg = ctx.createLinearGradient(0, 0, 0, size);
  if (isWraith) {
    bg.addColorStop(0, '#240f0b');
    bg.addColorStop(0.5, '#351610');
    bg.addColorStop(1, '#1c0907');
  } else {
    bg.addColorStop(0, '#a66b46');
    bg.addColorStop(0.48, '#bf855c');
    bg.addColorStop(1, '#8c5737');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Subtle skin pores & tonal variation across 1024x1024 surface
  for (let i = 0; i < 3600; i++) {
    const px = ((i * 317) % 1019) + 2;
    const py = ((i * 521) % 1019) + 2;
    ctx.fillStyle =
      i % 3 === 0 ? 'rgba(255, 214, 178, 0.04)' : 'rgba(25, 12, 8, 0.05)';
    ctx.fillRect(px, py, 2, 2);
    bCtx.fillStyle = i % 2 === 0 ? '#8c8c8c' : '#747474';
    bCtx.fillRect(px, py, 2, 2);
  }

  // Face features centered around u=0.5 (x=512), v=0.5 (y=512)
  // Shadowed eye sockets
  for (const dir of [-1, 1]) {
    const ex = 512 + dir * 48;
    const ey = 472;
    const sock = ctx.createRadialGradient(ex, ey, 4, ex, ey, 42);
    sock.addColorStop(0, isWraith ? 'rgba(18, 4, 2, 0.85)' : 'rgba(58, 28, 16, 0.65)');
    sock.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sock;
    ctx.beginPath();
    ctx.ellipse(ex, ey, 42, 26, 0, 0, Math.PI * 2);
    ctx.fill();

    // Furrowed heavy dark eyebrows
    ctx.strokeStyle = isWraith ? '#1a0a07' : '#1b1210';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ex - dir * 24, ey - 20);
    ctx.quadraticCurveTo(ex, ey - 29, ex + dir * 28, ey - 16);
    ctx.stroke();

    bCtx.strokeStyle = '#b4b4b4';
    bCtx.lineWidth = 10;
    bCtx.beginPath();
    bCtx.moveTo(ex - dir * 24, ey - 20);
    bCtx.quadraticCurveTo(ex, ey - 29, ex + dir * 28, ey - 16);
    bCtx.stroke();

    // Intense shadowed amber eyes painted into face texture
    ctx.fillStyle = isWraith ? '#fff7ed' : '#f5e6d3';
    ctx.beginPath();
    ctx.ellipse(ex, ey, 16, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isWraith ? '#f97316' : '#d97706';
    ctx.beginPath();
    ctx.arc(ex, ey, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#09070a';
    ctx.beginPath();
    ctx.arc(ex, ey, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Brow furrows between eyebrows
  ctx.strokeStyle = 'rgba(32, 16, 10, 0.45)';
  ctx.lineWidth = 4;
  for (const fx of [503, 521]) {
    ctx.beginPath();
    ctx.moveTo(fx, 434);
    ctx.lineTo(fx, 464);
    ctx.stroke();
    bCtx.strokeStyle = '#3c3c3c';
    bCtx.beginPath();
    bCtx.moveTo(fx, 434);
    bCtx.lineTo(fx, 464);
    bCtx.stroke();
  }

  // Cheekbone shading & nose bridge shadow
  const noseShade = ctx.createLinearGradient(492, 480, 532, 560);
  noseShade.addColorStop(0, 'rgba(255,220,190,0.16)');
  noseShade.addColorStop(1, 'rgba(38,18,10,0.28)');
  ctx.fillStyle = noseShade;
  ctx.beginPath();
  ctx.moveTo(512, 468);
  ctx.lineTo(528, 550);
  ctx.lineTo(496, 550);
  ctx.closePath();
  ctx.fill();

  // Dark beard stubble along jaw, chin & upper lip (y ~ 570..780)
  for (let i = 0; i < 2400; i++) {
    const sx = 370 + ((i * 97) % 284);
    const sy = 576 + ((i * 151) % 210);
    const distFromCenter = Math.abs(sx - 512) / 142;
    const isLipGap = Math.abs(sx - 512) < 34 && Math.abs(sy - 602) < 12;
    if (distFromCenter < 1 && !isLipGap) {
      ctx.fillStyle = isWraith ? 'rgba(18, 6, 4, 0.42)' : 'rgba(22, 14, 12, 0.34)';
      ctx.fillRect(sx, sy, 2, 3);
      bCtx.fillStyle = '#9c9c9c';
      bCtx.fillRect(sx, sy, 2, 2);
    }
  }

  // Mouth line
  ctx.strokeStyle = isWraith ? '#1c0907' : '#5e2c21';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(486, 602);
  ctx.quadraticCurveTo(512, 608, 538, 602);
  ctx.stroke();

  // Jagged battle scar across left brow & cheek
  ctx.strokeStyle = isWraith ? '#fb923c' : '#6e251a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(454, 424);
  ctx.lineTo(470, 488);
  ctx.lineTo(488, 558);
  ctx.stroke();

  bCtx.strokeStyle = '#242424';
  bCtx.lineWidth = 6.5;
  bCtx.beginPath();
  bCtx.moveTo(454, 424);
  bCtx.lineTo(470, 488);
  bCtx.lineTo(488, 558);
  bCtx.stroke();

  if (isWraith) {
    // Glowing molten magma veins over body & temples
    ctx.strokeStyle = 'rgba(249, 115, 22, 0.88)';
    ctx.lineWidth = 3.5;
    for (let v = 0; v < 12; v++) {
      const vx = 40 + v * 84;
      ctx.beginPath();
      ctx.moveTo(vx, 30);
      ctx.lineTo(vx + 36, 360);
      ctx.lineTo(vx - 18, 720);
      ctx.lineTo(vx + 22, 990);
      ctx.stroke();
    }
  }

  const map = new THREE.CanvasTexture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(bump);
  bumpMap.colorSpace = THREE.NoColorSpace;
  return { map, bumpMap };
}

function createTaperedLimbGeometry(
  topR: number,
  midR: number,
  botR: number,
  length: number
): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(topR * 0.85, -length * 0.04),
    new THREE.Vector2(topR, -length * 0.16),
    new THREE.Vector2(midR, -length * 0.44),
    new THREE.Vector2(botR * 1.06, -length * 0.78),
    new THREE.Vector2(botR, -length * 0.94),
    new THREE.Vector2(0, -length),
  ];
  return new THREE.LatheGeometry(pts, 14);
}

function buildWeaponMesh(weapon: WeaponId) {
  const left = new THREE.Group();
  const right = new THREE.Group();

  const bladeMat = new THREE.MeshStandardMaterial({
    color:
      weapon === 'WHIP_BLADE'
        ? 0x34d399
        : weapon === 'GREATSWORD'
        ? 0xfbbf24
        : weapon === 'CHRONO_DAGGERS'
        ? 0x38bdf8
        : 0xe2e8f0,
    emissive:
      weapon === 'WHIP_BLADE'
        ? 0x059669
        : weapon === 'GREATSWORD'
        ? 0xd97706
        : weapon === 'CHRONO_DAGGERS'
        ? 0x0284c7
        : 0x334155,
    emissiveIntensity: weapon === 'SCIMITARS' ? 0.25 : 0.92,
    metalness: 0.92,
    roughness: 0.16,
  });

  const hiltMat = new THREE.MeshStandardMaterial({
    color: 0xa1762c,
    metalness: 0.84,
    roughness: 0.26,
  });

  const buildEngravedScimitar = (target: THREE.Group, scale = 1) => {
    const grip = new THREE.Mesh(new THREE.LatheGeometry([
      new THREE.Vector2(0, -0.11),
      new THREE.Vector2(0.032, -0.09),
      new THREE.Vector2(0.025, 0),
      new THREE.Vector2(0.03, 0.1),
      new THREE.Vector2(0, 0.11),
    ], 12), hiltMat);
    const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 1), hiltMat);
    pommel.position.y = -0.12;
    const guard = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.018, 8, 16, Math.PI), hiltMat);
    guard.position.y = 0.12;

    const shape = new THREE.Shape();
    shape.moveTo(-0.028, 0);
    shape.quadraticCurveTo(0.14, 0.44, 0.03, 0.92);
    shape.lineTo(-0.042, 0.8);
    shape.quadraticCurveTo(0.04, 0.42, -0.048, 0);
    const blade = new THREE.Mesh(
      new THREE.ExtrudeGeometry(shape, {
        depth: 0.018,
        bevelEnabled: true,
        bevelThickness: 0.006,
        bevelSize: 0.006,
        bevelSegments: 2,
      }),
      bladeMat
    );
    blade.position.set(0, 0.12, -0.009);
    const tipMarker = new THREE.Object3D();
    tipMarker.position.set(0.02, 0.98, 0);
    const baseMarker = new THREE.Object3D();
    baseMarker.position.set(0, 0.18, 0);
    target.add(grip, pommel, guard, blade, tipMarker, baseMarker);
    target.scale.setScalar(scale);
    return { tipMarker, baseMarker };
  };

  let tipMarker = new THREE.Object3D();
  let baseMarker = new THREE.Object3D();

  if (weapon === 'SCIMITARS') {
    const r = buildEngravedScimitar(right, 1);
    buildEngravedScimitar(left, 0.92);
    tipMarker = r.tipMarker;
    baseMarker = r.baseMarker;
  } else if (weapon === 'WHIP_BLADE') {
    const grip = new THREE.Mesh(
      createTaperedLimbGeometry(0.032, 0.028, 0.036, 0.24),
      hiltMat
    );
    grip.position.y = 0.12;
    right.add(grip);
    for (let i = 0; i < 7; i++) {
      const seg = new THREE.Mesh(
        createTaperedLimbGeometry(0.024, 0.03, 0.018, 0.17),
        bladeMat
      );
      seg.position.set(Math.sin(i * 0.45) * 0.035, 0.26 + i * 0.16, 0);
      seg.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.14;
      right.add(seg);
    }
    tipMarker.position.set(0, 1.32, 0);
    baseMarker.position.set(0, 0.25, 0);
    right.add(tipMarker, baseMarker);
  } else if (weapon === 'GREATSWORD') {
    const grip = new THREE.Mesh(
      new THREE.LatheGeometry([
        new THREE.Vector2(0, -0.22),
        new THREE.Vector2(0.042, -0.18),
        new THREE.Vector2(0.034, 0),
        new THREE.Vector2(0.04, 0.2),
        new THREE.Vector2(0, 0.22),
      ], 12),
      hiltMat
    );

    // Sculpted beveled wing crossguard (zero BoxGeometry)
    const guardShape = new THREE.Shape();
    guardShape.moveTo(-0.24, 0.035);
    guardShape.quadraticCurveTo(0, -0.02, 0.24, 0.035);
    guardShape.lineTo(0.2, -0.03);
    guardShape.quadraticCurveTo(0, -0.06, -0.2, -0.03);
    guardShape.closePath();
    const guard = new THREE.Mesh(
      new THREE.ExtrudeGeometry(guardShape, {
        depth: 0.07,
        bevelEnabled: true,
        bevelThickness: 0.012,
        bevelSize: 0.012,
        bevelSegments: 2,
      }),
      hiltMat
    );
    guard.position.set(0, 0.24, -0.035);

    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(-0.075, 0);
    bladeShape.lineTo(0.075, 0);
    bladeShape.lineTo(0.055, 1.32);
    bladeShape.lineTo(0, 1.58);
    bladeShape.lineTo(-0.055, 1.32);
    bladeShape.closePath();
    const blade = new THREE.Mesh(
      new THREE.ExtrudeGeometry(bladeShape, {
        depth: 0.03,
        bevelEnabled: true,
        bevelThickness: 0.01,
        bevelSize: 0.01,
        bevelSegments: 2,
      }),
      bladeMat
    );
    blade.position.set(0, 0.26, -0.015);
    tipMarker.position.set(0, 1.78, 0);
    baseMarker.position.set(0, 0.4, 0);
    right.add(grip, guard, blade, tipMarker, baseMarker);
  } else {
    const buildDagger = (target: THREE.Group) => {
      const grip = new THREE.Mesh(
        createTaperedLimbGeometry(0.028, 0.022, 0.03, 0.16),
        hiltMat
      );
      grip.position.y = 0.08;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.014, 8, 16), bladeMat);
      ring.position.y = 0.09;
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.58, 8), bladeMat);
      blade.position.y = 0.4;
      target.add(grip, ring, blade);
    };
    buildDagger(right);
    buildDagger(left);
    tipMarker.position.set(0, 0.7, 0);
    baseMarker.position.set(0, 0.16, 0);
    right.add(tipMarker, baseMarker);
  }

  return { left, right, tipMarker, baseMarker };
}

export class PrinceRig {
  public readonly form: FormId;
  public readonly weapon: WeaponId;
  public readonly root: THREE.Group;
  public readonly trailMesh: THREE.Mesh;
  public readonly wraithUniforms: { uTime: { value: number } } | null;

  private hips: THREE.Group;
  private spine: THREE.Group;
  private chest: THREE.Group;
  private neck: THREE.Group;
  private headGroup: THREE.Group;
  private sashSegments: THREE.Group[];
  private hairLocks: THREE.Group[];
  private shoulderL: THREE.Group;
  private elbowL: THREE.Group;
  private shoulderR: THREE.Group;
  private elbowR: THREE.Group;
  private hipL: THREE.Group;
  private kneeL: THREE.Group;
  private hipR: THREE.Group;
  private kneeR: THREE.Group;
  private weaponMountR: THREE.Group;
  private tipMarker: THREE.Object3D;
  private baseMarker: THREE.Object3D;
  private auraRing: THREE.Mesh | null = null;
  private trailPoints: Array<{ tip: THREE.Vector3; base: THREE.Vector3 }> = [];

  constructor(form: FormId = 'EXILE', weapon: WeaponId = 'SCIMITARS') {
    this.form = form;
    this.weapon = weapon;
    this.root = new THREE.Group();
    this.wraithUniforms = form === 'WRAITH' ? { uTime: { value: 0 } } : null;

    const isWraith = form === 'WRAITH';
    const isAscetic = form === 'ASCETIC';

    const skinTex = createHighResSkinTextures(isWraith);
    const bronzeMaps = createSeamlessPbrMaps('bronze', 4, 1, 1);

    const skinMat = new THREE.MeshPhysicalMaterial({
      map: skinTex.map,
      bumpMap: skinTex.bumpMap,
      bumpScale: 0.018,
      roughness: isWraith ? 0.45 : 0.55,
      metalness: 0.04,
      sheen: 0.25,
      sheenRoughness: 0.65,
      sheenColor: new THREE.Color(isWraith ? 0xf97316 : 0xffe0c4),
      emissive: isWraith ? 0x9a2008 : 0x000000,
      emissiveIntensity: isWraith ? 0.6 : 0,
    });

    const armorMat = new THREE.MeshStandardMaterial({
      map: bronzeMaps.map,
      roughnessMap: bronzeMaps.roughnessMap,
      bumpMap: bronzeMaps.bumpMap,
      bumpScale: 0.025,
      color: isAscetic ? 0x3b3556 : isWraith ? 0x2b110c : 0x7a5c3a,
      roughness: isAscetic ? 0.34 : 0.58,
      metalness: isAscetic ? 0.82 : 0.55,
      emissive: isWraith ? 0x7c1d07 : 0x000000,
      emissiveIntensity: isWraith ? 0.62 : 0,
    });

    // Safe custom varying injection for Wraith pulsing magma veins (zero vViewPosition dependency)
    if (isWraith && this.wraithUniforms) {
      const uniformsRef = this.wraithUniforms;
      armorMat.onBeforeCompile = (shader) => {
        shader.uniforms.uTime = uniformsRef.uTime;
        shader.vertexShader =
          `varying vec3 vWraithLocalPos;\n` +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>\n vWraithLocalPos = position;`
          );
        shader.fragmentShader =
          `uniform float uTime;\nvarying vec3 vWraithLocalPos;\n` +
          shader.fragmentShader.replace(
            '#include <emissivemap_fragment>',
            `#include <emissivemap_fragment>
             float vein = sin(vWraithLocalPos.y * 18.0 + uTime * 5.0 + sin(vWraithLocalPos.x * 14.0));
             float pulse = smoothstep(0.35, 0.95, vein);
             totalEmissiveRadiance += vec3(1.0, 0.42, 0.08) * pulse * 0.95;`
          );
      };
    }

    const metalMat = new THREE.MeshStandardMaterial({
      map: bronzeMaps.map,
      roughnessMap: bronzeMaps.roughnessMap,
      color: isAscetic ? 0x8b7cc8 : isWraith ? 0xd97706 : 0xb0874a,
      metalness: 0.9,
      roughness: 0.24,
    });

    const leatherMat = new THREE.MeshStandardMaterial({
      color: isAscetic ? 0x221d2d : 0x382018,
      roughness: 0.78,
      metalness: 0.14,
    });

    const sashMat = new THREE.MeshPhysicalMaterial({
      color: isWraith ? 0xf97316 : isAscetic ? 0x6d28d9 : 0xa31c24,
      roughness: 0.76,
      metalness: 0.06,
      sheen: 0.55,
      sheenColor: new THREE.Color(isWraith ? 0xfdba74 : 0xfca5a5),
      emissive: isWraith ? 0xc2410c : 0x260406,
      emissiveIntensity: isWraith ? 0.65 : 0.18,
    });

    // 1. Hierarchical Body Joints
    this.hips = new THREE.Group();
    this.hips.position.y = 0.88;
    this.root.add(this.hips);

    this.spine = new THREE.Group();
    this.hips.add(this.spine);

    // Sculpted tapered waist/pelvis (LatheGeometry, zero raw cylinder)
    const pelvisPts = [
      new THREE.Vector2(0, -0.12),
      new THREE.Vector2(isAscetic ? 0.22 : 0.18, -0.09),
      new THREE.Vector2(isAscetic ? 0.24 : 0.19, 0.0),
      new THREE.Vector2(isAscetic ? 0.21 : 0.16, 0.12),
      new THREE.Vector2(0, 0.14),
    ];
    const pelvis = new THREE.Mesh(new THREE.LatheGeometry(pelvisPts, 16), leatherMat);
    pelvis.scale.set(0.86, 1, 1.12);
    pelvis.castShadow = true;
    this.hips.add(pelvis);

    // Tattered multi-segment crimson waist sash
    this.sashSegments = [];
    let sashParent: THREE.Group = this.hips;
    for (let i = 0; i < 3; i++) {
      const segPivot = new THREE.Group();
      segPivot.position.set(i === 0 ? -0.14 : 0, i === 0 ? -0.04 : -0.26, 0);
      const sashShape = new THREE.Shape();
      const w = 0.13 - i * 0.022;
      sashShape.moveTo(-w, 0);
      sashShape.lineTo(w, 0);
      sashShape.quadraticCurveTo(w * 0.85, -0.22, w * 0.5, -0.28);
      sashShape.lineTo(-w * 0.65, -0.26);
      sashShape.closePath();
      const cloth = new THREE.Mesh(
        new THREE.ExtrudeGeometry(sashShape, {
          depth: 0.024,
          bevelEnabled: true,
          bevelThickness: 0.008,
          bevelSize: 0.008,
          bevelSegments: 2,
        }),
        sashMat
      );
      cloth.rotation.y = Math.PI / 2;
      cloth.position.x = -0.012;
      segPivot.add(cloth);
      sashParent.add(segPivot);
      this.sashSegments.push(segPivot);
      sashParent = segPivot;
    }

    // Sculpted Anatomical Chest (ribcage, pectorals, tapered waist)
    this.chest = new THREE.Group();
    this.chest.position.y = 0.15;
    this.spine.add(this.chest);

    const torsoPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(isAscetic ? 0.2 : 0.155, 0.02),
      new THREE.Vector2(isAscetic ? 0.24 : 0.185, 0.2),
      new THREE.Vector2(isAscetic ? 0.3 : 0.245, 0.42),
      new THREE.Vector2(isAscetic ? 0.2 : 0.145, 0.56),
      new THREE.Vector2(0.0, 0.58),
    ];
    const torsoMesh = new THREE.Mesh(
      new THREE.LatheGeometry(torsoPts, 18),
      isAscetic || isWraith ? armorMat : skinMat
    );
    torsoMesh.scale.set(0.84, 1, 1.15);
    torsoMesh.castShadow = true;
    this.chest.add(torsoMesh);

    // Sculpted bronze/obsidian chest straps & medallion buckle
    const strapGeo = new THREE.TorusGeometry(isAscetic ? 0.245 : 0.21, 0.024, 8, 22);
    const strap1 = new THREE.Mesh(strapGeo, isAscetic ? metalMat : leatherMat);
    strap1.position.y = 0.29;
    strap1.rotation.set(0.42, 0, 0.55);
    const strap2 = new THREE.Mesh(strapGeo, isAscetic ? metalMat : leatherMat);
    strap2.position.y = 0.29;
    strap2.rotation.set(-0.42, 0, -0.55);

    const bucklePts = [
      new THREE.Vector2(0, -0.015),
      new THREE.Vector2(0.055, -0.01),
      new THREE.Vector2(0.06, 0.008),
      new THREE.Vector2(0, 0.018),
    ];
    const buckle = new THREE.Mesh(new THREE.LatheGeometry(bucklePts, 14), metalMat);
    buckle.rotation.z = -Math.PI / 2;
    buckle.position.set(0.185, 0.29, 0);
    this.chest.add(strap1, strap2, buckle);

    // Layered Dark Bronze / Heavy Ascetic Pauldrons (sculpted dome + extruded flanged rim)
    const makePauldron = (side: number) => {
      const pGroup = new THREE.Group();
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(
          isAscetic ? 0.21 : 0.15,
          16,
          12,
          0,
          Math.PI * 2,
          0,
          Math.PI * 0.62
        ),
        metalMat
      );
      cap.scale.set(1.1, 0.85, 1.0);
      cap.castShadow = true;
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(isAscetic ? 0.195 : 0.145, 0.02, 8, 18),
        metalMat
      );
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.015;
      pGroup.add(cap, rim);

      if (isAscetic) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.18, 8), metalMat);
        spike.position.set(0, 0.16, side * 0.04);
        spike.rotation.x = side * 0.35;
        pGroup.add(spike);
      }

      pGroup.position.set(0, 0.45, side * (isAscetic ? 0.28 : 0.235));
      pGroup.rotation.x = side * 0.28;
      return pGroup;
    };
    this.chest.add(makePauldron(-1), makePauldron(1));

    // 2. Sculpted Head & 1024x1024 Detailed Face
    this.neck = new THREE.Group();
    this.neck.position.y = 0.56;
    this.chest.add(this.neck);

    const neckMesh = new THREE.Mesh(
      createTaperedLimbGeometry(0.068, 0.072, 0.088, 0.15),
      skinMat
    );
    neckMesh.position.y = 0.14;
    this.neck.add(neckMesh);

    this.headGroup = new THREE.Group();
    this.headGroup.position.y = 0.21;
    this.neck.add(this.headGroup);

    // Sculpted anatomical cranium, brow ridge, cheekbones, nose bridge, and jawline
    const headMesh = new THREE.Mesh(createSculptedHeadGeometry(), skinMat);
    headMesh.castShadow = true;
    this.headGroup.add(headMesh);

    // Sculpted ears
    const earShape = new THREE.Shape();
    earShape.ellipse(0, 0, 0.018, 0.032, 0, Math.PI * 2, false, 0);
    const earGeo = new THREE.ExtrudeGeometry(earShape, {
      depth: 0.012,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 2,
    });
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(earGeo, skinMat);
      ear.position.set(-0.01, -0.005, side * 0.13);
      ear.rotation.y = side * 0.22;
      this.headGroup.add(ear);
    }

    // Subtle specular iris highlight overlays (matches 1024x1024 painted eyes)
    const eyeGlowMat = new THREE.MeshStandardMaterial({
      color: isWraith ? 0xffedd5 : 0xfbbf24,
      emissive: isWraith ? 0xf97316 : 0xd97706,
      emissiveIntensity: isWraith ? 2.4 : 0.9,
      roughness: 0.15,
    });
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), eyeGlowMat);
      eye.scale.set(0.65, 0.7, 1.1);
      eye.position.set(0.134, 0.012, side * 0.044);
      this.headGroup.add(eye);
    }

    // Layered dark windswept hair locks (or Iron Ascetic crested war-helm)
    this.hairLocks = [];
    if (isAscetic) {
      const helm = new THREE.Mesh(
        new THREE.SphereGeometry(0.168, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.65),
        metalMat
      );
      helm.position.y = 0.025;
      const crest = new THREE.Mesh(
        new THREE.TorusGeometry(0.155, 0.026, 8, 20, Math.PI),
        metalMat
      );
      crest.position.set(-0.015, 0.06, 0);
      this.headGroup.add(helm, crest);
    } else {
      const hairMat = new THREE.MeshStandardMaterial({
        color: isWraith ? 0x26100a : 0x131015,
        roughness: 0.68,
        metalness: 0.14,
      });
      const hairCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.158, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
        hairMat
      );
      hairCap.position.set(-0.016, 0.024, 0);
      this.headGroup.add(hairCap);

      for (let i = 0; i < 8; i++) {
        const lockPivot = new THREE.Group();
        lockPivot.position.set(
          -0.075 - (i % 2) * 0.04,
          0.04 + (i % 3) * 0.022,
          (i - 3.5) * 0.034
        );
        const lockMesh = new THREE.Mesh(
          createTaperedLimbGeometry(0.026, 0.022, 0.004, 0.24),
          hairMat
        );
        lockMesh.rotation.z = -Math.PI * 0.3;
        lockPivot.add(lockMesh);
        this.headGroup.add(lockPivot);
        this.hairLocks.push(lockPivot);
      }
    }

    // 3. Articulated Tapered Upper & Lower Arms
    const buildArm = (side: number) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(0, 0.44, side * (isAscetic ? 0.28 : 0.235));
      const upper = new THREE.Mesh(
        createTaperedLimbGeometry(0.062, 0.066, 0.048, 0.3),
        isAscetic ? armorMat : skinMat
      );
      upper.castShadow = true;
      shoulder.add(upper);

      const elbow = new THREE.Group();
      elbow.position.y = -0.3;
      shoulder.add(elbow);

      const bracer = new THREE.Mesh(
        createTaperedLimbGeometry(0.056, 0.052, 0.036, 0.28),
        isAscetic ? metalMat : leatherMat
      );
      bracer.castShadow = true;
      elbow.add(bracer);

      const mount = new THREE.Group();
      mount.position.y = -0.27;
      mount.rotation.z = -Math.PI / 2;
      elbow.add(mount);

      return { shoulder, elbow, mount };
    };

    const armL = buildArm(-1);
    const armR = buildArm(1);
    this.shoulderL = armL.shoulder;
    this.elbowL = armL.elbow;
    this.shoulderR = armR.shoulder;
    this.elbowR = armR.elbow;
    this.chest.add(this.shoulderL, this.shoulderR);

    const weapons = buildWeaponMesh(weapon);
    armL.mount.add(weapons.left);
    armR.mount.add(weapons.right);
    this.weaponMountR = armR.mount;
    this.tipMarker = weapons.tipMarker;
    this.baseMarker = weapons.baseMarker;

    // 4. Articulated Tapered Thighs & Shins
    const buildLeg = (side: number) => {
      const hip = new THREE.Group();
      hip.position.set(0, -0.08, side * 0.125);
      const thigh = new THREE.Mesh(
        createTaperedLimbGeometry(0.09, 0.084, 0.062, 0.4),
        armorMat
      );
      thigh.castShadow = true;
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.y = -0.39;
      hip.add(knee);

      const shin = new THREE.Mesh(
        createTaperedLimbGeometry(0.068, 0.064, 0.044, 0.39),
        isAscetic ? metalMat : leatherMat
      );
      shin.castShadow = true;

      const boot = new THREE.Mesh(
        createTaperedLimbGeometry(0.052, 0.048, 0.032, 0.19),
        leatherMat
      );
      boot.rotation.z = Math.PI / 2;
      boot.position.set(0.11, -0.37, 0);
      knee.add(shin, boot);

      return { hip, knee };
    };

    const legL = buildLeg(-1);
    const legR = buildLeg(1);
    this.hipL = legL.hip;
    this.kneeL = legL.knee;
    this.hipR = legR.hip;
    this.kneeR = legR.knee;
    this.hips.add(this.hipL, this.hipR);

    // Optional Sand Wraith halo ring
    if (isWraith) {
      this.auraRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.65, 0.025, 8, 32),
        new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.72 })
      );
      this.auraRing.rotation.x = Math.PI / 2;
      this.auraRing.position.y = 0.25;
      this.hips.add(this.auraRing);
    }

    // 5. Volumetric Golden-Sand Blade Trail Ribbon
    const maxPts = 14;
    const positions = new Float32Array(maxPts * 2 * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const indices: number[] = [];
    for (let i = 0; i < maxPts - 1; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
    geo.setIndex(indices);
    this.trailMesh = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({
        color:
          weapon === 'CHRONO_DAGGERS'
            ? 0x38bdf8
            : weapon === 'WHIP_BLADE'
            ? 0x34d399
            : 0xfbbf24,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.trailMesh.frustumCulled = false;
    this.trailMesh.visible = false;
  }

  public updateAnimation(params: PrinceAnimParams, dt: number, elapsed: number) {
    if (this.wraithUniforms) {
      this.wraithUniforms.uTime.value = elapsed;
    }

    const damp = (cur: number, target: number, lambda: number) =>
      THREE.MathUtils.damp(cur, target, lambda, dt);
    const speedNorm = Math.min(1, Math.abs(params.vx) / 7.8);

    let spineTilt = 0;
    let hipY = 0.88;
    let shL = 0;
    let elL = 0.25;
    let shR = 0;
    let elR = 0.25;
    let hpL = 0;
    let knL = 0;
    let hpR = 0;
    let knR = 0;
    let headPitch = 0;

    if (params.cutscenePose) {
      const breathe = Math.sin(elapsed * 2.4) * 0.03;
      spineTilt = -0.05;
      shL = 0.15 + breathe;
      elL = 0.45;
      shR = -0.25 - breathe;
      elR = 0.55;
      headPitch = Math.sin(elapsed * 1.3) * 0.05;
    } else if (params.rolling) {
      this.hips.rotation.z = damp(this.hips.rotation.z, -elapsed * 18, 22);
      hipY = 0.65;
      hpL = 1.2;
      knL = -1.6;
      hpR = 1.2;
      knR = -1.6;
    } else {
      this.hips.rotation.z = damp(this.hips.rotation.z, params.wallRunning ? 0.28 : 0, 14);
      if (params.swinging) {
        shL = Math.PI - 0.15;
        shR = Math.PI - 0.15;
        elL = 0.15;
        elR = 0.15;
        hpL = -params.swingAngle * 0.4;
        hpR = -params.swingAngle * 0.4;
      } else if (!params.grounded) {
        spineTilt = 0.18;
        hpL = 0.55;
        knL = -0.85;
        hpR = -0.35;
        knR = -0.45;
        shL = 0.9;
        shR = -0.6;
      } else if (speedNorm > 0.15) {
        const cyc = elapsed * 13;
        const s = Math.sin(cyc);
        spineTilt = -0.28 * speedNorm;
        hipY = 0.88 - Math.abs(Math.cos(cyc)) * 0.07;
        hpL = s * 0.85;
        knL = Math.min(0, -Math.cos(cyc) * 0.9 - 0.25);
        hpR = -s * 0.85;
        knR = Math.min(0, Math.cos(cyc) * 0.9 - 0.25);
        shL = -s * 0.75;
        elL = 0.65;
        shR = s * 0.75;
        elR = 0.65;
      } else {
        const breathe = Math.sin(elapsed * 2.8) * 0.04;
        shL = 0.12 + breathe;
        shR = -0.14 - breathe;
        elL = 0.4;
        elR = 0.45;
      }

      if (params.attacking) {
        const p = params.attackProgress;
        const dir = params.comboStep % 2 === 0 ? 1 : -1;
        spineTilt = -0.32 * Math.sin(p * Math.PI);
        shR = (-1.6 + p * 3.1) * dir;
        elR = 0.25;
        shL = (-1.0 + p * 2.0) * -dir;
        elL = 0.35;
        if (this.weapon === 'WHIP_BLADE') {
          this.weaponMountR.scale.y = 1 + Math.sin(p * Math.PI) * 1.45;
        } else {
          this.weaponMountR.scale.y = 1;
        }
      } else {
        this.weaponMountR.scale.y = 1;
      }
    }

    this.hips.position.y = damp(this.hips.position.y, hipY, 16);
    this.spine.rotation.z = damp(this.spine.rotation.z, spineTilt, 14);
    this.headGroup.rotation.z = damp(this.headGroup.rotation.z, headPitch - spineTilt * 0.5, 10);

    this.shoulderL.rotation.z = damp(this.shoulderL.rotation.z, shL, 18);
    this.elbowL.rotation.z = damp(this.elbowL.rotation.z, elL, 18);
    this.shoulderR.rotation.z = damp(this.shoulderR.rotation.z, shR, 20);
    this.elbowR.rotation.z = damp(this.elbowR.rotation.z, elR, 20);

    this.hipL.rotation.z = damp(this.hipL.rotation.z, hpL, 16);
    this.kneeL.rotation.z = damp(this.kneeL.rotation.z, knL, 16);
    this.hipR.rotation.z = damp(this.hipR.rotation.z, hpR, 16);
    this.kneeR.rotation.z = damp(this.kneeR.rotation.z, knR, 16);

    const windLag = -params.vx * 0.04 * params.facing - Math.abs(params.vy) * 0.02;
    this.hairLocks.forEach((lock, idx) => {
      const flutter = Math.sin(elapsed * 8 + idx * 1.1) * 0.1;
      lock.rotation.z = damp(lock.rotation.z, windLag + flutter, 12);
    });
    this.sashSegments.forEach((seg, idx) => {
      const wave = Math.sin(elapsed * 7 - idx * 0.9) * 0.14;
      seg.rotation.z = damp(seg.rotation.z, -0.22 + windLag * 0.9 + wave, 10);
    });

    if (this.auraRing) {
      this.auraRing.rotation.z += dt * 2.6;
    }

    if (params.attacking) {
      this.root.updateMatrixWorld(true);
      this.tipMarker.getWorldPosition(_tipWorld);
      this.baseMarker.getWorldPosition(_baseWorld);
      this.trailPoints.push({
        tip: _tipWorld.clone(),
        base: _baseWorld.clone(),
      });
      if (this.trailPoints.length > 14) this.trailPoints.shift();
    } else if (this.trailPoints.length > 0) {
      this.trailPoints.shift();
    }

    if (this.trailPoints.length >= 2) {
      this.trailMesh.visible = true;
      const posAttr = this.trailMesh.geometry.attributes.position as THREE.BufferAttribute;
      const count = this.trailPoints.length;
      for (let i = 0; i < 14; i++) {
        const pt = this.trailPoints[Math.min(i, count - 1)];
        posAttr.setXYZ(i * 2, pt.base.x, pt.base.y, pt.base.z);
        posAttr.setXYZ(i * 2 + 1, pt.tip.x, pt.tip.y, pt.tip.z);
      }
      posAttr.needsUpdate = true;
    } else {
      this.trailMesh.visible = false;
    }
  }

  public getFaceWorldPosition(out: THREE.Vector3): THREE.Vector3 {
    this.root.updateMatrixWorld(true);
    return this.headGroup.getWorldPosition(out);
  }

  public dispose() {
    this.root.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.geometry) {
        mesh.geometry.dispose();
      }
      if (mesh.material) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          const std = m as THREE.MeshStandardMaterial;
          std.map?.dispose();
          std.bumpMap?.dispose();
          std.roughnessMap?.dispose();
          std.normalMap?.dispose();
          std.dispose();
        }
      }
    });
    this.trailMesh.geometry.dispose();
    (this.trailMesh.material as THREE.Material).dispose();
  }
}
