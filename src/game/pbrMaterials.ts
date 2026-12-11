import * as THREE from 'three';

export type PbrSurfaceKind =
  | 'sandstone'
  | 'cobblestone'
  | 'bronze'
  | 'basalt'
  | 'relief'
  | 'lava'
  | 'wood';

export interface PbrMaterialMaps {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

// Deterministic fast hash for repeatable procedural grain without Math.random inconsistency
function hash2d(x: number, y: number, seed = 1337): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function drawTileableNoise(
  ctx: CanvasRenderingContext2D,
  bCtx: CanvasRenderingContext2D,
  rCtx: CanvasRenderingContext2D,
  size: number,
  seed: number,
  lightAlpha: number,
  darkAlpha: number
) {
  for (let i = 0; i < 1600; i++) {
    const x = Math.floor(hash2d(i, 1, seed) * size);
    const y = Math.floor(hash2d(i, 2, seed) * size);
    const w = 1 + Math.floor(hash2d(i, 3, seed) * 3);
    const h = 1 + Math.floor(hash2d(i, 4, seed) * 3);
    const bright = i % 2 === 0;
    ctx.fillStyle = bright
      ? `rgba(255,245,230,${lightAlpha})`
      : `rgba(12,8,6,${darkAlpha})`;
    ctx.fillRect(x, y, w, h);
    bCtx.fillStyle = bright ? '#989898' : '#646464';
    bCtx.fillRect(x, y, w, h);
    rCtx.fillStyle = bright ? '#a8a8a8' : '#707070';
    rCtx.fillRect(x, y, w, h);
  }
}

export function createSeamlessPbrMaps(
  kind: PbrSurfaceKind,
  maxAnisotropy = 4,
  repeatX = 1,
  repeatY = 1
): PbrMaterialMaps {
  const size = 512;

  const cMap = document.createElement('canvas');
  const cBump = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  cMap.width = cBump.width = cRough.width = size;
  cMap.height = cBump.height = cRough.height = size;

  const ctx = cMap.getContext('2d')!;
  const bCtx = cBump.getContext('2d')!;
  const rCtx = cRough.getContext('2d')!;

  if (kind === 'sandstone') {
    ctx.fillStyle = '#8b7359';
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#828282';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#c8c8c8';
    rCtx.fillRect(0, 0, size, size);

    // Ashlar Persian sandstone courses (wrap-aligned)
    const rows = 4;
    const rh = size / rows;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (size / 4);
      for (let c = -1; c < 3; c++) {
        const bx = c * (size / 2) + off;
        const by = r * rh;
        const bw = size / 2;
        const bh = rh;
        const shade = ((r * 3 + c) % 3) - 1;
        ctx.fillStyle =
          shade > 0
            ? 'rgba(222, 188, 146, 0.14)'
            : shade < 0
            ? 'rgba(42, 28, 18, 0.16)'
            : 'rgba(180, 145, 108, 0.06)';
        ctx.fillRect(bx + 3, by + 3, bw - 6, bh - 6);

        // Chiseled mortar grooves
        ctx.strokeStyle = 'rgba(28, 18, 12, 0.65)';
        ctx.lineWidth = 4;
        ctx.strokeRect(bx + 1, by + 1, bw - 2, bh - 2);

        bCtx.strokeStyle = '#242424';
        bCtx.lineWidth = 6;
        bCtx.strokeRect(bx + 1, by + 1, bw - 2, bh - 2);

        rCtx.strokeStyle = '#e8e8e8';
        rCtx.lineWidth = 6;
        rCtx.strokeRect(bx + 1, by + 1, bw - 2, bh - 2);
      }
    }

    // Eroded weathering cracks
    ctx.strokeStyle = 'rgba(24, 16, 12, 0.55)';
    ctx.lineWidth = 2.2;
    bCtx.strokeStyle = '#222222';
    bCtx.lineWidth = 3;
    for (let k = 0; k < 10; k++) {
      const sx = hash2d(k, 11, 41) * size;
      const sy = hash2d(k, 12, 41) * size;
      ctx.beginPath();
      bCtx.beginPath();
      ctx.moveTo(sx, sy);
      bCtx.moveTo(sx, sy);
      let cx = sx;
      let cy = sy;
      for (let s = 0; s < 5; s++) {
        cx += (hash2d(k * 7 + s, 13, 41) - 0.5) * 44;
        cy += 16 + hash2d(k * 7 + s, 14, 41) * 26;
        ctx.lineTo(cx, cy);
        bCtx.lineTo(cx, cy);
      }
      ctx.stroke();
      bCtx.stroke();
    }

    drawTileableNoise(ctx, bCtx, rCtx, size, 41, 0.05, 0.08);
  } else if (kind === 'cobblestone') {
    ctx.fillStyle = '#3b4248';
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#303030';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#b4b4b4';
    rCtx.fillRect(0, 0, size, size);

    const cols = 8;
    const rows = 8;
    const cw = size / cols;
    const ch = size / rows;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const x = c * cw + off;
        const y = r * ch;
        const v = hash2d(c + 2, r, 88);
        const wet = v > 0.62;
        const mossy = v < 0.25;

        ctx.fillStyle = mossy
          ? '#344739'
          : wet
          ? '#2c353f'
          : v > 0.42
          ? '#4b535c'
          : '#3f454d';
        ctx.beginPath();
        ctx.roundRect(x + 3, y + 3, cw - 6, ch - 6, 10);
        ctx.fill();

        // Moss patches along stone edges
        if (mossy) {
          ctx.fillStyle = 'rgba(65, 102, 62, 0.45)';
          ctx.beginPath();
          ctx.arc(x + cw * 0.25, y + ch * 0.28, 9, 0, Math.PI * 2);
          ctx.fill();
        }

        bCtx.fillStyle = wet ? '#ababab' : '#bdbdbd';
        bCtx.beginPath();
        bCtx.roundRect(x + 4, y + 4, cw - 8, ch - 8, 9);
        bCtx.fill();

        // Rain-slicked wet cobbles have very low roughness
        rCtx.fillStyle = wet ? '#262626' : mossy ? '#c4c4c4' : '#6c6c6c';
        rCtx.beginPath();
        rCtx.roundRect(x + 4, y + 4, cw - 8, ch - 8, 9);
        rCtx.fill();
      }
    }
    drawTileableNoise(ctx, bCtx, rCtx, size, 88, 0.04, 0.08);
  } else if (kind === 'bronze') {
    ctx.fillStyle = '#5f4628';
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#525252';
    rCtx.fillRect(0, 0, size, size);

    // Hammered dark bronze plates & horizontal brushed sheen
    for (let i = 0; i < 420; i++) {
      const y = hash2d(i, 1, 99) * size;
      const len = 30 + hash2d(i, 2, 99) * 140;
      const x = hash2d(i, 3, 99) * size;
      ctx.strokeStyle =
        i % 3 === 0 ? 'rgba(229, 180, 95, 0.16)' : 'rgba(20, 14, 8, 0.25)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len, y);
      ctx.stroke();

      rCtx.strokeStyle = i % 3 === 0 ? '#343434' : '#767676';
      rCtx.beginPath();
      rCtx.moveTo(x, y);
      rCtx.lineTo(x + len, y);
      rCtx.stroke();
    }

    // Subtle verdigris patina & armor seams
    for (let p = 0; p < 16; p++) {
      const px = hash2d(p, 5, 99) * size;
      const py = hash2d(p, 6, 99) * size;
      const pr = 12 + hash2d(p, 7, 99) * 26;
      ctx.fillStyle = 'rgba(54, 110, 94, 0.22)';
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
      rCtx.fillStyle = '#a0a0a0';
      rCtx.beginPath();
      rCtx.arc(px, py, pr, 0, Math.PI * 2);
      rCtx.fill();
    }

    // Rivet trim borders
    ctx.strokeStyle = 'rgba(24, 16, 10, 0.6)';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, size - 8, size - 8);
    for (let rx = 24; rx < size; rx += 48) {
      for (const ry of [22, size - 22]) {
        ctx.fillStyle = '#b98b43';
        ctx.beginPath();
        ctx.arc(rx, ry, 5, 0, Math.PI * 2);
        ctx.fill();
        bCtx.fillStyle = '#e8e8e8';
        bCtx.beginPath();
        bCtx.arc(rx, ry, 5, 0, Math.PI * 2);
        bCtx.fill();
      }
    }
  } else if (kind === 'basalt') {
    ctx.fillStyle = '#241e21';
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#7c7c7c';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#b8b8b8';
    rCtx.fillRect(0, 0, size, size);

    // Jagged volcanic fractures & faint cooling ember veins
    for (let f = 0; f < 28; f++) {
      const x1 = hash2d(f, 1, 202) * size;
      const y1 = hash2d(f, 2, 202) * size;
      const x2 = x1 + (hash2d(f, 3, 202) - 0.5) * 140;
      const y2 = y1 + (hash2d(f, 4, 202) - 0.5) * 140;

      ctx.strokeStyle = f % 6 === 0 ? 'rgba(180, 56, 18, 0.42)' : 'rgba(8, 6, 8, 0.72)';
      ctx.lineWidth = f % 6 === 0 ? 2.5 : 3.5;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo((x1 + x2) * 0.5 + 14, (y1 + y2) * 0.5 - 12);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      bCtx.strokeStyle = '#1e1e1e';
      bCtx.lineWidth = 5;
      bCtx.beginPath();
      bCtx.moveTo(x1, y1);
      bCtx.lineTo((x1 + x2) * 0.5 + 14, (y1 + y2) * 0.5 - 12);
      bCtx.lineTo(x2, y2);
      bCtx.stroke();
    }
    drawTileableNoise(ctx, bCtx, rCtx, size, 202, 0.05, 0.14);
  } else if (kind === 'relief') {
    ctx.fillStyle = '#5c4d42';
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#787878';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#a0a0a0';
    rCtx.fillRect(0, 0, size, size);

    // Ancient carved Persian rosette & geometric frieze bands
    const drawRosette = (cx: number, cy: number, rad: number) => {
      ctx.strokeStyle = '#9b7b48';
      ctx.lineWidth = 4;
      bCtx.strokeStyle = '#d4d4d4';
      bCtx.lineWidth = 5;

      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.stroke();
      bCtx.beginPath();
      bCtx.arc(cx, cy, rad, 0, Math.PI * 2);
      bCtx.stroke();

      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const px = cx + Math.cos(a) * rad * 0.65;
        const py = cy + Math.sin(a) * rad * 0.65;
        ctx.beginPath();
        ctx.arc(px, py, rad * 0.25, 0, Math.PI * 2);
        ctx.stroke();
        bCtx.beginPath();
        bCtx.arc(px, py, rad * 0.25, 0, Math.PI * 2);
        bCtx.stroke();
      }
    };

    for (const cx of [128, 384]) {
      for (const cy of [128, 384]) {
        drawRosette(cx, cy, 86);
      }
    }

    // Fluted border moldings
    ctx.strokeStyle = 'rgba(20, 14, 10, 0.55)';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, size - 16, size - 16);
    ctx.strokeRect(256, 0, 2, size);
    ctx.strokeRect(0, 256, size, 2);
    bCtx.strokeStyle = '#252525';
    bCtx.lineWidth = 8;
    bCtx.strokeRect(8, 8, size - 16, size - 16);

    drawTileableNoise(ctx, bCtx, rCtx, size, 303, 0.04, 0.09);
  } else if (kind === 'lava') {
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, '#7c1a0c');
    grad.addColorStop(0.5, '#ea580c');
    grad.addColorStop(1, '#facc15');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#404040';
    rCtx.fillRect(0, 0, size, size);

    for (let i = 0; i < 65; i++) {
      const cx = hash2d(i, 1, 505) * size;
      const cy = hash2d(i, 2, 505) * size;
      const rad = 12 + hash2d(i, 3, 505) * 28;
      const isHot = i % 3 !== 0;
      ctx.fillStyle = isHot ? 'rgba(254, 240, 138, 0.48)' : 'rgba(38, 8, 8, 0.65)';
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.fill();
      bCtx.fillStyle = isHot ? '#505050' : '#c0c0c0';
      bCtx.beginPath();
      bCtx.arc(cx, cy, rad, 0, Math.PI * 2);
      bCtx.fill();
    }
  } else {
    // Weathered dark ship timber planks
    ctx.fillStyle = '#382519';
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#b0b0b0';
    rCtx.fillRect(0, 0, size, size);

    const planks = 8;
    const ph = size / planks;
    for (let p = 0; p < planks; p++) {
      const py = p * ph;
      ctx.fillStyle = p % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.12)';
      ctx.fillRect(0, py + 2, size, ph - 4);
      ctx.strokeStyle = 'rgba(12, 8, 5, 0.75)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(size, py);
      ctx.stroke();

      bCtx.strokeStyle = '#202020';
      bCtx.lineWidth = 4;
      bCtx.beginPath();
      bCtx.moveTo(0, py);
      bCtx.lineTo(size, py);
      bCtx.stroke();
    }
    for (let g = 0; g < 180; g++) {
      const y = hash2d(g, 1, 707) * size;
      ctx.strokeStyle = 'rgba(18, 10, 6, 0.28)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y + (hash2d(g, 2, 707) - 0.5) * 6);
      ctx.stroke();
    }
  }

  const map = new THREE.CanvasTexture(cMap);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(cBump);
  bumpMap.colorSpace = THREE.NoColorSpace;
  const roughnessMap = new THREE.CanvasTexture(cRough);
  roughnessMap.colorSpace = THREE.NoColorSpace;

  for (const t of [map, bumpMap, roughnessMap]) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeatX, repeatY);
    t.anisotropy = maxAnisotropy;
  }

  return { map, bumpMap, roughnessMap };
}
