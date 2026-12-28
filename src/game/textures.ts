import * as THREE from 'three';

export interface ProceduralTextureSet {
  grass: THREE.CanvasTexture;
  park: THREE.CanvasTexture;
  plaza: THREE.CanvasTexture;
  roadMaskCache: Map<number, THREE.CanvasTexture>;
  slopeArrow: THREE.CanvasTexture;
  canalWater: THREE.CanvasTexture;
  ripple: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  wrap: THREE.Wrapping = THREE.ClampToEdgeWrapping
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.wrapS = wrap;
  tex.wrapT = wrap;
  tex.needsUpdate = true;
  return tex;
}

function createGrassTexture(anisotropy: number, isPark: boolean): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = isPark ? '#7ED286' : '#8CCF7B';
  ctx.fillRect(0, 0, size, size);

  // Soft stylized meadow patches
  for (let i = 0; i < 180; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 6 + Math.random() * 18;
    ctx.fillStyle =
      Math.random() > 0.5
        ? isPark
          ? 'rgba(101, 192, 114, 0.25)'
          : 'rgba(110, 178, 94, 0.22)'
        : 'rgba(182, 232, 148, 0.24)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cute grass tufts & tiny park flowers
  for (let i = 0; i < 48; i++) {
    const x = 12 + Math.random() * (size - 24);
    const y = 12 + Math.random() * (size - 24);
    ctx.fillStyle = 'rgba(72, 142, 74, 0.28)';
    ctx.fillRect(x, y, 3, 7);
    ctx.fillRect(x + 4, y + 2, 3, 5);
  }

  if (isPark) {
    // Subtle stone path ring / dotted meadow border for retention pond clarity
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 10]);
    ctx.strokeRect(18, 18, size - 36, size - 36);
    ctx.setLineDash([]);

    const flowerColors = ['#FEF08A', '#FBCFE8', '#FFFFFF'];
    for (let i = 0; i < 14; i++) {
      const fx = 28 + Math.random() * (size - 56);
      const fy = 28 + Math.random() * (size - 56);
      ctx.fillStyle = flowerColors[i % flowerColors.length];
      ctx.beginPath();
      ctx.arc(fx, fy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return finalizeColorTexture(canvas, anisotropy);
}

function createPlazaTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#E8DFD3';
  ctx.fillRect(0, 0, size, size);

  const step = 32;
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      const alt = ((x + y) / step) % 2 === 0;
      ctx.fillStyle = alt ? '#EEE7DD' : '#E2D7C8';
      ctx.fillRect(x + 1, y + 1, step - 2, step - 2);
    }
  }

  ctx.strokeStyle = '#CFC3B2';
  ctx.lineWidth = 4;
  ctx.strokeRect(12, 12, size - 24, size - 24);

  return finalizeColorTexture(canvas, anisotropy);
}

function createRoadTexture(mask: number, anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const hasN = (mask & 1) !== 0; // -Z (top of UV)
  const hasE = (mask & 2) !== 0; // +X (right of UV)
  const hasS = (mask & 4) !== 0; // +Z (bottom of UV)
  const hasW = (mask & 8) !== 0; // -X (left of UV)

  // Outer sidewalk curb
  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(0, 0, size, size);

  // Inner sidewalk concrete grain
  ctx.fillStyle = '#DCE4EC';
  ctx.fillRect(6, 6, size - 12, size - 12);

  // Asphalt base
  const m = 34; // sidewalk width
  ctx.fillStyle = '#475569';
  ctx.fillRect(m, m, size - m * 2, size - m * 2);

  if (hasN) ctx.fillRect(m, 0, size - m * 2, m + 4);
  if (hasS) ctx.fillRect(m, size - m - 4, size - m * 2, m + 4);
  if (hasW) ctx.fillRect(0, m, m + 4, size - m * 2);
  if (hasE) ctx.fillRect(size - m - 4, m, m + 4, size - m * 2);

  // Subtle asphalt speckle
  for (let i = 0; i < 240; i++) {
    const sx = Math.random() * size;
    const sy = Math.random() * size;
    if (sx > m && sx < size - m && sy > m && sy < size - m) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.12)';
      ctx.fillRect(sx, sy, 3, 3);
    }
  }

  // Painted edge curbs
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 4;
  if (!hasN) {
    ctx.beginPath();
    ctx.moveTo(m, m);
    ctx.lineTo(size - m, m);
    ctx.stroke();
  }
  if (!hasS) {
    ctx.beginPath();
    ctx.moveTo(m, size - m);
    ctx.lineTo(size - m, size - m);
    ctx.stroke();
  }
  if (!hasW) {
    ctx.beginPath();
    ctx.moveTo(m, m);
    ctx.lineTo(m, size - m);
    ctx.stroke();
  }
  if (!hasE) {
    ctx.beginPath();
    ctx.moveTo(size - m, m);
    ctx.lineTo(size - m, size - m);
    ctx.stroke();
  }

  // Dashed lane lines
  ctx.strokeStyle = '#FDE68A';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.setLineDash([18, 18]);

  const c = size / 2;
  if (hasN) {
    ctx.beginPath();
    ctx.moveTo(c, 0);
    ctx.lineTo(c, c - 12);
    ctx.stroke();
  }
  if (hasS) {
    ctx.beginPath();
    ctx.moveTo(c, c + 12);
    ctx.lineTo(c, size);
    ctx.stroke();
  }
  if (hasW) {
    ctx.beginPath();
    ctx.moveTo(0, c);
    ctx.lineTo(c - 12, c);
    ctx.stroke();
  }
  if (hasE) {
    ctx.beginPath();
    ctx.moveTo(c + 12, c);
    ctx.lineTo(size, c);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Zebra crosswalk accents at intersections (3+ exits)
  const exitCount = Number(hasN) + Number(hasE) + Number(hasS) + Number(hasW);
  if (exitCount >= 3) {
    ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
    const drawZebra = (side: 'N' | 'S' | 'E' | 'W') => {
      for (let i = 0; i < 5; i++) {
        const offset = m + 16 + i * 32;
        if (side === 'N') ctx.fillRect(offset, 10, 18, 22);
        if (side === 'S') ctx.fillRect(offset, size - 32, 18, 22);
        if (side === 'W') ctx.fillRect(10, offset, 22, 18);
        if (side === 'E') ctx.fillRect(size - 32, offset, 22, 18);
      }
    };
    if (hasN) drawZebra('N');
    if (hasS) drawZebra('S');
    if (hasW) drawZebra('W');
    if (hasE) drawZebra('E');
  }

  return finalizeColorTexture(canvas, anisotropy);
}

function createSlopeArrowTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  // Bright cyan-white chevrons pointing toward -Z (top of texture)
  ctx.lineWidth = 22;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let i = 0; i < 2; i++) {
    const baseY = 104 + i * 74;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.92)';
    ctx.beginPath();
    ctx.moveTo(64, baseY + 34);
    ctx.lineTo(128, baseY - 24);
    ctx.lineTo(192, baseY + 34);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(64, baseY + 34);
    ctx.lineTo(128, baseY - 24);
    ctx.lineTo(192, baseY + 34);
    ctx.stroke();
    ctx.lineWidth = 22;
  }

  return finalizeColorTexture(canvas, anisotropy);
}

function createCanalWaterTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#38BDF8';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 24) {
    ctx.fillStyle = y % 48 === 0 ? 'rgba(186, 230, 253, 0.25)' : 'rgba(14, 165, 233, 0.25)';
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= size; x += 32) {
      ctx.quadraticCurveTo(x + 16, y + (y % 48 === 0 ? 7 : -6), x + 32, y);
    }
    ctx.lineTo(size, y + 10);
    ctx.lineTo(0, y + 10);
    ctx.closePath();
    ctx.fill();
  }

  const tex = finalizeColorTexture(canvas, anisotropy, THREE.RepeatWrapping);
  tex.repeat.set(1.2, 1.2);
  return tex;
}

function createRippleTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const grad = ctx.createRadialGradient(64, 64, 24, 64, 64, 60);
  grad.addColorStop(0.0, 'rgba(255,255,255,0)');
  grad.addColorStop(0.65, 'rgba(224,242,254,0)');
  grad.addColorStop(0.82, 'rgba(240,249,255,0.85)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0)');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(64, 64, 60, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 12, 64, 64, 60);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.36)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

export function createProceduralTextureSet(maxAnisotropy: number): ProceduralTextureSet {
  const anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  const grass = createGrassTexture(anisotropy, false);
  const park = createGrassTexture(anisotropy, true);
  const plaza = createPlazaTexture(anisotropy);
  const slopeArrow = createSlopeArrowTexture(anisotropy);
  const canalWater = createCanalWaterTexture(anisotropy);
  const ripple = createRippleTexture();
  const contactShadow = createContactShadowTexture();
  const roadMaskCache = new Map<number, THREE.CanvasTexture>();

  for (let mask = 0; mask < 16; mask++) {
    roadMaskCache.set(mask, createRoadTexture(mask, anisotropy));
  }

  return {
    grass,
    park,
    plaza,
    roadMaskCache,
    slopeArrow,
    canalWater,
    ripple,
    contactShadow,
    dispose: () => {
      grass.dispose();
      park.dispose();
      plaza.dispose();
      slopeArrow.dispose();
      canalWater.dispose();
      ripple.dispose();
      contactShadow.dispose();
      roadMaskCache.forEach((t) => t.dispose());
      roadMaskCache.clear();
    },
  };
}
