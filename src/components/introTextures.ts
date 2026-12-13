import * as THREE from 'three';

export interface IntroTextureSet {
  goldColorMap: THREE.CanvasTexture;
  goldRoughnessMap: THREE.CanvasTexture;
  rockColorMap: THREE.CanvasTexture;
  rockBumpMap: THREE.CanvasTexture;
  gopuramBumpMap: THREE.CanvasTexture;
  glowSpriteMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  sunRayMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D canvas context unavailable');
  }
  return [canvas, ctx];
}

// Deterministic pseudo-random helper for repeatable procedural textures
function seededNoise(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function createIntroTextures(maxAnisotropy: number): IntroTextureSet {
  const rand = seededNoise(4049);

  // 1. Anisotropic Brushed Metallic Gold Albedo & Roughness Maps
  const [goldColorCanvas, gcCtx] = makeCanvas(256);
  const [goldRoughCanvas, grCtx] = makeCanvas(256);

  gcCtx.fillStyle = '#dfb154';
  gcCtx.fillRect(0, 0, 256, 256);
  grCtx.fillStyle = '#363636';
  grCtx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y++) {
    const streak = rand();
    const warmShift = Math.round((streak - 0.5) * 34);
    const r = Math.min(255, Math.max(180, 224 + warmShift));
    const g = Math.min(240, Math.max(135, 178 + Math.round(warmShift * 0.85)));
    const b = Math.min(165, Math.max(58, 86 + Math.round(warmShift * 0.6)));
    gcCtx.fillStyle = `rgb(${r},${g},${b})`;
    gcCtx.fillRect(0, y, 256, 1);

    const roughVal = Math.min(120, Math.max(28, Math.round(52 + (streak - 0.5) * 44)));
    grCtx.fillStyle = `rgb(${roughVal},${roughVal},${roughVal})`;
    grCtx.fillRect(0, y, 256, 1);
  }

  // Subtle horizontal brushed micro-scratches
  for (let i = 0; i < 180; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const w = 18 + rand() * 80;
    gcCtx.fillStyle = rand() > 0.5 ? 'rgba(255,244,208,0.12)' : 'rgba(130,88,22,0.10)';
    gcCtx.fillRect(x, y, w, 1);
  }

  const goldColorMap = new THREE.CanvasTexture(goldColorCanvas);
  goldColorMap.colorSpace = THREE.SRGBColorSpace;
  goldColorMap.wrapS = THREE.RepeatWrapping;
  goldColorMap.wrapT = THREE.RepeatWrapping;
  goldColorMap.repeat.set(0.6, 0.6);
  goldColorMap.anisotropy = maxAnisotropy;

  const goldRoughnessMap = new THREE.CanvasTexture(goldRoughCanvas);
  goldRoughnessMap.wrapS = THREE.RepeatWrapping;
  goldRoughnessMap.wrapT = THREE.RepeatWrapping;
  goldRoughnessMap.repeat.set(0.6, 0.6);
  goldRoughnessMap.anisotropy = maxAnisotropy;

  // 2. Sculpted Basalt Obsidian Rock Albedo + Bump Maps (with subtle gold mineral veins)
  const [rockColorCanvas, rcCtx] = makeCanvas(256);
  const [rockBumpCanvas, rbCtx] = makeCanvas(256);

  rcCtx.fillStyle = '#141824';
  rcCtx.fillRect(0, 0, 256, 256);
  rbCtx.fillStyle = '#808080';
  rbCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 900; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const sz = 4 + rand() * 18;
    const shade = 14 + Math.round(rand() * 26);
    rcCtx.fillStyle = `rgba(${shade}, ${shade + 4}, ${shade + 12}, 0.45)`;
    rcCtx.beginPath();
    rcCtx.moveTo(x, y);
    rcCtx.lineTo(x + sz, y + rand() * 6);
    rcCtx.lineTo(x + sz * 0.5, y + sz * 0.8);
    rcCtx.closePath();
    rcCtx.fill();

    const bump = 70 + Math.round(rand() * 140);
    rbCtx.fillStyle = `rgba(${bump},${bump},${bump},0.55)`;
    rbCtx.fillRect(x, y, sz * 0.8, sz * 0.45);
  }

  // Fine mineral gold cracks
  rcCtx.strokeStyle = 'rgba(213, 169, 77, 0.42)';
  rcCtx.lineWidth = 1.2;
  for (let v = 0; v < 12; v++) {
    rcCtx.beginPath();
    let vx = rand() * 256;
    let vy = rand() * 256;
    rcCtx.moveTo(vx, vy);
    for (let seg = 0; seg < 4; seg++) {
      vx += (rand() - 0.5) * 44;
      vy += 12 + rand() * 26;
      rcCtx.lineTo(vx, vy);
    }
    rcCtx.stroke();
  }

  const rockColorMap = new THREE.CanvasTexture(rockColorCanvas);
  rockColorMap.colorSpace = THREE.SRGBColorSpace;
  rockColorMap.wrapS = THREE.RepeatWrapping;
  rockColorMap.wrapT = THREE.RepeatWrapping;
  rockColorMap.anisotropy = maxAnisotropy;

  const rockBumpMap = new THREE.CanvasTexture(rockBumpCanvas);
  rockBumpMap.wrapS = THREE.RepeatWrapping;
  rockBumpMap.wrapT = THREE.RepeatWrapping;
  rockBumpMap.anisotropy = maxAnisotropy;

  // 3. Temple Gopuram Carved Bas-Relief Bump Map
  const [gopuramCanvas, gbCtx] = makeCanvas(256);
  gbCtx.fillStyle = '#707070';
  gbCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 16; row++) {
    const y = row * 16;
    gbCtx.fillStyle = row % 2 === 0 ? '#a8a8a8' : '#585858';
    gbCtx.fillRect(0, y, 256, 3);
    for (let col = 0; col < 16; col++) {
      const x = col * 16 + 3;
      gbCtx.fillStyle = '#c8c8c8';
      gbCtx.fillRect(x, y + 4, 10, 10);
      gbCtx.fillStyle = '#404040';
      gbCtx.fillRect(x + 2, y + 6, 6, 6);
    }
  }
  const gopuramBumpMap = new THREE.CanvasTexture(gopuramCanvas);
  gopuramBumpMap.wrapS = THREE.RepeatWrapping;
  gopuramBumpMap.wrapT = THREE.RepeatWrapping;
  gopuramBumpMap.anisotropy = maxAnisotropy;

  // 4. Soft Radial Bokeh Glow Sprite (eliminates sharp square point particles)
  const [glowCanvas, glCtx] = makeCanvas(64);
  const grad = glCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255, 252, 240, 1)');
  grad.addColorStop(0.25, 'rgba(248, 224, 158, 0.85)');
  grad.addColorStop(0.6, 'rgba(213, 169, 77, 0.25)');
  grad.addColorStop(1, 'rgba(213, 169, 77, 0)');
  glCtx.fillStyle = grad;
  glCtx.fillRect(0, 0, 64, 64);
  const glowSpriteMap = new THREE.CanvasTexture(glowCanvas);
  glowSpriteMap.colorSpace = THREE.SRGBColorSpace;

  // 5. Soft Radial Contact Shadow Plane Map
  const [shadowCanvas, shCtx] = makeCanvas(128);
  const shGrad = shCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
  shGrad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  shGrad.addColorStop(0.55, 'rgba(2, 4, 10, 0.35)');
  shGrad.addColorStop(1, 'rgba(2, 4, 10, 0)');
  shCtx.fillStyle = shGrad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadowMap = new THREE.CanvasTexture(shadowCanvas);
  contactShadowMap.colorSpace = THREE.SRGBColorSpace;

  // 6. Feathered Volumetric Sunbeam Map (fades both radially & laterally)
  const [rayCanvas, rayCtx] = makeCanvas(128);
  const vGrad = rayCtx.createLinearGradient(0, 0, 0, 128);
  vGrad.addColorStop(0, 'rgba(244, 220, 156, 0)');
  vGrad.addColorStop(0.25, 'rgba(244, 220, 156, 0.35)');
  vGrad.addColorStop(0.5, 'rgba(255, 246, 214, 0.9)');
  vGrad.addColorStop(0.75, 'rgba(244, 220, 156, 0.35)');
  vGrad.addColorStop(1, 'rgba(244, 220, 156, 0)');
  rayCtx.fillStyle = vGrad;
  rayCtx.fillRect(0, 0, 128, 128);
  rayCtx.globalCompositeOperation = 'destination-in';
  const hGrad = rayCtx.createLinearGradient(0, 0, 128, 0);
  hGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
  hGrad.addColorStop(0.5, 'rgba(0, 0, 0, 1)');
  hGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  rayCtx.fillStyle = hGrad;
  rayCtx.fillRect(0, 0, 128, 128);
  const sunRayMap = new THREE.CanvasTexture(rayCanvas);
  sunRayMap.colorSpace = THREE.SRGBColorSpace;

  return {
    goldColorMap,
    goldRoughnessMap,
    rockColorMap,
    rockBumpMap,
    gopuramBumpMap,
    glowSpriteMap,
    contactShadowMap,
    sunRayMap,
    dispose: () => {
      goldColorMap.dispose();
      goldRoughnessMap.dispose();
      rockColorMap.dispose();
      rockBumpMap.dispose();
      gopuramBumpMap.dispose();
      glowSpriteMap.dispose();
      contactShadowMap.dispose();
      sunRayMap.dispose();
    },
  };
}
