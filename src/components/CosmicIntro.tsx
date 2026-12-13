import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { SlidersHorizontal, Play, Pause, RotateCcw, ChevronDown, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { BrandLogo, OFFICIAL_LOGO_URL } from './BrandLogo';
import { createIntroTextures } from './introTextures';
import { hindiBgm, type HindiBgmStatus } from '../utils/hindiBgm';

interface CosmicIntroProps {
  onComplete: () => void;
}

interface SceneBeat {
  index: number;
  label: string;
  startSec: number;
  endSec: number;
}

type FinishPresetId = 'royal-gold' | 'imperial-bronze' | 'platinum-cobalt';

interface IntroLayerVisibility {
  constellation: boolean;
  gopuram: boolean;
  fortress: boolean;
  monogram: boolean;
  swoosh: boolean;
  rings: boolean;
}

interface EditableIntroConfig {
  titleText: string;
  taglineText: string;
  speed: 0.75 | 1 | 1.5;
  finish: FinishPresetId;
  layers: IntroLayerVisibility;
}

const STORAGE_KEY = 'b4br_intro_config_v1';

const DEFAULT_CONFIG: EditableIntroConfig = {
  titleText: 'buddy4BriefReady',
  taglineText: 'From vague requests to crystal-clear project briefs.',
  speed: 1,
  finish: 'royal-gold',
  layers: {
    constellation: true,
    gopuram: true,
    fortress: true,
    monogram: true,
    swoosh: true,
    rings: true,
  },
};

const FINISH_PRESETS: Record<
  FinishPresetId,
  {
    label: string;
    primaryGold: number;
    secondaryGold: number;
    emissiveGold: number;
    obsidianTint: number;
    rimTint: number;
    swatch: string;
  }
> = {
  'royal-gold': {
    label: 'Royal 24k Gold',
    primaryGold: 0xdfb154,
    secondaryGold: 0xf4dc9c,
    emissiveGold: 0x613f06,
    obsidianTint: 0x0f121c,
    rimTint: 0xc73542,
    swatch: '#D5A94D',
  },
  'imperial-bronze': {
    label: 'Imperial Bronze',
    primaryGold: 0xc87d44,
    secondaryGold: 0xf0bd86,
    emissiveGold: 0x52280a,
    obsidianTint: 0x161114,
    rimTint: 0xe66a1c,
    swatch: '#C87D44',
  },
  'platinum-cobalt': {
    label: 'Platinum & Cobalt',
    primaryGold: 0xd6e2ff,
    secondaryGold: 0xffffff,
    emissiveGold: 0x1b3773,
    obsidianTint: 0x101c34,
    rimTint: 0x4d8cff,
    swatch: '#9DBEFF',
  },
};

const INTRO_BEATS: SceneBeat[] = [
  { index: 1, label: 'Constellation Ignition', startSec: 0, endSec: 1.0 },
  { index: 2, label: 'Monument Rise', startSec: 1.0, endSec: 2.2 },
  { index: 3, label: 'B4B Monogram Forge', startSec: 2.2, endSec: 3.4 },
  { index: 4, label: 'Energy Swoosh', startSec: 3.4, endSec: 4.3 },
  { index: 5, label: 'Crest Lock & Reveal', startSec: 4.3, endSec: 5.5 },
  { index: 6, label: 'Portal Transition', startSec: 5.5, endSec: 6.2 },
];

const TOTAL_DURATION_SEC = 6.2;

function loadStoredConfig(): EditableIntroConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CONFIG;
    const parsed = JSON.parse(raw) as Partial<EditableIntroConfig>;
    return {
      titleText: typeof parsed.titleText === 'string' && parsed.titleText.trim() ? parsed.titleText : DEFAULT_CONFIG.titleText,
      taglineText:
        typeof parsed.taglineText === 'string' && parsed.taglineText.trim()
          ? parsed.taglineText
          : DEFAULT_CONFIG.taglineText,
      speed: parsed.speed === 0.75 || parsed.speed === 1 || parsed.speed === 1.5 ? parsed.speed : 1,
      finish:
        parsed.finish === 'royal-gold' ||
        parsed.finish === 'imperial-bronze' ||
        parsed.finish === 'platinum-cobalt'
          ? parsed.finish
          : 'royal-gold',
      layers: {
        ...DEFAULT_CONFIG.layers,
        ...(parsed.layers ?? {}),
      },
    };
  } catch {
    return DEFAULT_CONFIG;
  }
}

function detectSoftwareWebGL(): boolean {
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
    return true;
  }
}

function createLetterBShape(): THREE.Shape {
  const shape = new THREE.Shape();
  shape.moveTo(-0.56, -0.82);
  shape.lineTo(0.14, -0.82);
  shape.bezierCurveTo(0.56, -0.82, 0.56, -0.14, 0.22, -0.02);
  shape.lineTo(0.14, 0.02);
  shape.lineTo(0.22, 0.05);
  shape.bezierCurveTo(0.50, 0.14, 0.50, 0.82, 0.10, 0.82);
  shape.lineTo(-0.56, 0.82);
  shape.closePath();

  const topHole = new THREE.Path();
  topHole.moveTo(-0.22, 0.56);
  topHole.lineTo(-0.22, 0.18);
  topHole.lineTo(0.06, 0.18);
  topHole.bezierCurveTo(0.24, 0.18, 0.24, 0.56, 0.06, 0.56);
  topHole.closePath();
  shape.holes.push(topHole);

  const bottomHole = new THREE.Path();
  bottomHole.moveTo(-0.22, -0.12);
  bottomHole.lineTo(-0.22, -0.56);
  bottomHole.lineTo(0.10, -0.56);
  bottomHole.bezierCurveTo(0.30, -0.56, 0.30, -0.12, 0.10, -0.12);
  bottomHole.closePath();
  shape.holes.push(bottomHole);

  return shape;
}

function createNumber4Shape(): THREE.Shape {
  const shape = new THREE.Shape();
  shape.moveTo(0.10, -0.86);
  shape.lineTo(0.40, -0.86);
  shape.lineTo(0.40, -0.36);
  shape.lineTo(0.60, -0.36);
  shape.lineTo(0.60, -0.10);
  shape.lineTo(0.40, -0.10);
  shape.lineTo(0.40, 0.86);
  shape.lineTo(0.06, 0.86);
  shape.lineTo(-0.62, -0.12);
  shape.lineTo(-0.62, -0.36);
  shape.lineTo(0.10, -0.36);
  shape.closePath();

  const innerTri = new THREE.Path();
  innerTri.moveTo(0.10, -0.10);
  innerTri.lineTo(-0.26, -0.10);
  innerTri.lineTo(0.10, 0.44);
  innerTri.closePath();
  shape.holes.push(innerTri);

  return shape;
}

function easeOutCubic(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - clamped, 3);
}

// Pre-allocated scratch helpers outside render loop
const _scratchColor = new THREE.Color();

export function CosmicIntro({ onComplete }: CosmicIntroProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const [config, setConfig] = useState<EditableIntroConfig>(loadStoredConfig);
  const configRef = useRef<EditableIntroConfig>(config);
  configRef.current = config;

  const [editorOpen, setEditorOpen] = useState(false);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const [beat, setBeat] = useState<SceneBeat>(INTRO_BEATS[0]);
  const [currentSec, setCurrentSec] = useState(0);
  const [showOfficialCrest, setShowOfficialCrest] = useState(false);
  const [showTitleLockup, setShowTitleLockup] = useState(false);
  const [fadingOut, setFadingOut] = useState(false);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [bgmStatus, setBgmStatus] = useState<HindiBgmStatus>(() => hindiBgm.getStatus());

  const simTimeRef = useRef(0);
  const pointerTiltRef = useRef({ x: 0, y: 0 });
  const renderOnceRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const unsub = hindiBgm.subscribe(setBgmStatus);
    hindiBgm.start();
    return unsub;
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    } catch {
      // ignore storage errors
    }
    renderOnceRef.current?.();
  }, [config]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingInput = target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA';
      if (e.key === 'Escape') {
        onCompleteRef.current();
      } else if (!isEditingInput && e.key.toLowerCase() === 'e') {
        setEditorOpen((prev) => !prev);
      } else if (!isEditingInput && e.key === ' ') {
        e.preventDefault();
        setPaused((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const syncOverlaysToTime = (sec: number) => {
    setCurrentSec(sec);
    const activeBeat =
      INTRO_BEATS.find((b) => sec >= b.startSec && sec < b.endSec) ??
      INTRO_BEATS[INTRO_BEATS.length - 1];
    setBeat((prev) => (prev.index === activeBeat.index ? prev : activeBeat));
    setShowOfficialCrest(sec >= 4.55 && sec < TOTAL_DURATION_SEC);
    setShowTitleLockup(sec >= 4.75 && sec < TOTAL_DURATION_SEC);
    setFadingOut(sec >= 5.6);
  };

  const handleScrub = (nextSec: number) => {
    const clamped = Math.max(0, Math.min(TOTAL_DURATION_SEC - 0.05, nextSec));
    simTimeRef.current = clamped;
    syncOverlaysToTime(clamped);
    renderOnceRef.current?.();
  };

  const handleJumpBeat = (beatItem: SceneBeat) => {
    const targetSec = beatItem.startSec + (beatItem.endSec - beatItem.startSec) * 0.62;
    setPaused(true);
    handleScrub(targetSec);
  };

  const handleResetDefaults = () => {
    setConfig(DEFAULT_CONFIG);
    simTimeRef.current = 0;
    setPaused(false);
    syncOverlaysToTime(0);
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      const quickTimer = window.setTimeout(() => onCompleteRef.current(), 700);
      return () => window.clearTimeout(quickTimer);
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglUnavailable(true);
      const fallbackTimer = window.setTimeout(() => onCompleteRef.current(), 2200);
      return () => window.clearTimeout(fallbackTimer);
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    renderer.setClearColor(0x070c22, 1);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070c22);
    scene.fog = new THREE.FogExp2(0x070c22, 0.014);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 160);
    camera.position.set(0, 0.4, 15.2);

    const maxAnisotropy = isSoftwareGl ? 1 : renderer.capabilities.getMaxAnisotropy();
    const textures = createIntroTextures(maxAnisotropy);

    const disposables: Array<{ dispose: () => void }> = [envTex, textures];
    const track = <T extends { dispose: () => void }>(item: T): T => {
      disposables.push(item);
      return item;
    };

    // Studio Warm / Cool + Softbox + Specular Sweep Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xf2e2bc, 0x161b2f, 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff3d1, 2.4);
    keyLight.position.set(6, 10, 12);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 32;
      keyLight.shadow.camera.left = -5;
      keyLight.shadow.camera.right = 5;
      keyLight.shadow.camera.top = 5;
      keyLight.shadow.camera.bottom = -5;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xc73542, 2.0);
    rimLight.position.set(-8, -2, -7);
    scene.add(rimLight);

    const sweepLight = new THREE.PointLight(0xffe7aa, 5.5, 24, 1.4);
    sweepLight.position.set(-4, 2, 4.5);
    scene.add(sweepLight);

    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const softboxTop = new THREE.RectAreaLight(0xfff0c4, 3.2, 7, 2.2);
      softboxTop.position.set(0, 5.2, 4.5);
      softboxTop.lookAt(0, 0.2, 0);
      scene.add(softboxTop);

      const softboxSide = new THREE.RectAreaLight(0x4d8cff, 1.6, 3.5, 5);
      softboxSide.position.set(-5.8, 1.2, 3.5);
      softboxSide.lookAt(0, 0.2, 0);
      scene.add(softboxSide);
    }

    // 1. Bokeh Starfield & Cosmic Dust (Radial Glow Sprite — zero square pixels!)
    const starCount = 1100;
    const starPositions = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);
    const cGold = new THREE.Color(0xd5a94d);
    const cChampagne = new THREE.Color(0xf4dc9c);
    const cWhite = new THREE.Color(0xf5f5ff);
    const cEmber = new THREE.Color(0xc73542);

    for (let i = 0; i < starCount; i++) {
      const r = 7 + Math.random() * 44;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      starPositions[i * 3 + 2] = r * Math.cos(phi) - 8;

      const pick = Math.random();
      if (pick < 0.44) _scratchColor.copy(cChampagne);
      else if (pick < 0.72) _scratchColor.copy(cGold);
      else if (pick < 0.91) _scratchColor.copy(cWhite);
      else _scratchColor.copy(cEmber);

      starColors[i * 3] = _scratchColor.r;
      starColors[i * 3 + 1] = _scratchColor.g;
      starColors[i * 3 + 2] = _scratchColor.b;
    }

    const starGeo = track(new THREE.BufferGeometry());
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
    const starMat = track(
      new THREE.PointsMaterial({
        size: 0.34,
        map: textures.glowSpriteMap,
        vertexColors: true,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    // 2. Geometric Constellation Network
    const constellationGroup = new THREE.Group();
    constellationGroup.position.set(0, 0.85, -3.2);
    const nodeCoords: THREE.Vector3[] = [];
    const nodeCount = 26;
    for (let i = 0; i < nodeCount; i++) {
      const angle = (i / nodeCount) * Math.PI * 2 + (i % 3) * 0.2;
      const rad = 1.6 + (i % 4) * 1.1;
      nodeCoords.push(
        new THREE.Vector3(
          Math.cos(angle) * rad * 1.18,
          Math.sin(angle) * rad * 0.88,
          ((i % 5) - 2) * 0.35
        )
      );
    }

    const linePositions: number[] = [];
    for (let i = 0; i < nodeCount; i++) {
      for (let j = i + 1; j < nodeCount; j++) {
        if (nodeCoords[i].distanceTo(nodeCoords[j]) < 2.65) {
          linePositions.push(
            nodeCoords[i].x,
            nodeCoords[i].y,
            nodeCoords[i].z,
            nodeCoords[j].x,
            nodeCoords[j].y,
            nodeCoords[j].z
          );
        }
      }
    }

    const netLineGeo = track(new THREE.BufferGeometry());
    netLineGeo.setAttribute('position', new THREE.Float32BufferAttribute(linePositions, 3));
    const netLineMat = track(
      new THREE.LineBasicMaterial({
        color: 0xd5a94d,
        transparent: true,
        opacity: 0.5,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    constellationGroup.add(new THREE.LineSegments(netLineGeo, netLineMat));

    const netNodeGeo = track(new THREE.SphereGeometry(0.065, 10, 10));
    const netNodeMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xf4dc9c,
        transparent: true,
        opacity: 0.92,
      })
    );
    const netNodesMesh = new THREE.InstancedMesh(netNodeGeo, netNodeMat, nodeCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < nodeCount; i++) {
      dummy.position.copy(nodeCoords[i]);
      dummy.scale.setScalar(0.75 + (i % 3) * 0.35);
      dummy.updateMatrix();
      netNodesMesh.setMatrixAt(i, dummy.matrix);
    }
    netNodesMesh.instanceMatrix.needsUpdate = true;
    netNodesMesh.computeBoundingSphere();
    constellationGroup.add(netNodesMesh);
    scene.add(constellationGroup);

    // 3. Celestial God-Ray Sunburst behind Crest (softly feathered volumetric rays)
    const rayGroup = new THREE.Group();
    rayGroup.position.set(0, 1.1, -3.8);
    const rayPlaneGeo = track(new THREE.PlaneGeometry(0.95, 10.5));
    const rayMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xf4dc9c,
        map: textures.sunRayMap,
        transparent: true,
        opacity: 0.32,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    for (let i = 0; i < 12; i++) {
      const ray = new THREE.Mesh(rayPlaneGeo, rayMat);
      ray.rotation.z = (i / 12) * Math.PI;
      rayGroup.add(ray);
    }
    scene.add(rayGroup);

    // Studio PBR Materials (Procedural textures + high roughness contrast >= 0.25)
    const goldPrimaryMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xdfb154,
        map: textures.goldColorMap,
        roughnessMap: textures.goldRoughnessMap,
        bumpMap: textures.goldRoughnessMap,
        bumpScale: 0.015,
        emissive: 0x613f06,
        emissiveIntensity: 0.26,
        metalness: 0.96,
        roughness: 0.18,
        anisotropy: 0.85,
        envMapIntensity: 1.35,
      })
    );

    const goldGopuramMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xf4dc9c,
        map: textures.goldColorMap,
        bumpMap: textures.gopuramBumpMap,
        bumpScale: 0.045,
        emissive: 0x5c3e08,
        emissiveIntensity: 0.28,
        metalness: 0.88,
        roughness: 0.28,
        clearcoat: 0.35,
        envMapIntensity: 1.2,
      })
    );

    const obsidianClearcoatMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0x0f121c,
        metalness: 0.84,
        roughness: 0.18,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
        envMapIntensity: 1.25,
      })
    );

    const basaltRockMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.rockColorMap,
        bumpMap: textures.rockBumpMap,
        bumpScale: 0.08,
        metalness: 0.22,
        roughness: 0.72,
        flatShading: true,
      })
    );

    // Master Crest Group
    const crestRoot = new THREE.Group();
    crestRoot.position.set(0, 0.25, 0);
    scene.add(crestRoot);

    // Grounded Obsidian & Gold Ceremonial Pedestal + Soft Contact Shadow
    const pedestalGroup = new THREE.Group();
    pedestalGroup.position.set(0, -1.24, 0.05);

    const shadowPlaneGeo = track(new THREE.PlaneGeometry(5.6, 5.6));
    shadowPlaneGeo.rotateX(-Math.PI / 2);
    const shadowPlaneMat = track(
      new THREE.MeshBasicMaterial({
        map: textures.contactShadowMap,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      })
    );
    const contactShadow = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    contactShadow.position.y = -0.09;

    const plinthDiscGeo = track(new THREE.CylinderGeometry(2.25, 2.42, 0.14, 48));
    const plinthDisc = new THREE.Mesh(plinthDiscGeo, obsidianClearcoatMat);
    plinthDisc.receiveShadow = true;

    const plinthCollarGeo = track(new THREE.TorusGeometry(2.33, 0.042, 12, 64));
    plinthCollarGeo.rotateX(Math.PI / 2);
    const plinthCollar = new THREE.Mesh(plinthCollarGeo, goldPrimaryMat);
    plinthCollar.position.y = 0.04;

    pedestalGroup.add(contactShadow, plinthDisc, plinthCollar);
    crestRoot.add(pedestalGroup);

    // 4. Composite 10+ Part Sacred Temple Gopuram (Upper-Left Monument)
    const gopuramGroup = new THREE.Group();
    gopuramGroup.position.set(-0.34, 0.74, -0.34);

    const gopuramTiers = [
      { w: 1.62, h: 0.36, y: 0.18, d: 0.62 },
      { w: 1.36, h: 0.32, y: 0.52, d: 0.52 },
      { w: 1.12, h: 0.28, y: 0.82, d: 0.44 },
      { w: 0.88, h: 0.24, y: 1.08, d: 0.36 },
      { w: 0.66, h: 0.22, y: 1.31, d: 0.30 },
    ];
    for (const tier of gopuramTiers) {
      const tierGeo = track(new THREE.BoxGeometry(tier.w, tier.h, tier.d));
      const tierMesh = new THREE.Mesh(tierGeo, goldGopuramMat);
      tierMesh.position.y = tier.y;
      tierMesh.castShadow = !isSoftwareGl;
      tierMesh.receiveShadow = !isSoftwareGl;
      gopuramGroup.add(tierMesh);

      const corniceGeo = track(new THREE.BoxGeometry(tier.w + 0.14, 0.06, tier.d + 0.10));
      const corniceMesh = new THREE.Mesh(corniceGeo, goldPrimaryMat);
      corniceMesh.position.y = tier.y + tier.h * 0.5;
      gopuramGroup.add(corniceMesh);
    }

    // Recessed Dark Gateway Arch + Flanking Pilasters
    const archGeo = track(new THREE.BoxGeometry(0.42, 0.52, 0.66));
    const archMesh = new THREE.Mesh(archGeo, obsidianClearcoatMat);
    archMesh.position.set(0, 0.27, 0.04);
    gopuramGroup.add(archMesh);

    const pilasterGeo = track(new THREE.CylinderGeometry(0.045, 0.055, 0.56, 8));
    [-0.32, 0.32].forEach((px) => {
      const pilaster = new THREE.Mesh(pilasterGeo, goldPrimaryMat);
      pilaster.position.set(px, 0.28, 0.32);
      gopuramGroup.add(pilaster);
    });

    // Sala Barrel-Vault Crown + 5 Kalasa Finial Spires
    const crownGeo = track(new THREE.CylinderGeometry(0.18, 0.25, 0.72, 14));
    crownGeo.rotateZ(Math.PI / 2);
    const crownMesh = new THREE.Mesh(crownGeo, goldGopuramMat);
    crownMesh.position.set(0, 1.50, 0);
    gopuramGroup.add(crownMesh);

    const spireGeo = track(new THREE.ConeGeometry(0.042, 0.24, 10));
    [-0.24, -0.12, 0, 0.12, 0.24].forEach((sx, idx) => {
      const spire = new THREE.Mesh(spireGeo, goldPrimaryMat);
      spire.position.set(sx, idx === 2 ? 1.78 : 1.72, 0);
      spire.scale.y = idx === 2 ? 1.28 : 0.92;
      gopuramGroup.add(spire);
    });
    crestRoot.add(gopuramGroup);

    // 5. Composite Sculpted Rocky Hill Fortress (Upper-Right Landmark)
    const fortressGroup = new THREE.Group();
    fortressGroup.position.set(1.24, 0.62, -0.25);

    const ridgeConfigs = [
      { r: 0.80, h: 0.88, x: -0.20, z: 0, rotY: 0.4 },
      { r: 0.64, h: 1.08, x: 0.22, z: 0.08, rotY: 1.2 },
      { r: 0.58, h: 0.68, x: 0.56, z: -0.05, rotY: 2.1 },
    ];
    for (const rc of ridgeConfigs) {
      const cragGeo = track(new THREE.ConeGeometry(rc.r, rc.h, 7));
      const cragMesh = new THREE.Mesh(cragGeo, basaltRockMat);
      cragMesh.position.set(rc.x, rc.h * 0.44, rc.z);
      cragMesh.rotation.y = rc.rotY;
      cragMesh.castShadow = !isSoftwareGl;
      fortressGroup.add(cragMesh);
    }

    // Stepped Fortification Rampart + Twin Summit Shrine Keeps
    const rampartGeo = track(new THREE.BoxGeometry(0.86, 0.14, 0.34));
    const rampart = new THREE.Mesh(rampartGeo, obsidianClearcoatMat);
    rampart.position.set(0.20, 0.78, 0.14);
    const keepLeft = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.30, 0.18)), obsidianClearcoatMat);
    keepLeft.position.set(0.12, 0.98, 0.12);
    const keepRight = new THREE.Mesh(track(new THREE.BoxGeometry(0.15, 0.24, 0.15)), goldPrimaryMat);
    keepRight.position.set(0.32, 0.96, 0.08);
    fortressGroup.add(rampart, keepLeft, keepRight);
    crestRoot.add(fortressGroup);

    // 6. Beveled Extruded 3D B4B Monogram
    const extrudeSettings: THREE.ExtrudeGeometryOptions = {
      depth: 0.34,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.045,
      bevelSegments: 4,
      curveSegments: 16,
    };

    const leftBGeo = track(new THREE.ExtrudeGeometry(createLetterBShape(), extrudeSettings));
    leftBGeo.center();
    leftBGeo.computeVertexNormals();
    const leftBMesh = new THREE.Mesh(leftBGeo, obsidianClearcoatMat);
    leftBMesh.castShadow = !isSoftwareGl;
    const leftBRim = new THREE.Mesh(leftBGeo, goldPrimaryMat);
    leftBRim.position.set(0, 0, -0.06);
    leftBRim.scale.set(1.06, 1.06, 0.9);
    const leftBGroup = new THREE.Group();
    leftBGroup.add(leftBRim, leftBMesh);
    crestRoot.add(leftBGroup);

    const center4Geo = track(new THREE.ExtrudeGeometry(createNumber4Shape(), extrudeSettings));
    center4Geo.center();
    center4Geo.computeVertexNormals();
    const center4Mesh = new THREE.Mesh(center4Geo, goldPrimaryMat);
    center4Mesh.castShadow = !isSoftwareGl;
    crestRoot.add(center4Mesh);

    const rightBGeo = track(new THREE.ExtrudeGeometry(createLetterBShape(), extrudeSettings));
    rightBGeo.center();
    rightBGeo.computeVertexNormals();
    const rightBMesh = new THREE.Mesh(rightBGeo, goldGopuramMat);
    rightBMesh.castShadow = !isSoftwareGl;
    crestRoot.add(rightBMesh);

    const monogramGroup = new THREE.Group();
    monogramGroup.add(leftBGroup, center4Mesh, rightBMesh);
    crestRoot.add(monogramGroup);

    // 7. Aerodynamic Crimson-to-Orange-to-Amber Swoosh Ribbon
    const swooshPoints = [
      new THREE.Vector3(-2.38, -0.70, 0.56),
      new THREE.Vector3(-1.35, -0.58, 0.64),
      new THREE.Vector3(-0.35, -0.04, 0.68),
      new THREE.Vector3(0.55, 0.34, 0.62),
      new THREE.Vector3(1.55, 0.24, 0.54),
      new THREE.Vector3(2.18, 0.04, 0.42),
    ];
    const swooshCurve = new THREE.CatmullRomCurve3(swooshPoints);
    const swooshGeo = track(new THREE.TubeGeometry(swooshCurve, 64, 0.115, 12, false));
    const posAttr = swooshGeo.attributes.position as THREE.BufferAttribute;
    const swooshColors = new Float32Array(posAttr.count * 3);
    const cCrimson = new THREE.Color(0xc73542);
    const cOrange = new THREE.Color(0xe66a1c);
    const cAmber = new THREE.Color(0xf4dc9c);
    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const t = Math.max(0, Math.min(1, (vx + 2.38) / 4.56));
      if (t < 0.5) _scratchColor.lerpColors(cCrimson, cOrange, t * 2);
      else _scratchColor.lerpColors(cOrange, cAmber, (t - 0.5) * 2);
      swooshColors[i * 3] = _scratchColor.r;
      swooshColors[i * 3 + 1] = _scratchColor.g;
      swooshColors[i * 3 + 2] = _scratchColor.b;
    }
    swooshGeo.setAttribute('color', new THREE.BufferAttribute(swooshColors, 3));

    const swooshMat = track(
      new THREE.MeshPhysicalMaterial({
        vertexColors: true,
        emissive: 0x6b1c08,
        emissiveIntensity: 0.28,
        metalness: 0.38,
        roughness: 0.16,
        clearcoat: 1.0,
      })
    );
    const swooshMesh = new THREE.Mesh(swooshGeo, swooshMat);
    crestRoot.add(swooshMesh);

    // 8. Dual Concentric Metallic Rings
    const outerRingGeo = track(new THREE.TorusGeometry(2.68, 0.06, 18, 96));
    const outerRing = new THREE.Mesh(outerRingGeo, goldPrimaryMat);
    outerRing.position.set(0, 0.36, -0.06);

    const innerRingGeo = track(new THREE.TorusGeometry(2.50, 0.048, 18, 96));
    const innerRing = new THREE.Mesh(innerRingGeo, obsidianClearcoatMat);
    innerRing.position.set(0, 0.36, -0.02);

    crestRoot.add(outerRing, innerRing);

    // 9. Soft Bokeh Spark Swarm (zero square artifacts!)
    const sparkCount = 340;
    const sparkPos = new Float32Array(sparkCount * 3);
    const sparkColors = new Float32Array(sparkCount * 3);
    const sparkSeeds = new Float32Array(sparkCount * 3);
    for (let i = 0; i < sparkCount; i++) {
      sparkSeeds[i * 3] = Math.random() * Math.PI * 2;
      sparkSeeds[i * 3 + 1] = 1.2 + Math.random() * 3.3;
      sparkSeeds[i * 3 + 2] = (Math.random() - 0.5) * 2.5;
      _scratchColor.lerpColors(cChampagne, cEmber, Math.random() * 0.35);
      sparkColors[i * 3] = _scratchColor.r;
      sparkColors[i * 3 + 1] = _scratchColor.g;
      sparkColors[i * 3 + 2] = _scratchColor.b;
    }
    const sparkGeo = track(new THREE.BufferGeometry());
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
    sparkGeo.setAttribute('color', new THREE.BufferAttribute(sparkColors, 3));
    const sparkMat = track(
      new THREE.PointsMaterial({
        size: 0.32,
        map: textures.glowSpriteMap,
        vertexColors: true,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
    scene.add(sparkPoints);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let lastWallMs = performance.now();
    let frameId = 0;
    let disposed = false;
    let lastUiSyncMs = 0;
    let lastFinishApplied: FinishPresetId | null = null;
    const camCurrent = { x: 0, y: 0.4, z: 15.2 };

    const handlePointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / (window.innerWidth || 1) - 0.5) * 2;
      const ny = (e.clientY / (window.innerHeight || 1) - 0.5) * 2;
      pointerTiltRef.current.x = nx * 0.75;
      pointerTiltRef.current.y = -ny * 0.45;
    };
    window.addEventListener('pointermove', handlePointerMove, { passive: true });

    const handleResize = () => {
      if (disposed || !container) return;
      const wNew = container.clientWidth || window.innerWidth;
      const hNew = container.clientHeight || window.innerHeight;
      camera.aspect = wNew / hNew;
      camera.updateProjectionMatrix();
      renderer.setSize(wNew, hNew);
      renderFrame(0.016);
    };
    window.addEventListener('resize', handleResize);

    function applyConfigToMaterials(cfg: EditableIntroConfig) {
      if (lastFinishApplied !== cfg.finish) {
        lastFinishApplied = cfg.finish;
        const preset = FINISH_PRESETS[cfg.finish];
        goldPrimaryMat.color.setHex(preset.primaryGold);
        goldPrimaryMat.emissive.setHex(preset.emissiveGold);
        goldGopuramMat.color.setHex(preset.secondaryGold);
        goldGopuramMat.emissive.setHex(preset.emissiveGold);
        obsidianClearcoatMat.color.setHex(preset.obsidianTint);
        rimLight.color.setHex(preset.rimTint);
        netLineMat.color.setHex(preset.primaryGold);
        netNodeMat.color.setHex(preset.secondaryGold);
      }
      constellationGroup.visible = cfg.layers.constellation;
      rayGroup.visible = cfg.layers.constellation;
      gopuramGroup.visible = cfg.layers.gopuram;
      fortressGroup.visible = cfg.layers.fortress;
      monogramGroup.visible = cfg.layers.monogram;
      swooshMesh.visible = cfg.layers.swoosh;
      outerRing.visible = cfg.layers.rings;
      innerRing.visible = cfg.layers.rings;
    }

    function renderFrame(dt: number) {
      const cfg = configRef.current;
      applyConfigToMaterials(cfg);

      const elapsed = simTimeRef.current;
      stars.rotation.y = elapsed * 0.045;
      rayGroup.rotation.z = elapsed * 0.14;
      constellationGroup.rotation.z = -elapsed * 0.06;

      // Dynamic golden specular sweep across beveled metal
      sweepLight.position.x = Math.sin(elapsed * 1.45) * 4.8;
      sweepLight.position.y = 1.6 + Math.cos(elapsed * 1.1) * 1.1;

      const spAttr = sparkGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < sparkCount; i++) {
        const ang = sparkSeeds[i * 3] + elapsed * 0.95;
        const rad = sparkSeeds[i * 3 + 1] * (elapsed > 3.8 ? 0.86 : 1);
        spAttr.setXYZ(
          i,
          Math.cos(ang) * rad,
          sparkSeeds[i * 3 + 2] + Math.sin(elapsed * 2.0 + i) * 0.24,
          Math.sin(ang) * 1.35
        );
      }
      spAttr.needsUpdate = true;

      let camTargetX = pointerTiltRef.current.x;
      let camTargetY = 0.28 + pointerTiltRef.current.y;
      let camTargetZ = 10.2;

      if (elapsed < 1.0) {
        // Beat 1: Fast Constellation Ignition
        const t1 = easeOutCubic(elapsed / 1.0);
        constellationGroup.scale.setScalar(0.35 + t1 * 0.85);
        netLineMat.opacity = t1 * 0.72;
        rayMat.opacity = t1 * 0.24;
        pedestalGroup.scale.setScalar(0.01);
        gopuramGroup.scale.setScalar(0.01);
        fortressGroup.scale.setScalar(0.01);
        leftBGroup.scale.setScalar(0.01);
        center4Mesh.scale.setScalar(0.01);
        rightBMesh.scale.setScalar(0.01);
        swooshMesh.scale.setScalar(0.01);
        outerRing.scale.setScalar(0.01);
        innerRing.scale.setScalar(0.01);
        crestRoot.visible = false;
        camTargetZ = 15.2 - t1 * 3.4;
      } else if (elapsed < 2.2) {
        // Beat 2: Sacred Gopuram, Fortress & Ceremonial Plinth Rise
        const t2 = easeOutCubic((elapsed - 1.0) / 1.2);
        crestRoot.visible = true;
        crestRoot.scale.setScalar(0.95);
        crestRoot.position.y = 0.22;
        pedestalGroup.scale.setScalar(Math.max(0.02, t2));
        gopuramGroup.scale.setScalar(Math.max(0.02, t2));
        gopuramGroup.position.y = -0.35 + t2 * 1.09;
        fortressGroup.scale.setScalar(Math.max(0.02, t2));
        fortressGroup.position.y = -0.45 + t2 * 1.07;
        leftBGroup.scale.setScalar(0.01);
        center4Mesh.scale.setScalar(0.01);
        rightBMesh.scale.setScalar(0.01);
        swooshMesh.scale.setScalar(0.01);
        outerRing.scale.setScalar(0.01);
        innerRing.scale.setScalar(0.01);
        camTargetX += Math.sin(t2 * 1.8) * 0.55;
        camTargetZ = 11.8 - t2 * 1.2;
      } else if (elapsed < 3.4) {
        // Beat 3: Interlocking Beveled B4B Monogram Forge
        const t3 = (elapsed - 2.2) / 1.2;
        const eLeft = easeOutCubic(t3 * 1.45);
        const eCenter = easeOutCubic((t3 - 0.16) * 1.45);
        const eRight = easeOutCubic((t3 - 0.32) * 1.45);

        crestRoot.visible = true;
        crestRoot.scale.setScalar(0.95);
        pedestalGroup.scale.setScalar(1);
        gopuramGroup.scale.setScalar(1);
        gopuramGroup.position.y = 0.74;
        fortressGroup.scale.setScalar(1);
        fortressGroup.position.y = 0.62;

        leftBGroup.position.set(-1.36 - (1 - eLeft) * 0.9, -0.06, 0.18 + (1 - eLeft) * 3.0);
        leftBGroup.scale.setScalar(Math.max(0.02, eLeft));

        center4Mesh.position.set(0, -0.04, 0.26 + (1 - eCenter) * 3.4);
        center4Mesh.scale.setScalar(Math.max(0.02, eCenter));

        rightBMesh.position.set(1.33 + (1 - eRight) * 0.9, -0.06, 0.18 + (1 - eRight) * 3.0);
        rightBMesh.scale.setScalar(Math.max(0.02, eRight));

        swooshMesh.scale.setScalar(0.01);
        outerRing.scale.setScalar(0.01);
        innerRing.scale.setScalar(0.01);
        crestRoot.rotation.y = Math.sin(t3 * Math.PI) * 0.22;
        camTargetZ = 10.6 - t3 * 0.4;
      } else if (elapsed < 4.3) {
        // Beat 4: Crimson-to-Gold Aerodynamic Energy Wave
        const t4 = easeOutCubic((elapsed - 3.4) / 0.9);
        crestRoot.visible = true;
        crestRoot.scale.setScalar(0.95);
        pedestalGroup.scale.setScalar(1);
        gopuramGroup.scale.setScalar(1);
        fortressGroup.scale.setScalar(1);
        leftBGroup.position.set(-1.36, -0.06, 0.18);
        leftBGroup.scale.setScalar(1);
        center4Mesh.position.set(0, -0.04, 0.26);
        center4Mesh.scale.setScalar(1);
        rightBMesh.position.set(1.33, -0.06, 0.18);
        rightBMesh.scale.setScalar(1);

        swooshMesh.scale.set(Math.max(0.04, t4), 1, 1);
        swooshMesh.position.x = (1 - t4) * -1.3;
        swooshMat.emissiveIntensity = 0.28 + Math.sin(elapsed * 12) * 0.12;
        outerRing.scale.setScalar(0.01);
        innerRing.scale.setScalar(0.01);
        crestRoot.rotation.y = (1 - t4) * 0.14;
        camTargetZ = 10.2;
      } else if (elapsed < 5.5) {
        // Beat 5: Concentric Crest Rings Lock -> Official Emblem & Editable Title Lockup
        const tRing = easeOutCubic((elapsed - 4.3) / 0.45);
        const tCollapse = easeOutCubic((elapsed - 4.55) / 0.35);

        outerRing.scale.setScalar(Math.max(0.02, 2.2 - tRing * 1.2));
        innerRing.scale.setScalar(Math.max(0.02, 1.95 - tRing * 0.95));
        outerRing.rotation.z = (1 - tRing) * 1.1;
        innerRing.rotation.z = -(1 - tRing) * 1.1;

        if (elapsed < 4.85) {
          crestRoot.visible = true;
          crestRoot.position.y = 0.22 + 0.35 * tRing;
          crestRoot.scale.setScalar(Math.max(0.02, 0.95 * (1 - tCollapse)));
        } else {
          crestRoot.visible = false;
        }
        camTargetZ = 10.2 + tRing * 0.5;
      } else {
        // Beat 6: Portal Transition
        const t6 = easeOutCubic((elapsed - 5.5) / 0.7);
        crestRoot.visible = false;
        camTargetZ = 10.7 - t6 * 6.2;
      }

      // Smooth exponential camera damping (or immediate snap when scrubbing)
      const dampAlpha = dt > 0.08 ? 1 : 1 - Math.exp(-8.5 * Math.max(0.008, dt));
      camCurrent.x = THREE.MathUtils.lerp(camCurrent.x, camTargetX, dampAlpha);
      camCurrent.y = THREE.MathUtils.lerp(camCurrent.y, camTargetY, dampAlpha);
      camCurrent.z = THREE.MathUtils.lerp(camCurrent.z, camTargetZ, dampAlpha);
      camera.position.set(camCurrent.x, camCurrent.y, camCurrent.z);
      camera.lookAt(0, 0.15, 0);

      renderer.render(scene, camera);
    }

    renderOnceRef.current = () => {
      if (!disposed) {
        renderFrame(0.1);
      }
    };

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 4);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 36);
        }
      };
      frameId = window.setTimeout(poll, 4);
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const rawDt = Math.min(0.06, Math.max(0.001, (now - lastWallMs) / 1000));
      lastWallMs = now;

      if (!pausedRef.current) {
        simTimeRef.current = Math.min(
          TOTAL_DURATION_SEC,
          simTimeRef.current + rawDt * configRef.current.speed
        );
        if (now - lastUiSyncMs >= 55 || simTimeRef.current >= TOTAL_DURATION_SEC) {
          lastUiSyncMs = now;
          syncOverlaysToTime(simTimeRef.current);
        }
      }

      renderFrame(rawDt);

      if (!pausedRef.current && simTimeRef.current >= TOTAL_DURATION_SEC) {
        onCompleteRef.current();
        return;
      }

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    if (isSoftwareGl) tick();
    else frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      renderOnceRef.current = null;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('pointermove', handlePointerMove);
      for (const item of disposables) {
        item.dispose();
      }
      renderer.dispose();
    };
  }, []);

  const progressPct = Math.min(100, Math.round((currentSec / TOTAL_DURATION_SEC) * 100));
  const isCanonicalTitle = config.titleText.trim() === 'buddy4BriefReady';

  const toggleLayer = (key: keyof IntroLayerVisibility) => {
    setConfig((prev) => ({
      ...prev,
      layers: {
        ...prev.layers,
        [key]: !prev.layers[key],
      },
    }));
  };

  return (
    <div
      data-testid="cosmic-intro-overlay"
      className={`fixed inset-0 z-50 bg-[#070C22] transition-opacity duration-500 ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      role="region"
      aria-label="Cinematic brand reveal: buddy4BriefReady"
    >
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {webglUnavailable && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-[#05060B] via-[#0B1020] to-[#05060B] px-6 text-center">
          <div className="w-36 h-36 rounded-full overflow-hidden bg-white ring-2 ring-[#D5A94D]/80 shadow-[0_0_48px_rgba(213,169,77,0.35)] mb-5">
            <img
              src={OFFICIAL_LOGO_URL}
              alt="buddy4BriefReady official crest"
              className="w-full h-full object-cover object-[50%_50%] scale-[1.25]"
            />
          </div>
          <BrandLogo variant="transparent" size="lg" />
          <p className="mt-4 text-sm text-[#A5A9B8] max-w-md">{config.taglineText}</p>
        </div>
      )}

      {/* Minimal Top HUD (No backdrop-blur over WebGL, fits cleanly on 390px mobile) */}
      <div className="relative z-20 flex items-center justify-between gap-2 px-3 py-3.5 sm:px-8 sm:py-4">
        <div className="flex items-center gap-2 min-w-0 text-xs font-mono tracking-wider text-[#F0D7A1]/90">
          <span className="truncate max-w-[140px] sm:max-w-none">{config.titleText}</span>
          <span aria-hidden="true" className="hidden sm:inline text-[#A5A9B8]">·</span>
          <span className="hidden sm:inline text-[#A5A9B8] tabular-nums">
            0{beat.index}. {beat.label}
          </span>
          <span className="hidden md:inline text-[#A5A9B8]/70 tabular-nums">
            ({currentSec.toFixed(1)}s / {TOTAL_DURATION_SEC.toFixed(1)}s)
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => hindiBgm.toggleMute()}
            aria-label={bgmStatus.isMuted ? 'Unmute Hindi Raag BGM' : 'Mute Hindi Raag BGM'}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg text-xs font-medium bg-[#0B1020]/95 text-[#F0D7A1] border border-[#D5A94D]/40 hover:border-[#F0D7A1] hover:bg-[#141B33] transition-colors whitespace-nowrap cursor-pointer"
          >
            {bgmStatus.isMuted ? (
              <VolumeX className="w-3.5 h-3.5 text-[#A5A9B8]" aria-hidden="true" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-[#D5A94D]" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">
              {bgmStatus.isMuted
                ? 'BGM Muted'
                : bgmStatus.awaitingGesture
                  ? 'Tap for Hindi BGM'
                  : 'Raag Yaman BGM'}
            </span>
            <span className="sm:hidden">{bgmStatus.isMuted ? 'Muted' : 'BGM'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setEditorOpen((open) => !open);
              if (!editorOpen) setPaused(true);
            }}
            aria-expanded={editorOpen}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg text-xs font-medium bg-[#0B1020]/95 text-[#F0D7A1] border border-[#D5A94D]/40 hover:border-[#F0D7A1] hover:bg-[#141B33] transition-colors whitespace-nowrap cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="sm:hidden">{editorOpen ? 'Close' : 'Edit'}</span>
            <span className="hidden sm:inline">{editorOpen ? 'Close Editor' : 'Edit Intro'}</span>
          </button>

          <button
            type="button"
            onClick={onComplete}
            className="px-3 sm:px-4 py-2 rounded-lg text-xs font-medium bg-[#D5A94D] text-[#05060B] hover:bg-[#F0D7A1] transition-colors whitespace-nowrap font-semibold cursor-pointer"
          >
            Skip Intro
          </button>
        </div>
      </div>

      {/* Beat 5: Official Crest Medallion & Staggered Editable Typography */}
      <div
        className={`pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center px-6 transition-transform duration-300 ${
          editorOpen ? '-translate-y-24 sm:-translate-y-28' : 'translate-y-0'
        }`}
      >
        <div
          className={`${
            currentSec < 0.25 ? 'transition-none' : 'transition-all duration-200'
          } ${showOfficialCrest ? 'opacity-100 scale-100' : 'opacity-0 scale-90'}`}
        >
          <div className="relative w-44 h-44 sm:w-56 sm:h-56 rounded-full p-1.5 bg-gradient-to-br from-[#FFF7DF] via-[#D5A94D] to-[#7A5210] shadow-[0_0_72px_rgba(213,169,77,0.45)]">
            <div className="w-full h-full rounded-full overflow-hidden bg-white">
              <img
                src={OFFICIAL_LOGO_URL}
                alt="buddy4BriefReady official crest"
                className="w-full h-full object-cover object-[50%_50%] scale-[1.25]"
              />
            </div>
          </div>
        </div>

        <div
          className={`mt-8 flex flex-col items-center text-center ${
            currentSec < 0.25 ? 'transition-none' : 'transition-all duration-200'
          } ${showTitleLockup ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`}
        >
          {isCanonicalTitle ? (
            <h1 className="font-display font-bold tracking-tight flex items-baseline justify-center text-3xl sm:text-5xl md:text-6xl leading-none">
              <span className="text-[#F5F5FF] -translate-y-2 sm:-translate-y-3">buddy</span>
              <span className="mx-1.5 bg-gradient-to-b from-[#FFF7DF] via-[#F0D7A1] to-[#C28A2B] bg-clip-text text-transparent drop-shadow-[0_4px_20px_rgba(213,169,77,0.45)]">
                4
              </span>
              <span className="text-[#F5F5FF] translate-y-2 sm:translate-y-3">
                Brief<span className="text-[#D5A94D]">Ready</span>
              </span>
            </h1>
          ) : (
            <h1 className="font-display font-bold tracking-tight text-3xl sm:text-5xl md:text-6xl bg-gradient-to-b from-[#FFF7DF] via-[#F0D7A1] to-[#C28A2B] bg-clip-text text-transparent">
              {config.titleText}
            </h1>
          )}
          <p className="mt-6 text-xs sm:text-sm tracking-[0.2em] uppercase text-[#F5F5FF]/90 font-medium max-w-xl">
            {config.taglineText}
          </p>
        </div>
      </div>

      {/* Collapsible Bottom Intro Studio Dock (Editable Copy, Timeline, Speed, Finishes, Layers) */}
      {editorOpen && (
        <div
          data-testid="intro-editor-dock"
          className="fixed bottom-8 left-1/2 -translate-x-1/2 z-30 w-[min(900px,94vw)] rounded-2xl bg-[#0B1020]/95 border border-[#D5A94D]/45 shadow-[0_18px_48px_rgba(0,0,0,0.75)] p-4 text-xs text-[#F5F5FF]"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#D5A94D]" aria-hidden="true" />
              <span className="font-display font-semibold text-sm text-[#F0D7A1]">
                3D Intro Director
              </span>
              <span className="text-[#A5A9B8] hidden sm:inline">
                Drag mouse to parallax · Scrub timeline or toggle 3D layers
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleResetDefaults}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-[#A5A9B8] hover:text-[#F5F5FF] transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset</span>
              </button>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-[#F0D7A1] transition-colors"
              >
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Hide</span>
              </button>
            </div>
          </div>

          {/* Row 1: Playback, Timeline Scrubber, Speed & Beat Jump */}
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (simTimeRef.current >= TOTAL_DURATION_SEC - 0.1) {
                  simTimeRef.current = 0;
                }
                setPaused((p) => !p);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D5A94D] text-[#05060B] font-semibold hover:bg-[#F0D7A1] transition-colors"
            >
              {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              <span>{paused ? 'Play' : 'Pause'}</span>
            </button>

            <label className="flex-1 min-w-[180px] flex items-center gap-2">
              <span className="text-[#A5A9B8] font-mono tabular-nums w-10">
                {currentSec.toFixed(1)}s
              </span>
              <input
                type="range"
                min={0}
                max={TOTAL_DURATION_SEC - 0.05}
                step={0.05}
                value={currentSec}
                aria-label="Scrub intro timeline"
                onChange={(e) => {
                  setPaused(true);
                  handleScrub(parseFloat(e.target.value));
                }}
                className="w-full accent-[#D5A94D] cursor-pointer"
              />
            </label>

            <div className="flex items-center gap-1 bg-white/5 rounded-lg p-1">
              {([1, 1.5, 0.75] as const).map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => setConfig((prev) => ({ ...prev, speed: spd }))}
                  className={`px-2 py-1 rounded-md font-mono transition-colors ${
                    config.speed === spd
                      ? 'bg-[#D5A94D] text-[#05060B] font-semibold'
                      : 'text-[#A5A9B8] hover:text-white'
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>
          </div>

          {/* Row 2: Scene Beat Jumps & Finish Material Presets */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[#A5A9B8] mr-1">Scenes:</span>
              {INTRO_BEATS.map((b) => (
                <button
                  key={b.index}
                  type="button"
                  onClick={() => handleJumpBeat(b)}
                  className={`px-2 py-1 rounded-md font-mono transition-colors ${
                    beat.index === b.index
                      ? 'bg-[#D5A94D]/25 text-[#F0D7A1] border border-[#D5A94D]/60'
                      : 'bg-white/5 text-[#A5A9B8] hover:bg-white/10'
                  }`}
                  title={b.label}
                >
                  0{b.index}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[#A5A9B8] mr-1">Finish:</span>
              {(Object.keys(FINISH_PRESETS) as FinishPresetId[]).map((presetKey) => {
                const preset = FINISH_PRESETS[presetKey];
                const active = config.finish === presetKey;
                return (
                  <button
                    key={presetKey}
                    type="button"
                    onClick={() => setConfig((prev) => ({ ...prev, finish: presetKey }))}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border transition-colors ${
                      active
                        ? 'border-[#F0D7A1] bg-white/10 text-[#F5F5FF]'
                        : 'border-white/10 bg-white/5 text-[#A5A9B8] hover:text-white'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full inline-block"
                      style={{ backgroundColor: preset.swatch }}
                    />
                    <span>{preset.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Row 3: Editable Title, Tagline & 3D Layer Toggles */}
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="flex flex-col gap-1">
              <span className="text-[11px] text-[#A5A9B8]">Intro Title</span>
              <input
                type="text"
                value={config.titleText}
                maxLength={36}
                onChange={(e) => setConfig((prev) => ({ ...prev, titleText: e.target.value }))}
                className="px-2.5 py-1.5 rounded-lg bg-[#05060B] border border-white/15 focus:border-[#D5A94D] outline-none text-[#F5F5FF]"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] text-[#A5A9B8]">Tagline</span>
              <input
                type="text"
                value={config.taglineText}
                maxLength={90}
                onChange={(e) => setConfig((prev) => ({ ...prev, taglineText: e.target.value }))}
                className="px-2.5 py-1.5 rounded-lg bg-[#05060B] border border-white/15 focus:border-[#D5A94D] outline-none text-[#F5F5FF]"
              />
            </label>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="text-[#A5A9B8] mr-1">3D Layers:</span>
            {(
              [
                ['constellation', 'Constellation'],
                ['gopuram', 'Gopuram'],
                ['fortress', 'Fortress'],
                ['monogram', 'B4B'],
                ['swoosh', 'Swoosh'],
                ['rings', 'Rings'],
              ] as const
            ).map(([key, label]) => {
              const active = config.layers[key];
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => toggleLayer(key)}
                  className={`px-2.5 py-1 rounded-md border transition-colors ${
                    active
                      ? 'border-[#D5A94D]/60 bg-[#D5A94D]/20 text-[#F0D7A1]'
                      : 'border-white/10 bg-white/5 text-[#A5A9B8]/60 line-through'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Bottom slim progress bar */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 px-6 pb-3.5 sm:px-10">
        <div className="mx-auto max-w-md h-1 rounded-full bg-white/10 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#C73542] via-[#D5A94D] to-[#F0D7A1] transition-all duration-100"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>
    </div>
  );
}
