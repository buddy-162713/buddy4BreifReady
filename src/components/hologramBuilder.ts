import * as THREE from 'three';

export type TrackDisposable = <T extends { dispose: () => void }>(item: T) => T;

export function createBrushedMetalBumpTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 2) {
    const lum = 108 + Math.floor(Math.sin(y * 0.7) * 20 + ((y * 37) % 28));
    ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
    ctx.fillRect(0, y, 256, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.needsUpdate = true;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 126);
  grad.addColorStop(0, 'rgba(3, 6, 16, 0.82)');
  grad.addColorStop(0.5, 'rgba(6, 12, 32, 0.44)');
  grad.addColorStop(0.82, 'rgba(34, 211, 238, 0.14)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createHologramLabelTexture(
  title: string,
  accentHex: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 272;
  canvas.height = 66;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Translucent dark cosmic badge with double hairline rim
  ctx.fillStyle = 'rgba(6, 11, 30, 0.90)';
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(6, 8, 260, 50, 12);
  ctx.fill();
  ctx.stroke();

  // Luminous accent pip on left
  ctx.fillStyle = accentHex;
  ctx.beginPath();
  ctx.arc(24, 33, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#F5F5FF';
  ctx.font = '600 20px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 38, 34);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createHoloPlasmaMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCompleteness: { value: 0.2 },
      uAnalyzeBoost: { value: 0 },
      uPrimaryColor: { value: new THREE.Color(0x4d8cff) },
      uAccentColor: { value: new THREE.Color(0xf0d7a1) },
      uVioletColor: { value: new THREE.Color(0x7453c6) },
    },
    vertexShader: `
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;

      void main() {
        vLocalPos = position;
        vNormalView = normalize(normalMatrix * normal);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPosition.xyz;
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uCompleteness;
      uniform float uAnalyzeBoost;
      uniform vec3 uPrimaryColor;
      uniform vec3 uAccentColor;
      uniform vec3 uVioletColor;

      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;

      void main() {
        vec3 N = normalize(vNormalView);
        vec3 V = normalize(vViewPos);
        float ndotv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 2.35);

        // Domain-warped spherical plasma ribbons (21st.dev AI shader feel)
        vec3 p = normalize(vLocalPos) * 3.1;
        float t = uTime * (0.95 + uAnalyzeBoost * 0.9);
        float w1 = sin(p.x * 2.2 + t + cos(p.y * 1.9 - t * 0.7));
        float w2 = cos(p.y * 2.6 - t * 0.8 + sin(p.z * 2.3 + t * 0.6));
        float w3 = sin((p.x + p.z) * 2.0 + t * 1.15);
        float plasma = clamp(0.5 + 0.28 * w1 + 0.22 * w2 + 0.18 * w3, 0.0, 1.0);

        vec3 coreBlend = mix(uVioletColor, uPrimaryColor, smoothstep(0.18, 0.82, plasma));
        vec3 warmHighlight = mix(coreBlend, uAccentColor, smoothstep(0.55, 0.95, plasma) * (0.42 + uCompleteness * 0.48));

        // Crisp volumetric horizontal hologram scanlines
        float scan = 0.86 + 0.14 * sin(vLocalPos.y * 48.0 - uTime * 3.4);
        float rimGlow = fresnel * (1.2 + uAnalyzeBoost * 0.55);

        vec3 finalColor = warmHighlight * (0.55 + plasma * 0.6) * scan + mix(uPrimaryColor, uAccentColor, 0.5 + 0.5 * sin(t)) * rimGlow;
        float alpha = clamp(0.48 + fresnel * 0.48 + plasma * 0.14, 0.0, 0.96);
        gl_FragColor = vec4(finalColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

export function createProjectionConeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(0x38bdf8) },
      uGold: { value: new THREE.Color(0xf0d7a1) },
      uIntensity: { value: 0.42 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;

      void main() {
        vUv = uv;
        vNormalView = normalize(normalMatrix * normal);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPosition.xyz;
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      uniform vec3 uGold;
      uniform float uIntensity;

      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;

      void main() {
        vec3 N = normalize(vNormalView);
        vec3 V = normalize(vViewPos);
        float edgeFade = pow(abs(dot(N, V)), 1.35);

        // Smooth fade from condenser lens (vUv.y = 0) upward into the holographic sphere (vUv.y = 1)
        float verticalFade = smoothstep(0.0, 0.14, vUv.y) * pow(1.0 - vUv.y, 1.35);
        float rays = 0.72 + 0.28 * sin(vUv.x * 62.8318 + uTime * 0.85) * cos(vUv.x * 37.699 - uTime * 0.55);
        float sweep = 0.88 + 0.12 * sin(vUv.y * 24.0 - uTime * 2.8);

        vec3 tint = mix(uColor, uGold, 0.28 * (1.0 - vUv.y));
        float alpha = verticalFade * edgeFade * rays * sweep * uIntensity;
        gl_FragColor = vec4(tint, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

export interface ProjectorHardwareResult {
  group: THREE.Group;
  coneMat: THREE.ShaderMaterial;
  emitterRingMat: THREE.MeshStandardMaterial;
}

export function buildOpticalProjectorBase(track: TrackDisposable): ProjectorHardwareResult {
  const group = new THREE.Group();
  group.position.set(0, -2.52, 0);

  const brushedBump = track(createBrushedMetalBumpTexture());
  const shadowTex = track(createContactShadowTexture());

  // 1. Contact Grounding Shadow Disc
  const shadowGeo = track(new THREE.CircleGeometry(2.75, 48));
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
    })
  );
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.position.y = -0.14;

  // 2. Anodized Matte Obsidian Lower Chassis (roughness 0.72)
  const plinthGeo = track(new THREE.CylinderGeometry(1.72, 2.08, 0.22, 48));
  const obsidianMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x10162b,
      metalness: 0.35,
      roughness: 0.72,
      bumpMap: brushedBump,
      bumpScale: 0.012,
    })
  );
  const plinthMesh = new THREE.Mesh(plinthGeo, obsidianMat);

  // 3. Machined Brushed Titanium Upper Turret (roughness 0.36)
  const turretGeo = track(new THREE.CylinderGeometry(1.32, 1.56, 0.12, 48));
  const titaniumMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x26314f,
      metalness: 0.78,
      roughness: 0.36,
      bumpMap: brushedBump,
      bumpScale: 0.008,
    })
  );
  const turretMesh = new THREE.Mesh(turretGeo, titaniumMat);
  turretMesh.position.y = 0.14;

  // 4. Champagne Gold Chamfered Bezel Collar (roughness 0.16)
  const bezelGeo = track(new THREE.TorusGeometry(1.46, 0.048, 16, 64));
  bezelGeo.rotateX(Math.PI / 2);
  const goldMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xd5a94d,
      metalness: 0.94,
      roughness: 0.16,
      anisotropy: 0.75,
    })
  );
  const bezelMesh = new THREE.Mesh(bezelGeo, goldMat);
  bezelMesh.position.y = 0.19;

  // 5. 8 Radial Heatsink Louvers around the Chassis
  const finGeo = track(new THREE.BoxGeometry(0.11, 0.11, 0.42));
  const finMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xb88b3a,
      metalness: 0.86,
      roughness: 0.3,
    })
  );
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const fin = new THREE.Mesh(finGeo, finMat);
    fin.position.set(Math.cos(angle) * 1.66, 0.08, Math.sin(angle) * 1.66);
    fin.rotation.y = -angle + Math.PI / 2;
    group.add(fin);
  }

  // 6. Optical Sapphire Condenser Dome + Luminous Emitter Ring
  const domeGeo = track(
    new THREE.SphereGeometry(0.92, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.35)
  );
  const domeMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x1e3a8a,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.42,
      metalness: 0.12,
      roughness: 0.06,
      clearcoat: 1.0,
      iridescence: 0.9,
      transparent: true,
      opacity: 0.85,
    })
  );
  const domeMesh = new THREE.Mesh(domeGeo, domeMat);
  domeMesh.position.y = -0.34;

  const emitterRingGeo = track(new THREE.TorusGeometry(0.94, 0.028, 12, 48));
  emitterRingGeo.rotateX(Math.PI / 2);
  const emitterRingMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.4,
      metalness: 0.5,
      roughness: 0.18,
    })
  );
  const emitterRing = new THREE.Mesh(emitterRingGeo, emitterRingMat);
  emitterRing.position.y = 0.21;

  // 7. Volumetric Projection Cone rising up into the Levitating Globe
  const coneGeo = track(new THREE.CylinderGeometry(2.15, 0.9, 2.85, 48, 1, true));
  const coneMat = track(createProjectionConeMaterial());
  const coneMesh = new THREE.Mesh(coneGeo, coneMat);
  coneMesh.position.y = 1.62;

  group.add(
    shadowMesh,
    plinthMesh,
    turretMesh,
    bezelMesh,
    domeMesh,
    emitterRing,
    coneMesh
  );

  return { group, coneMat, emitterRingMat };
}

export interface FibonacciHoloGlobeResult {
  globeGroup: THREE.Group;
  dotInstanced: THREE.InstancedMesh;
  arcs: Array<{
    curve: THREE.CatmullRomCurve3;
    pulseMesh: THREE.Mesh;
    speed: number;
    phase: number;
  }>;
  scanRing: THREE.Mesh;
}

export function buildFibonacciHoloGlobe(
  track: TrackDisposable,
  dotCount = 340,
  radius = 1.56
): FibonacciHoloGlobeResult {
  const globeGroup = new THREE.Group();

  // 1. Fibonacci Sphere Dot-Matrix (InstancedMesh — single draw call!)
  const dotGeo = track(new THREE.SphereGeometry(0.021, 6, 6));
  const dotMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const dotInstanced = new THREE.InstancedMesh(dotGeo, dotMat, dotCount);
  const dummy = new THREE.Object3D();
  const cBlue = new THREE.Color(0x60a5fa);
  const cCyan = new THREE.Color(0x38bdf8);
  const cGold = new THREE.Color(0xf0d7a1);
  const tmpColor = new THREE.Color();

  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < dotCount; i++) {
    const y = 1 - (i / (dotCount - 1)) * 2;
    const rAtY = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i;

    dummy.position.set(
      Math.cos(theta) * rAtY * radius,
      y * radius,
      Math.sin(theta) * rAtY * radius
    );
    // Subtle organic dot scale variation
    const scale = 0.82 + ((i * 19) % 10) * 0.036;
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    dotInstanced.setMatrixAt(i, dummy.matrix);

    if (i % 7 === 0) tmpColor.copy(cGold);
    else if (i % 3 === 0) tmpColor.copy(cCyan);
    else tmpColor.copy(cBlue);
    dotInstanced.setColorAt(i, tmpColor);
  }
  dotInstanced.instanceMatrix.needsUpdate = true;
  if (dotInstanced.instanceColor) dotInstanced.instanceColor.needsUpdate = true;
  dotInstanced.computeBoundingSphere();
  globeGroup.add(dotInstanced);

  // 2. Curved 3D Great-Circle Transport Arcs + Traveling Data Pulses
  const arcConfigs = [
    { tiltX: 0.45, tiltZ: 0.25, color: 0x38bdf8, speed: 0.34, phase: 0.0 },
    { tiltX: -0.62, tiltZ: 0.85, color: 0xf0d7a1, speed: 0.28, phase: 0.33 },
    { tiltX: 1.05, tiltZ: -0.45, color: 0x4d8cff, speed: 0.4, phase: 0.66 },
    { tiltX: -0.25, tiltZ: -1.1, color: 0xc084fc, speed: 0.31, phase: 0.18 },
  ];

  const pulseGeo = track(new THREE.SphereGeometry(0.042, 10, 10));
  const arcs: FibonacciHoloGlobeResult['arcs'] = [];

  arcConfigs.forEach((cfg) => {
    const pts: THREE.Vector3[] = [];
    const arcRadius = radius * 1.04;
    const euler = new THREE.Euler(cfg.tiltX, 0, cfg.tiltZ);
    for (let s = 0; s < 32; s++) {
      const a = (s / 32) * Math.PI * 2;
      const v = new THREE.Vector3(Math.cos(a) * arcRadius, 0, Math.sin(a) * arcRadius);
      v.applyEuler(euler);
      pts.push(v);
    }
    const curve = new THREE.CatmullRomCurve3(pts, true);
    const tubeGeo = track(new THREE.TubeGeometry(curve, 64, 0.008, 6, true));
    const tubeMat = track(
      new THREE.MeshBasicMaterial({
        color: cfg.color,
        transparent: true,
        opacity: 0.36,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);
    globeGroup.add(tubeMesh);

    const pulseMat = track(
      new THREE.MeshBasicMaterial({
        color: cfg.color,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
      })
    );
    const pulseMesh = new THREE.Mesh(pulseGeo, pulseMat);
    globeGroup.add(pulseMesh);

    arcs.push({
      curve,
      pulseMesh,
      speed: cfg.speed,
      phase: cfg.phase,
    });
  });

  // 3. Volumetric Vertical Holographic Scan Ring
  const scanGeo = track(new THREE.TorusGeometry(1.0, 0.013, 8, 64));
  scanGeo.rotateX(Math.PI / 2);
  const scanMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const scanRing = new THREE.Mesh(scanGeo, scanMat);
  globeGroup.add(scanRing);

  return { globeGroup, dotInstanced, arcs, scanRing };
}
