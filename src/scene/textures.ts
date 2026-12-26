import * as THREE from 'three';

function hash2D(x: number, y: number, seed: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return s - Math.floor(s);
}

function valueNoise(x: number, y: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2D(xi, yi, seed);
  const b = hash2D(xi + 1, yi, seed);
  const c = hash2D(xi, yi + 1, seed);
  const d = hash2D(xi + 1, yi + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x: number, y: number, seed: number, octaves = 4): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    value += amp * valueNoise(x * freq, y * freq, seed + i * 19.3);
    freq *= 2.02;
    amp *= 0.5;
  }
  return value;
}

export interface TextureBundle {
  rockBump: THREE.CanvasTexture;
  strataTexture: THREE.CanvasTexture;
  strataShieldTexture: THREE.CanvasTexture;
  strataCinderTexture: THREE.CanvasTexture;
  strataDomeTexture: THREE.CanvasTexture;
  magmaTexture: THREE.CanvasTexture;
  smokeSprite: THREE.CanvasTexture;
  emberSprite: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function makeStrataTexture(
  palette: string[],
  bandCount: number,
  seed: number,
  wavy: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const width = 512;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const img = ctx.createImageData(width, height);
  const parsed = palette.map((hex) => new THREE.Color(hex));

  for (let y = 0; y < height; y++) {
    const ny = y / height;
    for (let x = 0; x < width; x++) {
      const nx = x / width;
      const wave =
        (fbm(nx * 6, ny * 6, seed, 3) - 0.5) * wavy +
        Math.sin(nx * Math.PI * 2 * 1.5 + seed) * (wavy * 0.25);
      const t = (ny + wave + 10) * bandCount;
      const idx = Math.floor(t) % parsed.length;
      const grain = (fbm(nx * 24, ny * 24, seed + 7, 3) - 0.5) * 0.14;
      const c = parsed[idx];
      const i = (y * width + x) * 4;
      img.data[i] = Math.max(0, Math.min(255, Math.round((c.r + grain) * 255)));
      img.data[i + 1] = Math.max(0, Math.min(255, Math.round((c.g + grain * 0.9) * 255)));
      img.data[i + 2] = Math.max(0, Math.min(255, Math.round((c.b + grain * 0.85) * 255)));
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Add subtle fine horizontal sedimentary/ash seams
  ctx.strokeStyle = 'rgba(10, 12, 16, 0.28)';
  ctx.lineWidth = 1.5;
  for (let b = 0; b < bandCount; b++) {
    const baseY = (b / bandCount) * height;
    ctx.beginPath();
    for (let x = 0; x <= width; x += 16) {
      const dy = (fbm((x / width) * 6, b * 0.4, seed, 2) - 0.5) * wavy * height * 0.55;
      if (x === 0) ctx.moveTo(x, baseY + dy);
      else ctx.lineTo(x, baseY + dy);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function makeRockBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = fbm((x / size) * 10, (y / size) * 10, 42, 4);
      const ridge = Math.abs(fbm((x / size) * 18, (y / size) * 18, 99, 3) - 0.5) * 2;
      const v = Math.max(0, Math.min(255, Math.round((n * 0.65 + (1 - ridge) * 0.35) * 255)));
      const i = (y * size + x) * 4;
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function makeMagmaTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = x / size;
      const ny = y / size;
      const n1 = fbm(nx * 6, ny * 6, 11, 4);
      const n2 = fbm(nx * 12 + 2.5, ny * 12 - 1.3, 27, 3);
      const heat = Math.max(0, Math.min(1, n1 * 0.6 + n2 * 0.45));
      const i = (y * size + x) * 4;
      // Dark crust -> crimson -> molten orange -> incandescent yellow core
      if (heat < 0.28) {
        img.data[i] = Math.round(90 + heat * 320);
        img.data[i + 1] = Math.round(18 + heat * 60);
        img.data[i + 2] = 6;
      } else if (heat < 0.62) {
        const t = (heat - 0.28) / 0.34;
        img.data[i] = Math.round(180 + t * 75);
        img.data[i + 1] = Math.round(35 + t * 115);
        img.data[i + 2] = Math.round(6 + t * 16);
      } else {
        const t = (heat - 0.62) / 0.38;
        img.data[i] = 255;
        img.data[i + 1] = Math.round(150 + t * 98);
        img.data[i + 2] = Math.round(22 + t * 110);
      }
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function makeSmokeSprite(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,0.92)');
  grad.addColorStop(0.35, 'rgba(220,218,215,0.62)');
  grad.addColorStop(0.68, 'rgba(130,130,136,0.22)');
  grad.addColorStop(1, 'rgba(40,40,48,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeEmberSprite(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,248,200,1)');
  grad.addColorStop(0.28, 'rgba(255,154,48,0.95)');
  grad.addColorStop(0.65, 'rgba(234,68,12,0.45)');
  grad.addColorStop(1, 'rgba(120,20,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeContactShadow(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 16, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0,0,0,0.72)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.34)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createTextureBundle(renderer: THREE.WebGLRenderer): TextureBundle {
  const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);

  const rockBump = makeRockBumpTexture(maxAnisotropy);
  // Composite: bold alternating lava & tephra/ash bands
  const strataTexture = makeStrataTexture(
    ['#363338', '#9b6a46', '#2b2d34', '#c19064', '#463732', '#705849'],
    11,
    17,
    0.045,
    maxAnisotropy,
  );
  // Shield: thin, repeating dark basaltic flow sheets
  const strataShieldTexture = makeStrataTexture(
    ['#32343a', '#4a4340', '#292c33', '#5c4b41', '#3b3738'],
    16,
    29,
    0.028,
    maxAnisotropy,
  );
  // Cinder: coarse warm oxidized scoria/ash layers
  const strataCinderTexture = makeStrataTexture(
    ['#59342a', '#7c4b39', '#3a2a26', '#9b6345', '#4c322b'],
    9,
    53,
    0.075,
    maxAnisotropy,
  );
  // Dome: thick, pale-to-dark viscous rhyolite bands
  const strataDomeTexture = makeStrataTexture(
    ['#68615d', '#8c7e73', '#4d4847', '#b09a86', '#5a504d'],
    7,
    71,
    0.095,
    maxAnisotropy,
  );
  const magmaTexture = makeMagmaTexture(maxAnisotropy);
  const smokeSprite = makeSmokeSprite();
  const emberSprite = makeEmberSprite();
  const contactShadow = makeContactShadow();

  return {
    rockBump,
    strataTexture,
    strataShieldTexture,
    strataCinderTexture,
    strataDomeTexture,
    magmaTexture,
    smokeSprite,
    emberSprite,
    contactShadow,
    dispose: () => {
      rockBump.dispose();
      strataTexture.dispose();
      strataShieldTexture.dispose();
      strataCinderTexture.dispose();
      strataDomeTexture.dispose();
      magmaTexture.dispose();
      smokeSprite.dispose();
      emberSprite.dispose();
      contactShadow.dispose();
    },
  };
}
