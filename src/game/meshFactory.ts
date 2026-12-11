import * as THREE from 'three';
import { createSeamlessPbrMaps } from './pbrMaterials';
import { EnemyKind } from './types';

export interface EnemyRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torso: THREE.Mesh;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  cloak: THREE.Mesh;
  auraRing?: THREE.Mesh;
  shieldMesh?: THREE.Mesh;
}

function createTaperedLimb(
  topR: number,
  midR: number,
  botR: number,
  len: number
): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(topR * 0.85, -len * 0.05),
    new THREE.Vector2(topR, -len * 0.18),
    new THREE.Vector2(midR, -len * 0.48),
    new THREE.Vector2(botR * 1.05, -len * 0.82),
    new THREE.Vector2(botR, -len * 0.94),
    new THREE.Vector2(0, -len),
  ];
  return new THREE.LatheGeometry(pts, 12);
}

function createEnemyHeadGeometry(kind: EnemyKind): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.17, 22, 18);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i); // +X forward
    let y = pos.getY(i); // +Y up
    let z = pos.getZ(i); // +/-Z sides

    x *= kind === 'colossus' ? 1.08 : 1.02;
    y *= kind === 'vespera' ? 1.18 : 1.15;
    z *= kind === 'brute' ? 1.05 : 0.92;

    if (y < -0.02) {
      const jawT = Math.min(1, (-y - 0.02) / 0.16);
      z *= 1.0 - jawT * (kind === 'skeleton' ? 0.5 : 0.36);
      if (x > 0) x += jawT * 0.032;
    }

    if (x > 0.05) {
      // Menacing brow ridge
      const brow = Math.exp(-Math.pow((y - 0.04) / 0.025, 2));
      x += brow * 0.024;
      // Eye socket indentation
      const sockL = Math.exp(-Math.pow((y - 0.01) / 0.022, 2) - Math.pow((z - 0.052) / 0.028, 2));
      const sockR = Math.exp(-Math.pow((y - 0.01) / 0.022, 2) - Math.pow((z + 0.052) / 0.028, 2));
      x -= (sockL + sockR) * 0.026;
      // Nasal crest
      const nose = Math.exp(-Math.pow(z / 0.02, 2)) * Math.exp(-Math.pow(y / 0.035, 2));
      x += nose * 0.028;
    }

    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function createCurvedBladeGeometry(length: number, width: number, curve: number): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-width * 0.45, 0);
  s.quadraticCurveTo(width * curve, length * 0.55, width * 0.25, length);
  s.lineTo(-width * 0.4, length * 0.84);
  s.quadraticCurveTo(width * (curve * 0.35), length * 0.45, -width * 0.55, 0);
  s.closePath();
  return new THREE.ExtrudeGeometry(s, {
    depth: 0.026,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
}

function createCloakGeometry(width: number, height: number): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-width * 0.36, 0);
  s.lineTo(width * 0.36, 0);
  s.quadraticCurveTo(width * 0.55, -height * 0.65, width * 0.48, -height);
  s.lineTo(width * 0.16, -height * 0.86);
  s.lineTo(0, -height * 1.03);
  s.lineTo(-width * 0.18, -height * 0.88);
  s.lineTo(-width * 0.48, -height);
  s.quadraticCurveTo(-width * 0.55, -height * 0.65, -width * 0.36, 0);
  return new THREE.ExtrudeGeometry(s, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 1,
  });
}

export function createEnemyRig(kind: EnemyKind): EnemyRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const isBoss = kind === 'vespera' || kind === 'colossus' || kind === 'architect';
  const scale =
    kind === 'colossus'
      ? 2.3
      : kind === 'architect'
      ? 1.58
      : kind === 'vespera'
      ? 1.28
      : kind === 'brute'
      ? 1.3
      : 1.02;

  const bronzeMaps = createSeamlessPbrMaps('bronze', 4, 1, 1);

  const primaryColor =
    kind === 'skeleton'
      ? 0xd6cfc2
      : kind === 'vespera'
      ? 0x4c1d95
      : kind === 'brute'
      ? 0x451f12
      : kind === 'assassin'
      ? 0x1e293b
      : kind === 'royal_guard'
      ? 0x7f1d1d
      : kind === 'colossus'
      ? 0x1c0812
      : kind === 'architect'
      ? 0x2e1f14
      : 0x5c3a2a;

  const accentColor =
    kind === 'vespera'
      ? 0xc084fc
      : kind === 'colossus'
      ? 0xf43f5e
      : kind === 'architect'
      ? 0xfbbf24
      : kind === 'assassin'
      ? 0x38bdf8
      : kind === 'royal_guard'
      ? 0xeab308
      : 0xc26e28;

  const bodyMat = new THREE.MeshStandardMaterial({
    map: bronzeMaps.map,
    roughnessMap: bronzeMaps.roughnessMap,
    color: primaryColor,
    roughness: isBoss ? 0.36 : 0.62,
    metalness: isBoss || kind === 'brute' || kind === 'royal_guard' ? 0.72 : 0.28,
    emissive: isBoss ? accentColor : 0x000000,
    emissiveIntensity: isBoss ? 0.25 : 0,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    roughness: 0.24,
    metalness: 0.88,
    emissive: accentColor,
    emissiveIntensity: isBoss ? 1.15 : 0.28,
  });

  const cloakMat = new THREE.MeshPhysicalMaterial({
    color: kind === 'vespera' ? 0x3b0764 : kind === 'colossus' ? 0x380818 : 0x2a1820,
    roughness: 0.82,
    sheen: 0.4,
    sheenColor: new THREE.Color(accentColor),
    emissive: isBoss ? accentColor : 0x000000,
    emissiveIntensity: isBoss ? 0.22 : 0,
  });

  // Sculpted muscular/armored torso
  const shoulderW = kind === 'brute' || kind === 'colossus' ? 0.34 : 0.27;
  const waistW = kind === 'skeleton' ? 0.13 : kind === 'vespera' ? 0.14 : 0.18;
  const torsoPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(waistW, 0.03),
    new THREE.Vector2(waistW * 1.15, 0.26),
    new THREE.Vector2(shoulderW, 0.56),
    new THREE.Vector2(shoulderW * 0.65, 0.72),
    new THREE.Vector2(0, 0.76),
  ];
  const torso = new THREE.Mesh(new THREE.LatheGeometry(torsoPts, 16), bodyMat);
  torso.scale.set(0.84, 1, 1.16);
  torso.position.y = 0.74;
  torso.castShadow = true;
  bodyPivot.add(torso);

  // Sculpted pelvis
  const pelvis = new THREE.Mesh(
    createTaperedLimb(waistW * 1.05, waistW * 1.12, waistW * 0.75, 0.22),
    bodyMat
  );
  pelvis.position.y = 0.82;
  pelvis.scale.set(0.85, 1, 1.15);
  bodyPivot.add(pelvis);

  const belt = new THREE.Mesh(new THREE.TorusGeometry(waistW * 1.18, 0.04, 8, 18), accentMat);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.07;
  torso.add(belt);

  // Sculpted Pauldrons
  for (const side of [-1, 1]) {
    const pCap = new THREE.Mesh(
      new THREE.SphereGeometry(
        kind === 'brute' || isBoss ? 0.19 : 0.13,
        14,
        10,
        0,
        Math.PI * 2,
        0,
        Math.PI * 0.6
      ),
      accentMat
    );
    pCap.position.set(0, 1.44, side * (shoulderW + 0.05));
    pCap.rotation.x = side * 0.28;
    pCap.castShadow = true;
    bodyPivot.add(pCap);
  }

  // Sculpted Head with brow, orbital sockets, nose & jaw
  const head = new THREE.Group();
  head.position.set(0, 1.66, 0);
  const skull = new THREE.Mesh(createEnemyHeadGeometry(kind), bodyMat);
  skull.castShadow = true;
  head.add(skull);

  if (kind === 'architect') {
    // Sun-crown & brass mask
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.22, 6), accentMat);
      spike.position.set(Math.cos(a) * 0.14, 0.2, Math.sin(a) * 0.14);
      spike.rotation.z = -Math.cos(a) * 0.25;
      spike.rotation.x = Math.sin(a) * 0.25;
      head.add(spike);
    }
  } else if (kind === 'vespera' || kind === 'royal_guard') {
    const crown = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.34, 8), accentMat);
    crown.position.y = 0.23;
    head.add(crown);
  } else if (kind === 'colossus' || kind === 'brute') {
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.28, 8), accentMat);
      horn.position.set(0.02, 0.16, side * 0.13);
      horn.rotation.x = side * 0.45;
      horn.rotation.z = -0.25;
      head.add(horn);
    }
  }

  const eyeGlow = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 2.3,
  });
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), eyeGlow);
    eye.position.set(0.148, 0.015, side * 0.055);
    head.add(eye);
  }
  bodyPivot.add(head);

  // Flowing tattered cloak (ExtrudeGeometry)
  const cloak = new THREE.Mesh(
    createCloakGeometry(shoulderW * 1.9, isBoss ? 1.18 : 0.85),
    cloakMat
  );
  cloak.rotation.y = -Math.PI / 2;
  cloak.position.set(-0.22, 1.44, 0);
  cloak.rotation.z = 0.18;
  bodyPivot.add(cloak);

  // Tapered organic limbs (zero raw cylinders/capsules)
  const makeTaperedRigLimb = (topR: number, midR: number, botR: number, len: number) => {
    const g = new THREE.Group();
    const m = new THREE.Mesh(createTaperedLimb(topR, midR, botR, len), bodyMat);
    m.castShadow = true;
    g.add(m);
    return g;
  };

  const armThick = kind === 'brute' || kind === 'colossus' ? 0.082 : 0.058;
  const armL = makeTaperedRigLimb(armThick, armThick * 0.9, armThick * 0.62, 0.56);
  armL.position.set(0, 1.42, -(shoulderW + 0.06));
  const armR = makeTaperedRigLimb(armThick, armThick * 0.9, armThick * 0.62, 0.56);
  armR.position.set(0, 1.42, shoulderW + 0.06);

  const legThick = kind === 'skeleton' ? 0.056 : 0.085;
  const legL = makeTaperedRigLimb(legThick, legThick * 0.84, legThick * 0.52, 0.72);
  legL.position.set(0, 0.74, -0.14);
  const legR = makeTaperedRigLimb(legThick, legThick * 0.84, legThick * 0.52, 0.72);
  legR.position.set(0, 0.74, 0.14);
  bodyPivot.add(armL, armR, legL, legR);

  // Curved ExtrudeGeometry weapon (ZERO BoxGeometry!)
  const weaponGroupR = new THREE.Group();
  const bladeLen = kind === 'architect' ? 1.68 : kind === 'colossus' ? 1.45 : 0.96;
  const bladeGeo = createCurvedBladeGeometry(bladeLen, isBoss ? 0.14 : 0.09, 1.35);
  const blade = new THREE.Mesh(bladeGeo, accentMat);
  blade.position.set(0, 0, -0.013);
  const hilt = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.016, 6, 12, Math.PI), accentMat);
  weaponGroupR.add(blade, hilt);
  weaponGroupR.position.set(0, -0.54, 0);
  weaponGroupR.rotation.z = -Math.PI / 2;
  armR.add(weaponGroupR);

  let shieldMesh: THREE.Mesh | undefined;
  if (kind === 'brute' || kind === 'royal_guard') {
    const shieldShape = new THREE.Shape();
    shieldShape.moveTo(0, 0.44);
    shieldShape.quadraticCurveTo(0.38, 0.36, 0.34, -0.1);
    shieldShape.quadraticCurveTo(0.18, -0.42, 0, -0.48);
    shieldShape.quadraticCurveTo(-0.18, -0.42, -0.34, -0.1);
    shieldShape.quadraticCurveTo(-0.38, 0.36, 0, 0.44);
    shieldMesh = new THREE.Mesh(
      new THREE.ExtrudeGeometry(shieldShape, {
        depth: 0.07,
        bevelEnabled: true,
        bevelThickness: 0.02,
        bevelSize: 0.02,
        bevelSegments: 2,
      }),
      accentMat
    );
    shieldMesh.rotation.y = Math.PI / 2;
    shieldMesh.position.set(0.14, -0.25, 0);
    armL.add(shieldMesh);
  }

  let auraRing: THREE.Mesh | undefined;
  if (isBoss) {
    auraRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.92, 0.04, 8, 32),
      new THREE.MeshBasicMaterial({ color: accentColor, transparent: true, opacity: 0.72 })
    );
    auraRing.rotation.x = Math.PI / 2;
    auraRing.position.y = 0.95;
    bodyPivot.add(auraRing);
  }

  bodyPivot.scale.setScalar(scale);

  return {
    root,
    bodyPivot,
    torso,
    head,
    armL,
    armR,
    legL,
    legR,
    cloak,
    auraRing,
    shieldMesh,
  };
}

export function createUrnMesh(kind: 'sand' | 'health'): THREE.Group {
  const group = new THREE.Group();
  const pts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.2, 0),
    new THREE.Vector2(0.34, 0.3),
    new THREE.Vector2(0.3, 0.56),
    new THREE.Vector2(0.14, 0.72),
    new THREE.Vector2(0.22, 0.84),
    new THREE.Vector2(0, 0.84),
  ];
  const body = new THREE.Mesh(
    new THREE.LatheGeometry(pts, 14),
    new THREE.MeshStandardMaterial({
      color: kind === 'sand' ? 0x7c5c2b : 0x6b2121,
      roughness: 0.45,
      metalness: 0.3,
    })
  );
  const band = new THREE.Mesh(
    new THREE.TorusGeometry(0.32, 0.04, 6, 16),
    new THREE.MeshStandardMaterial({
      color: kind === 'sand' ? 0xfbbf24 : 0xef4444,
      emissive: kind === 'sand' ? 0xd97706 : 0xb91c1c,
      emissiveIntensity: 1.6,
    })
  );
  band.rotation.x = Math.PI / 2;
  band.position.y = 0.42;
  group.add(body, band);
  return group;
}

export function createLoreShrineMesh(accentHex: string): {
  group: THREE.Group;
  crystal: THREE.Mesh;
} {
  const group = new THREE.Group();
  const relief = createSeamlessPbrMaps('relief', 4, 1, 1);
  const stelePts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.55, 0),
    new THREE.Vector2(0.45, 0.25),
    new THREE.Vector2(0.34, 1.35),
    new THREE.Vector2(0.42, 1.5),
    new THREE.Vector2(0, 1.55),
  ];
  const stele = new THREE.Mesh(
    new THREE.LatheGeometry(stelePts, 10),
    new THREE.MeshStandardMaterial({
      map: relief.map,
      bumpMap: relief.bumpMap,
      bumpScale: 0.04,
      roughness: 0.64,
      metalness: 0.28,
    })
  );
  const crystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.34, 0),
    new THREE.MeshStandardMaterial({
      color: accentHex,
      emissive: accentHex,
      emissiveIntensity: 2.0,
      metalness: 0.4,
      roughness: 0.15,
    })
  );
  crystal.position.y = 2.0;
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.52, 0.032, 8, 22),
    new THREE.MeshBasicMaterial({ color: accentHex, transparent: true, opacity: 0.78 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 2.0;
  group.add(stele, crystal, ring);
  return { group, crystal };
}

export function createIslandTerrainMesh(
  heightFn: (x: number, z: number) => number,
  maxAniso = 4
): {
  terrainMesh: THREE.Mesh;
  oceanMesh: THREE.Mesh;
  lavaMesh: THREE.Mesh;
  oceanUniforms: { uTime: { value: number } };
} {
  const segs = 160;
  const geo = new THREE.PlaneGeometry(600, 600, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = heightFn(x, z);
    pos.setY(i, y);

    if (y < 1.2) {
      c.setHex(0x7c6950); // Wet coastal sand
    } else if (x > 95 && z > -35 && z < 80) {
      // Eastern Foundry volcanic basalt
      c.setHex(y < 6.5 ? 0x993012 : 0x3a2622);
    } else if (z < -60 && Math.abs(x) < 60) {
      // Royal Throne & Astral Spire pale carved stone
      c.setHex(y > 28 ? 0x877c92 : 0x62586c);
    } else if (x < -118) {
      // Western Cliffs / Hall of Whispers slate-sandstone
      c.setHex(0x524861);
    } else {
      // Central & Courtyard weathered sandstone & mossy stone
      c.setHex(0x595348);
    }
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const sandstone = createSeamlessPbrMaps('sandstone', maxAniso, 38, 38);
  const terrainMat = new THREE.MeshStandardMaterial({
    map: sandstone.map,
    bumpMap: sandstone.bumpMap,
    roughnessMap: sandstone.roughnessMap,
    bumpScale: 0.09,
    vertexColors: true,
    roughness: 0.86,
    metalness: 0.1,
  });

  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.receiveShadow = true;

  // Vast animated stormy ocean extending well past the island perimeter (1800x1800)
  const oceanUniforms = { uTime: { value: 0 } };
  const oceanGeo = new THREE.PlaneGeometry(1800, 1800, 72, 72);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMat = new THREE.MeshStandardMaterial({
    color: 0x0b1f33,
    roughness: 0.18,
    metalness: 0.78,
    transparent: true,
    opacity: 0.94,
  });
  oceanMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = oceanUniforms.uTime;
    shader.vertexShader =
      `uniform float uTime;\nvarying vec3 vOceanWorldPos;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float w1 = sin(position.x * 0.045 + uTime * 1.45) * cos(position.z * 0.04 + uTime * 1.1);
         float w2 = sin((position.x + position.z) * 0.08 - uTime * 2.1);
         transformed.y += w1 * 0.38 + w2 * 0.16;
         vOceanWorldPos = transformed;`
      );
    shader.fragmentShader =
      `uniform float uTime;\nvarying vec3 vOceanWorldPos;\n` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         float distCoast = length(vOceanWorldPos.xz);
         float foamBand = smoothstep(235.0, 265.0, distCoast) * (1.0 - smoothstep(265.0, 295.0, distCoast));
         float surfWave = 0.5 + 0.5 * sin(distCoast * 0.45 - uTime * 3.2);
         diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.45, 0.56, 0.64), foamBand * surfWave * 0.55);`
      );
  };
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.position.y = 0.05;

  // Molten lava river in Eastern Foundry trench
  const lavaSet = createSeamlessPbrMaps('lava', maxAniso, 3, 9);
  const lavaGeo = new THREE.PlaneGeometry(24, 72, 1, 1);
  lavaGeo.rotateX(-Math.PI / 2);
  const lavaMat = new THREE.MeshStandardMaterial({
    map: lavaSet.map,
    emissive: 0xea580c,
    emissiveIntensity: 1.85,
    roughness: 0.28,
  });
  const lavaMesh = new THREE.Mesh(lavaGeo, lavaMat);
  lavaMesh.position.set(126, 6.2, 22);

  return { terrainMesh, oceanMesh, lavaMesh, oceanUniforms };
}

function createPointedArchwayMesh(
  width: number,
  height: number,
  depth: number,
  mat: THREE.Material
): THREE.Mesh {
  const outerW = width * 0.5 + 1.4;
  const innerW = width * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-outerW, 0);
  shape.lineTo(-outerW, height * 0.72);
  shape.quadraticCurveTo(-outerW * 0.65, height * 1.05, 0, height * 1.12);
  shape.quadraticCurveTo(outerW * 0.65, height * 1.05, outerW, height * 0.72);
  shape.lineTo(outerW, 0);
  shape.lineTo(innerW, 0);
  shape.lineTo(innerW, height * 0.64);
  shape.quadraticCurveTo(innerW * 0.55, height * 0.9, 0, height * 0.94);
  shape.quadraticCurveTo(-innerW * 0.55, height * 0.9, -innerW, height * 0.64);
  shape.lineTo(-innerW, 0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.1,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -depth * 0.5);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function createOpenWorldLandmarks(maxAniso = 4): {
  group: THREE.Group;
  rotatingGears: THREE.Object3D[];
  waterfallMeshes: THREE.Mesh[];
  torchPositions: Array<[number, number, number]>;
} {
  const group = new THREE.Group();
  const rotatingGears: THREE.Object3D[] = [];
  const waterfallMeshes: THREE.Mesh[] = [];
  const torchPositions: Array<[number, number, number]> = [];

  const sandstone = createSeamlessPbrMaps('sandstone', maxAniso, 2, 2);
  const cobble = createSeamlessPbrMaps('cobblestone', maxAniso, 2, 2);
  const bronze = createSeamlessPbrMaps('bronze', maxAniso, 1, 1);
  const basalt = createSeamlessPbrMaps('basalt', maxAniso, 2, 2);
  const relief = createSeamlessPbrMaps('relief', maxAniso, 1, 2);
  const wood = createSeamlessPbrMaps('wood', maxAniso, 2, 2);
  const lavaFallTex = createSeamlessPbrMaps('lava', maxAniso, 1, 4);

  const woodMat = new THREE.MeshStandardMaterial({
    map: wood.map,
    bumpMap: wood.bumpMap,
    roughnessMap: wood.roughnessMap,
    bumpScale: 0.05,
    roughness: 0.85,
    metalness: 0.08,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    map: bronze.map,
    roughnessMap: bronze.roughnessMap,
    color: 0xc8953e,
    metalness: 0.86,
    roughness: 0.24,
  });
  const sandstoneMat = new THREE.MeshStandardMaterial({
    map: sandstone.map,
    bumpMap: sandstone.bumpMap,
    roughnessMap: sandstone.roughnessMap,
    bumpScale: 0.06,
    color: 0xb9a188,
    roughness: 0.78,
    metalness: 0.14,
  });
  const reliefMat = new THREE.MeshStandardMaterial({
    map: relief.map,
    bumpMap: relief.bumpMap,
    roughnessMap: relief.roughnessMap,
    bumpScale: 0.07,
    color: 0x9b8e9a,
    roughness: 0.68,
    metalness: 0.18,
  });
  const cobbleMat = new THREE.MeshStandardMaterial({
    map: cobble.map,
    bumpMap: cobble.bumpMap,
    roughnessMap: cobble.roughnessMap,
    bumpScale: 0.05,
    roughness: 0.5,
    metalness: 0.18,
  });
  const basaltMat = new THREE.MeshStandardMaterial({
    map: basalt.map,
    bumpMap: basalt.bumpMap,
    roughnessMap: basalt.roughnessMap,
    bumpScale: 0.08,
    roughness: 0.88,
    metalness: 0.16,
  });
  const sailMat = new THREE.MeshPhysicalMaterial({
    color: 0x2a2420,
    roughness: 0.9,
    sheen: 0.35,
    side: THREE.DoubleSide,
  });

  // 1. SOUTH COAST (0, +210): Wrecked Black Wooden Galleon + Wooden Pier Docks + Cargo
  const galleon = new THREE.Group();
  galleon.position.set(-18, 1.1, 214);
  galleon.rotation.set(0.14, 0.44, -0.2);

  // Curved ribbed ship hull via ExtrudeGeometry cross-section
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-3.8, 2.2);
  hullShape.quadraticCurveTo(-3.5, -1.2, 0, -2.1);
  hullShape.quadraticCurveTo(3.5, -1.2, 3.8, 2.2);
  hullShape.lineTo(3.2, 2.4);
  hullShape.quadraticCurveTo(2.9, -0.7, 0, -1.5);
  hullShape.quadraticCurveTo(-2.9, -0.7, -3.2, 2.4);
  hullShape.closePath();
  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 17,
    bevelEnabled: true,
    bevelThickness: 0.25,
    bevelSize: 0.2,
    bevelSegments: 2,
  });
  hullGeo.translate(0, 0, -8.5);
  const hull = new THREE.Mesh(hullGeo, woodMat);
  hull.castShadow = true;
  hull.receiveShadow = true;

  const deck = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 15, 10, 1, false, 0, Math.PI), woodMat);
  deck.rotation.z = Math.PI / 2;
  deck.rotation.y = Math.PI / 2;
  deck.scale.set(1, 0.25, 1);
  deck.position.y = 1.6;

  const prow = new THREE.Mesh(new THREE.ConeGeometry(3.2, 7.8, 6), woodMat);
  prow.rotation.x = -Math.PI / 2;
  prow.position.set(0, 1.2, -11.4);

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.48, 15, 12), woodMat);
  mast.position.set(0, 7.2, -1);
  mast.rotation.z = 0.18;
  const mast2 = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.38, 11, 10), woodMat);
  mast2.position.set(0, 5.2, 4.5);
  mast2.rotation.z = -0.14;
  const yardarm = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 9.2, 8), woodMat);
  yardarm.rotation.z = Math.PI / 2 + 0.15;
  yardarm.position.set(0.8, 10.6, -1);

  // Tattered billowed sail
  const sailShape = new THREE.Shape();
  sailShape.moveTo(-4.2, 0);
  sailShape.lineTo(4.2, 0);
  sailShape.quadraticCurveTo(3.4, -3.5, 2.2, -5.2);
  sailShape.lineTo(0, -4.1);
  sailShape.lineTo(-2.6, -5.4);
  sailShape.quadraticCurveTo(-3.8, -3.2, -4.2, 0);
  const sail = new THREE.Mesh(new THREE.ShapeGeometry(sailShape), sailMat);
  sail.position.set(0.7, 10.5, -0.7);

  const lantern = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.45, 0),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 2.1,
    })
  );
  lantern.position.set(0, 3.4, 8.6);
  galleon.add(hull, deck, prow, mast, mast2, yardarm, sail, lantern);
  group.add(galleon);

  // Shore Wooden Dock Pier (10, 1.2, 224)
  const dock = new THREE.Group();
  dock.position.set(11, 1.3, 224);
  dock.rotation.y = -0.2;
  for (let p = 0; p < 6; p++) {
    const pz = p * 2.2 - 5;
    const plank = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 5.4, 6), woodMat);
    plank.rotation.z = Math.PI / 2;
    plank.scale.set(0.35, 1, 2.4);
    plank.position.set(0, 0.5, pz);
    dock.add(plank);
    if (p % 2 === 0) {
      for (const px of [-2.2, 2.2]) {
        const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 3.8, 8), woodMat);
        piling.position.set(px, -0.5, pz);
        dock.add(piling);
      }
    }
  }
  group.add(dock);

  // 2. LOWER RUINS (0, +138) & SUNKEN CATACOMBS ARCH (-44, +114)
  // Flooded stone cloister pool & arched perimeter
  const cloister = new THREE.Group();
  cloister.position.set(0, 7.52, 138);
  const waterPool = new THREE.Mesh(
    new THREE.CircleGeometry(14, 28),
    new THREE.MeshPhysicalMaterial({
      color: 0x0f2536,
      roughness: 0.08,
      metalness: 0.65,
      clearcoat: 0.9,
      transparent: true,
      opacity: 0.78,
    })
  );
  waterPool.rotation.x = -Math.PI / 2;
  waterPool.position.y = 0.06;
  cloister.add(waterPool);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const arch = createPointedArchwayMesh(4.5, 6.2, 1.4, cobbleMat);
    arch.position.set(Math.cos(a) * 16, -0.2, Math.sin(a) * 16);
    arch.rotation.y = -a + Math.PI / 2;
    cloister.add(arch);
  }
  group.add(cloister);

  // Monumental Sunken Catacombs Entrance Archway (-44, 5.2, 114)
  const cataArch = createPointedArchwayMesh(6.2, 8.2, 2.8, reliefMat);
  cataArch.position.set(-44, 4.6, 114);
  cataArch.rotation.y = 0.55;
  group.add(cataArch);

  // 3. WESTERN CLIFFS (-170, +42) & HANGING GARDENS (-172, -74)
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const mx = -168 + Math.cos(angle) * 24;
    const mz = 42 + Math.sin(angle) * 24;
    const monoPts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(1.4, 0),
      new THREE.Vector2(1.15, 11),
      new THREE.Vector2(0.75, 15.5),
      new THREE.Vector2(0, 17),
    ];
    const mono = new THREE.Mesh(new THREE.LatheGeometry(monoPts, 6), reliefMat);
    mono.position.set(mx, 13.8, mz);
    mono.castShadow = true;
    group.add(mono);
  }

  // Hanging Gardens Sky Terraces (-172, 24, -74)
  const gardensGroup = new THREE.Group();
  gardensGroup.position.set(-172, 24, -74);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    const terraceArch = createPointedArchwayMesh(5.2, 7.6, 1.8, sandstoneMat);
    terraceArch.position.set(Math.cos(a) * 18, -0.4, Math.sin(a) * 18);
    terraceArch.rotation.y = -a + Math.PI / 2;
    gardensGroup.add(terraceArch);
  }
  group.add(gardensGroup);

  // 4. EASTERN CALDERA (+126..+175, +22): Molten Lava Waterfalls, Iron Smelting Bridge & Obsidian Stacks
  const lavaFallMat = new THREE.MeshStandardMaterial({
    map: lavaFallTex.map,
    emissive: 0xf97316,
    emissiveIntensity: 2.0,
    roughness: 0.25,
    side: THREE.DoubleSide,
  });
  for (const [fx, fy, fz, rotY] of [
    [136, 12.5, 42, -Math.PI / 2],
    [136, 12.5, 2, -Math.PI / 2],
  ] as Array<[number, number, number, number]>) {
    // Obsidian cliff chute
    const chute = new THREE.Mesh(
      new THREE.CylinderGeometry(2.6, 3.2, 13.5, 8, 1, false, 0, Math.PI),
      basaltMat
    );
    chute.position.set(fx + 1.2, fy - 3, fz);
    chute.rotation.y = rotY;
    group.add(chute);

    const fall = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 14.5, 1, 8), lavaFallMat);
    fall.position.set(fx, fy - 2.6, fz);
    fall.rotation.y = rotY;
    fall.rotation.x = 0.14;
    waterfallMeshes.push(fall);
    group.add(fall);
  }

  // Smoking Obsidian Smelting Stacks at Foundry (+180, 11, +34 & +180, 11, +10)
  for (const [sx, sz] of [
    [182, 34],
    [182, 10],
  ]) {
    const stackPts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(3.2, 0),
      new THREE.Vector2(2.4, 8),
      new THREE.Vector2(1.7, 18),
      new THREE.Vector2(2.1, 19.5),
      new THREE.Vector2(0, 19.5),
    ];
    const stack = new THREE.Mesh(new THREE.LatheGeometry(stackPts, 10), basaltMat);
    stack.position.set(sx, 10.6, sz);
    stack.castShadow = true;
    const crownGlow = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.25, 8, 16), lavaFallMat);
    crownGlow.rotation.x = Math.PI / 2;
    crownGlow.position.set(sx, 30.0, sz);
    group.add(stack, crownGlow);
  }

  // 5. CENTRAL CITADEL: Rotating Brass Clockwork Gears (0, 14, 48)
  for (const [gx, gy, gz, rad, rotY, spd] of [
    [-16, 19, 48, 6.8, 0.3, 1],
    [16, 19, 48, 6.8, -0.3, -1],
    [0, 26, 32, 8.6, 0, 1],
    [-9, 24, 24, 5.2, 0.15, -1.4],
  ] as Array<[number, number, number, number, number, number]>) {
    const gearGroup = new THREE.Group();
    gearGroup.position.set(gx, gy, gz);
    gearGroup.rotation.y = rotY;
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(rad * 0.78, rad * 0.16, 10, 28), brassMat);
    gearGroup.add(wheel);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.22, rad * 0.22, 1.4, 12), brassMat);
    hub.rotation.x = Math.PI / 2;
    gearGroup.add(hub);
    for (let s = 0; s < 6; s++) {
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, rad * 1.5, 8), brassMat);
      spoke.rotation.z = (s / 6) * Math.PI;
      gearGroup.add(spoke);
    }
    const toothShape = new THREE.Shape();
    toothShape.moveTo(-0.45, -0.45);
    toothShape.lineTo(0.45, -0.45);
    toothShape.lineTo(0.32, 0.55);
    toothShape.lineTo(-0.32, 0.55);
    toothShape.closePath();
    const toothGeo = new THREE.ExtrudeGeometry(toothShape, {
      depth: 1.2,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.08,
      bevelSegments: 1,
    });
    toothGeo.translate(0, 0, -0.6);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const t = new THREE.Mesh(toothGeo, brassMat);
      t.position.set(Math.cos(a) * (rad * 0.94), Math.sin(a) * (rad * 0.94), 0);
      t.rotation.z = a - Math.PI / 2;
      gearGroup.add(t);
    }
    gearGroup.userData.rotSpeed = 0.42 * spd;
    rotatingGears.push(gearGroup);
    group.add(gearGroup);
  }

  // 6. ABYSSAL RIFT STONE CAUSEWAY BRIDGE (0, 15.5, -28) with Side Parapets & Arch Supports
  const bridgeGroup = new THREE.Group();
  bridgeGroup.position.set(0, 15.5, -28);
  const bridgeDeckShape = new THREE.Shape();
  bridgeDeckShape.moveTo(-5, -0.5);
  bridgeDeckShape.lineTo(5, -0.5);
  bridgeDeckShape.lineTo(5, 0.5);
  bridgeDeckShape.lineTo(-5, 0.5);
  bridgeDeckShape.closePath();
  const bridgeDeckGeo = new THREE.ExtrudeGeometry(bridgeDeckShape, {
    depth: 36,
    bevelEnabled: true,
    bevelThickness: 0.15,
    bevelSize: 0.12,
    bevelSegments: 2,
  });
  bridgeDeckGeo.translate(0, 0, -18);
  const riftBridge = new THREE.Mesh(bridgeDeckGeo, sandstoneMat);
  riftBridge.receiveShadow = true;
  riftBridge.castShadow = true;
  bridgeGroup.add(riftBridge);

  for (const side of [-4.6, 4.6]) {
    for (let bz = -14; bz <= 14; bz += 7) {
      const postPts = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.45, 0),
        new THREE.Vector2(0.32, 1.5),
        new THREE.Vector2(0.48, 1.8),
        new THREE.Vector2(0, 1.95),
      ];
      const post = new THREE.Mesh(new THREE.LatheGeometry(postPts, 8), reliefMat);
      post.position.set(side, 0.5, bz);
      bridgeGroup.add(post);
    }
  }
  group.add(bridgeGroup);

  // 7. ROYAL THRONE COLONNADES (0, 24, -96)
  for (const side of [-16, 16]) {
    for (let z = -114; z <= -78; z += 12) {
      const colPts = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(1.15, 0),
        new THREE.Vector2(0.85, 0.9),
        new THREE.Vector2(0.74, 8.8),
        new THREE.Vector2(1.1, 9.6),
        new THREE.Vector2(0, 9.8),
      ];
      const col = new THREE.Mesh(new THREE.LatheGeometry(colPts, 12), reliefMat);
      col.position.set(side, 23.6, z);
      col.castShadow = true;
      group.add(col);
    }
  }

  // 8. TOWERING ASTRAL SPIRE CITADEL (0, 36, -178) — Visible Across the Entire 600x600 Island!
  const spireCrown = new THREE.Group();
  spireCrown.position.set(0, 36, -178);

  // Central Monumental Spire Tower (~95m tall) behind the arena at z = -22
  const spirePts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(14, 0),
    new THREE.Vector2(10.5, 16),
    new THREE.Vector2(7.5, 38),
    new THREE.Vector2(4.2, 68),
    new THREE.Vector2(1.2, 92),
    new THREE.Vector2(0, 98),
  ];
  const mainSpire = new THREE.Mesh(new THREE.LatheGeometry(spirePts, 8), reliefMat);
  mainSpire.position.set(0, -6, -24);
  mainSpire.castShadow = true;
  spireCrown.add(mainSpire);

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const obPts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(1.3, 0),
      new THREE.Vector2(0.95, 12),
      new THREE.Vector2(0.55, 15.5),
      new THREE.Vector2(0, 17),
    ];
    const obelisk = new THREE.Mesh(new THREE.LatheGeometry(obPts, 6), reliefMat);
    obelisk.position.set(Math.cos(a) * 26, -0.4, Math.sin(a) * 26);
    obelisk.castShadow = true;
    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.75, 0),
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xf59e0b,
        emissiveIntensity: 2.1,
      })
    );
    beacon.position.set(Math.cos(a) * 26, 17.5, Math.sin(a) * 26);
    spireCrown.add(obelisk, beacon);
  }

  const forgeMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xd97706,
    emissiveIntensity: 1.5,
    metalness: 0.9,
    roughness: 0.2,
  });
  const chronosForgeRing = new THREE.Mesh(new THREE.TorusGeometry(15, 0.85, 12, 42), forgeMat);
  chronosForgeRing.position.set(0, 32, -16);
  chronosForgeRing.rotation.x = 0.35;
  chronosForgeRing.userData.rotSpeed = 0.35;
  rotatingGears.push(chronosForgeRing);

  const innerAstrolabe = new THREE.Mesh(new THREE.TorusGeometry(10.5, 0.55, 10, 36), brassMat);
  innerAstrolabe.position.set(0, 32, -16);
  innerAstrolabe.rotation.y = 0.7;
  innerAstrolabe.userData.rotSpeed = -0.55;
  rotatingGears.push(innerAstrolabe);

  spireCrown.add(chronosForgeRing, innerAstrolabe);
  group.add(spireCrown);

  // 9. Landmark Torch Braziers (sculpted iron pedestals + glowing ember flame)
  const brazierMat = new THREE.MeshStandardMaterial({
    color: 0xfb923c,
    emissive: 0xf97316,
    emissiveIntensity: 2.2,
  });
  const torchCoords: Array<[number, number, number]> = [
    [-7, 2.2, 202],
    [7, 2.2, 202],
    [-8, 7.5, 144],
    [8, 7.5, 144],
    [-40, 5.2, 118],
    [-48, 5.2, 110],
    [-162, 14, 54],
    [-176, 14, 54],
    [156, 11, 28],
    [156, 11, 16],
    [-8, 14, 54],
    [8, 14, 54],
    [-8, 24, -88],
    [8, 24, -88],
    [-12, 36, -164],
    [12, 36, -164],
  ];
  const torchPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.55, 0),
    new THREE.Vector2(0.32, 0.4),
    new THREE.Vector2(0.28, 2.3),
    new THREE.Vector2(0.56, 2.65),
    new THREE.Vector2(0, 2.55),
  ];
  const torchGeo = new THREE.LatheGeometry(torchPts, 10);
  for (const [tx, ty, tz] of torchCoords) {
    const col = new THREE.Mesh(torchGeo, brassMat);
    col.position.set(tx, ty - 0.15, tz);
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 1), brazierMat);
    orb.position.set(tx, ty + 2.75, tz);
    group.add(col, orb);
    torchPositions.push([tx, ty + 2.9, tz]);
  }

  return { group, rotatingGears, waterfallMeshes, torchPositions };
}

export function createPushBlockMesh(size = 2.1, maxAniso = 4): THREE.Group {
  const g = new THREE.Group();
  const tex = createSeamlessPbrMaps('relief', maxAniso, 1, 1);
  // Sculpted beveled stone monolith block (zero raw BoxGeometry)
  const half = size * 0.5;
  const s = new THREE.Shape();
  s.moveTo(-half + 0.12, -half);
  s.lineTo(half - 0.12, -half);
  s.lineTo(half, -half + 0.12);
  s.lineTo(half, half - 0.12);
  s.lineTo(half - 0.12, half);
  s.lineTo(-half + 0.12, half);
  s.lineTo(-half, half - 0.12);
  s.lineTo(-half, -half + 0.12);
  s.closePath();
  const blockGeo = new THREE.ExtrudeGeometry(s, {
    depth: size - 0.16,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.08,
    bevelSegments: 2,
  });
  blockGeo.translate(0, 0, -(size - 0.16) * 0.5);
  const block = new THREE.Mesh(
    blockGeo,
    new THREE.MeshStandardMaterial({
      map: tex.map,
      bumpMap: tex.bumpMap,
      roughnessMap: tex.roughnessMap,
      bumpScale: 0.06,
      roughness: 0.72,
      metalness: 0.25,
    })
  );
  block.castShadow = true;
  block.receiveShadow = true;
  const runeBand = new THREE.Mesh(
    new THREE.TorusGeometry(size * 0.62, 0.08, 6, 4),
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 1.5,
    })
  );
  runeBand.rotation.x = Math.PI / 2;
  runeBand.rotation.z = Math.PI / 4;
  g.add(block, runeBand);
  return g;
}

export function createPressurePlateMesh(): {
  group: THREE.Group;
  ring: THREE.Mesh;
} {
  const group = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(1.5, 1.7, 0.22, 8),
    new THREE.MeshStandardMaterial({ color: 0x2a2433, roughness: 0.7, metalness: 0.38 })
  );
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.75, 1.15, 24),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.13;
  group.add(base, ring);
  return { group, ring };
}

export function createFortressGateMesh(maxAniso = 4): {
  group: THREE.Group;
  door: THREE.Mesh;
} {
  const group = new THREE.Group();
  const sandstone = createSeamlessPbrMaps('sandstone', maxAniso, 1, 2);
  const bronze = createSeamlessPbrMaps('bronze', maxAniso, 2, 2);
  const frameMat = new THREE.MeshStandardMaterial({
    map: sandstone.map,
    bumpMap: sandstone.bumpMap,
    bumpScale: 0.06,
    color: 0x7b6b64,
    roughness: 0.76,
    metalness: 0.24,
  });
  const arch = createPointedArchwayMesh(7.0, 5.4, 1.5, frameMat);
  group.add(arch);

  const doorShape = new THREE.Shape();
  doorShape.moveTo(-3.4, 0);
  doorShape.lineTo(3.4, 0);
  doorShape.lineTo(3.4, 3.6);
  doorShape.quadraticCurveTo(0, 5.2, -3.4, 3.6);
  doorShape.closePath();
  const doorGeo = new THREE.ExtrudeGeometry(doorShape, {
    depth: 0.7,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.08,
    bevelSegments: 2,
  });
  doorGeo.translate(0, -2.4, -0.35);
  const door = new THREE.Mesh(
    doorGeo,
    new THREE.MeshStandardMaterial({
      map: bronze.map,
      roughnessMap: bronze.roughnessMap,
      color: 0x7a5b3e,
      metalness: 0.78,
      roughness: 0.3,
    })
  );
  door.position.set(0, 2.4, 0);
  door.castShadow = true;
  door.receiveShadow = true;
  group.add(door);
  return { group, door };
}

export function createExplosiveBarrelMesh(): THREE.Group {
  const g = new THREE.Group();
  const pts = [
    new THREE.Vector2(0, -0.68),
    new THREE.Vector2(0.48, -0.66),
    new THREE.Vector2(0.58, 0),
    new THREE.Vector2(0.48, 0.66),
    new THREE.Vector2(0, 0.68),
  ];
  const body = new THREE.Mesh(
    new THREE.LatheGeometry(pts, 14),
    new THREE.MeshStandardMaterial({
      color: 0x7f1d1d,
      roughness: 0.62,
      metalness: 0.25,
    })
  );
  body.castShadow = true;
  const hoopMat = new THREE.MeshStandardMaterial({
    color: 0x9ca3af,
    metalness: 0.85,
    roughness: 0.3,
  });
  const hoop1 = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.04, 6, 16), hoopMat);
  hoop1.rotation.x = Math.PI / 2;
  hoop1.position.y = 0.38;
  const hoop2 = hoop1.clone();
  hoop2.position.y = -0.38;
  const fuse = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 8, 8),
    new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xf97316,
      emissiveIntensity: 2.0,
    })
  );
  fuse.position.y = 0.72;
  g.add(body, hoop1, hoop2, fuse);
  return g;
}

export function createChainLinkMesh(isGrapple = false): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: isGrapple ? 0xfbbf24 : 0x64748b,
    emissive: isGrapple ? 0xd97706 : 0x000000,
    emissiveIntensity: isGrapple ? 1.4 : 0,
    metalness: 0.88,
    roughness: 0.24,
  });
  const link = new THREE.Mesh(
    isGrapple
      ? new THREE.TorusGeometry(0.42, 0.11, 8, 18)
      : new THREE.TorusGeometry(0.32, 0.08, 6, 12),
    mat
  );
  if (!isGrapple) link.scale.set(0.65, 1.8, 0.65);
  link.castShadow = true;
  g.add(link);
  return g;
}

export function createFracturedPillarSegmentMesh(
  w: number,
  h: number,
  d: number,
  maxAniso = 4
): THREE.Mesh {
  const tex = createSeamlessPbrMaps('relief', maxAniso, 1, 1);
  const rad = Math.max(w, d) * 0.56;
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(rad * 0.94, rad, h, 8),
    new THREE.MeshStandardMaterial({
      map: tex.map,
      bumpMap: tex.bumpMap,
      roughnessMap: tex.roughnessMap,
      bumpScale: 0.05,
      roughness: 0.74,
      metalness: 0.18,
    })
  );
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function createBridgePlankMesh(maxAniso = 4): THREE.Mesh {
  const wood = createSeamlessPbrMaps('wood', maxAniso, 1, 1);
  const s = new THREE.Shape();
  s.moveTo(-1.25, -0.16);
  s.lineTo(1.25, -0.16);
  s.lineTo(1.28, 0.16);
  s.lineTo(-1.28, 0.16);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 4.5,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -2.25);
  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({
      map: wood.map,
      bumpMap: wood.bumpMap,
      roughnessMap: wood.roughnessMap,
      bumpScale: 0.04,
      roughness: 0.82,
      metalness: 0.12,
    })
  );
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function createWeaponAltarMesh(colorHex: string): {
  group: THREE.Group;
  orb: THREE.Mesh;
} {
  const group = new THREE.Group();
  const relief = createSeamlessPbrMaps('relief', 4, 1, 1);
  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(0.65, 0.88, 1.15, 8),
    new THREE.MeshStandardMaterial({
      map: relief.map,
      bumpMap: relief.bumpMap,
      bumpScale: 0.04,
      roughness: 0.65,
      metalness: 0.3,
    })
  );
  plinth.position.y = 0.55;
  const orb = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.45, 0),
    new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 2.1,
      metalness: 0.5,
      roughness: 0.15,
    })
  );
  orb.position.y = 1.85;
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.7, 0.04, 8, 22),
    new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.78 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 1.85;
  group.add(plinth, orb, ring);
  return { group, orb };
}

export function createQuestBeamMesh(): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(0.35, 1.35, 110, 12, 1, true);
  geo.translate(0, 55, 0);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.26,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  return new THREE.Mesh(geo, mat);
}
