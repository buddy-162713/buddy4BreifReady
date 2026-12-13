import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Layers, Sparkles } from 'lucide-react';
import { CATEGORY_DEFINITIONS } from '../shared/scoringEngine';
import type { CategoryId, CategorySlot } from '../shared/types';
import { HOLOGRAM_PAGE_TARGETS, type HologramPageTarget } from '../utils/scroll3dMath';

import {
  buildFibonacciHoloGlobe,
  buildOpticalProjectorBase,
  createHoloPlasmaMaterial,
  createHologramLabelTexture,
} from './hologramBuilder';

interface HologramStageProps {
  completeness: number;
  isAnalyzing: boolean;
  slots: Record<CategoryId, CategorySlot>;
  activeSlotId?: CategoryId | null;
  onSelectCategory?: (categoryId: CategoryId) => void;
  onSelectSection?: (sectionId: string) => void;
  className?: string;
}

type ViewPreset = 'orbital' | 'core' | 'nodes';

interface InteractiveTargetMeta {
  id: string;
  label: string;
  subtitle: string;
  kind: 'category' | 'page';
  categoryId?: CategoryId;
  sectionId: string;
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

export function HologramStage({
  completeness,
  isAnalyzing,
  slots,
  activeSlotId,
  onSelectCategory,
  onSelectSection,
  className = '',
}: HologramStageProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const callbacksRef = useRef({ onSelectCategory, onSelectSection });
  callbacksRef.current = { onSelectCategory, onSelectSection };

  const stateRef = useRef({
    completeness,
    isAnalyzing,
    slots,
    activeSlotId: activeSlotId ?? null,
    preset: 'nodes' as ViewPreset,
    pointerX: 0,
    pointerY: 0,
    dragYaw: 0,
    dragPitch: 0,
  });

  const [preset, setPreset] = useState<ViewPreset>('nodes');
  const [hoveredTarget, setHoveredTarget] = useState<InteractiveTargetMeta | null>(null);
  const [elementsExpanded, setElementsExpanded] = useState(true);
  const [webglFallback, setWebglFallback] = useState(false);

  useEffect(() => {
    stateRef.current.completeness = completeness;
    stateRef.current.isAnalyzing = isAnalyzing;
    stateRef.current.slots = slots;
    stateRef.current.activeSlotId = activeSlotId ?? null;
  }, [completeness, isAnalyzing, slots, activeSlotId]);

  useEffect(() => {
    stateRef.current.preset = preset;
  }, [preset]);

  const handleTriggerElement = (target: {
    kind: 'category' | 'page';
    categoryId?: CategoryId;
    sectionId: string;
  }) => {
    if (target.kind === 'category' && target.categoryId) {
      callbacksRef.current.onSelectCategory?.(target.categoryId);
    } else {
      callbacksRef.current.onSelectSection?.(target.sectionId);
    }
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: true,
      });
    } catch {
      setWebglFallback(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);

    const w = container.clientWidth || 640;
    const h = container.clientHeight || 420;
    renderer.setSize(w, h);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(42, w / Math.max(1, h), 0.1, 100);
    camera.position.set(0, 1.1, 9.6);

    const disposables: Array<{ dispose: () => void }> = [envTex];
    const track = <T extends { dispose: () => void }>(item: T): T => {
      disposables.push(item);
      return item;
    };

    // Calibrated Warm/Cool Optical Studio Lighting
    const hemi = new THREE.HemisphereLight(0x60a5fa, 0x3b1230, 0.95);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xf6dfaf, 2.35);
    key.position.set(5, 7.5, 6);
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x38bdf8, 1.75);
    rim.position.set(-6, -2, -5);
    scene.add(rim);

    const coreLight = new THREE.PointLight(0x4d8cff, 2.6, 15, 1.4);
    coreLight.position.set(0, 0.35, 0);
    scene.add(coreLight);

    const projectorGlowLight = new THREE.PointLight(0x38bdf8, 1.8, 7, 1.6);
    projectorGlowLight.position.set(0, -1.75, 0);
    scene.add(projectorGlowLight);

    // Master Hologram Root Group
    const rootGroup = new THREE.Group();
    rootGroup.position.y = 0.28;
    rootGroup.scale.setScalar(0.84);
    scene.add(rootGroup);

    // 1. Multi-Part Optical Hologram Projector Pedestal + Volumetric Beam Cone
    const projector = buildOpticalProjectorBase(track);
    rootGroup.add(projector.group);

    // Levitating Hologram Assembly (cleanly suspended above emitter bezel!)
    const holoFloatGroup = new THREE.Group();
    holoFloatGroup.position.y = 0.42;
    rootGroup.add(holoFloatGroup);

    // 2. 21st.dev-Style Holographic AI Plasma Orb + Refractive Iridescent Glass Containment Sphere
    const plasmaGeo = track(new THREE.SphereGeometry(0.9, 48, 48));
    const plasmaMat = track(createHoloPlasmaMaterial());
    const plasmaOrb = new THREE.Mesh(plasmaGeo, plasmaMat);

    const glassGeo = track(new THREE.SphereGeometry(1.16, 40, 40));
    const crystalMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0x7dd3fc,
        emissive: 0x162b5c,
        emissiveIntensity: 0.38,
        metalness: 0.06,
        roughness: 0.06,
        transmission: isSoftwareGl ? 0 : 0.76,
        transparent: true,
        opacity: isSoftwareGl ? 0.32 : 0.9,
        clearcoat: 1.0,
        iridescence: 1.0,
        iridescenceIOR: 1.42,
        ior: 1.48,
      })
    );
    const crystalMesh = new THREE.Mesh(glassGeo, crystalMat);
    crystalMesh.add(plasmaOrb);

    const coreLabelTex = track(createHologramLabelTexture('AI Workspace', '#38BDF8'));
    const coreSpriteMat = track(
      new THREE.SpriteMaterial({ map: coreLabelTex, transparent: true, depthTest: false })
    );
    const coreSprite = new THREE.Sprite(coreSpriteMat);
    coreSprite.scale.set(1.38, 0.34, 1);
    coreSprite.position.set(0, 1.82, 0);
    crystalMesh.add(coreSprite);

    const cageGeo = track(new THREE.IcosahedronGeometry(1.36, 1));
    const cageEdges = track(new THREE.EdgesGeometry(cageGeo, 1));
    const cageMat = track(
      new THREE.LineBasicMaterial({
        color: 0xf0d7a1,
        transparent: true,
        opacity: 0.42,
      })
    );
    const cageLines = new THREE.LineSegments(cageEdges, cageMat);

    // 3. 21st.dev Fibonacci Dot-Matrix Hologram Globe + Orbital Arcs + Traveling Data Pulses
    const holoGlobe = buildFibonacciHoloGlobe(track, 340, 1.56);

    // 4. Dual Calibrated Precision Gimbal Rings (Champagne Gold + Electric Cyan)
    const ringGeoOuter = track(new THREE.TorusGeometry(2.16, 0.028, 14, 84));
    const ringGeoMid = track(new THREE.TorusGeometry(1.86, 0.022, 14, 72));

    const goldRingMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xd5a94d,
        metalness: 0.94,
        roughness: 0.16,
        anisotropy: 0.75,
        emissive: 0x4a3107,
        emissiveIntensity: 0.3,
      })
    );
    const cyanRingMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        metalness: 0.65,
        roughness: 0.22,
        emissive: 0x0284c7,
        emissiveIntensity: 0.55,
      })
    );

    const ringOuter = new THREE.Mesh(ringGeoOuter, goldRingMat);
    const ringMid = new THREE.Mesh(ringGeoMid, cyanRingMat);
    ringMid.rotation.x = Math.PI / 3;

    holoFloatGroup.add(crystalMesh, cageLines, holoGlobe.globeGroup, ringOuter, ringMid);

    // Raycast Interactables List (flat mesh list — zero recursive traversal!)
    const interactables: THREE.Object3D[] = [];
    const metaByMesh = new Map<THREE.Object3D, InteractiveTargetMeta>();

    metaByMesh.set(crystalMesh, {
      id: 'page-workspace',
      label: 'Live AI Workspace',
      subtitle: 'Click to open Conversational Analyst',
      kind: 'page',
      sectionId: 'workspace',
    });
    interactables.push(crystalMesh);

    // 5. 8 Orbiting Category Elements with Luminous Projection Rays & Floating Tag Sprites
    const nodeGeo = track(new THREE.OctahedronGeometry(0.21, 0));
    const haloGeo = track(new THREE.TorusGeometry(0.31, 0.016, 8, 28));
    const filamentLineGeo = track(new THREE.BufferGeometry());
    const filamentPositions = new Float32Array(CATEGORY_DEFINITIONS.length * 2 * 3);
    filamentLineGeo.setAttribute('position', new THREE.BufferAttribute(filamentPositions, 3));
    const filamentLineMat = track(
      new THREE.LineBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.36,
        blending: THREE.AdditiveBlending,
      })
    );
    const filamentLines = new THREE.LineSegments(filamentLineGeo, filamentLineMat);
    holoFloatGroup.add(filamentLines);

    const categoryNodes: Array<{
      id: CategoryId;
      group: THREE.Group;
      hitMesh: THREE.Mesh;
      coreMat: THREE.MeshStandardMaterial;
      haloMat: THREE.MeshBasicMaterial;
      angleOffset: number;
      radius: number;
      yAmp: number;
    }> = [];

    CATEGORY_DEFINITIONS.forEach((def, idx) => {
      const nGroup = new THREE.Group();
      const coreMat = track(
        new THREE.MeshStandardMaterial({
          color: 0xa5a9b8,
          emissive: 0x33384d,
          emissiveIntensity: 0.72,
          metalness: 0.82,
          roughness: 0.18,
        })
      );
      const haloMat = track(
        new THREE.MeshBasicMaterial({
          color: 0xa5a9b8,
          transparent: true,
          opacity: 0.6,
        })
      );
      const nCore = new THREE.Mesh(nodeGeo, coreMat);
      const nHalo = new THREE.Mesh(haloGeo, haloMat);

      const labelTex = track(
        createHologramLabelTexture(
          def.id === 'success_metrics' ? 'Metrics' : def.label,
          '#D5A94D'
        )
      );
      const spriteMat = track(
        new THREE.SpriteMaterial({ map: labelTex, transparent: true, depthTest: false })
      );
      const sprite = new THREE.Sprite(spriteMat);
      sprite.scale.set(1.16, 0.28, 1);
      sprite.position.set(0, 0.44, 0);

      nGroup.add(nCore, nHalo, sprite);
      holoFloatGroup.add(nGroup);

      metaByMesh.set(nCore, {
        id: `cat-${def.id}`,
        label: def.label,
        subtitle: `Weight ${Math.round(def.weight * 100)}% · Click to inspect & decide`,
        kind: 'category',
        categoryId: def.id,
        sectionId: 'eight-slots',
      });
      interactables.push(nCore);

      categoryNodes.push({
        id: def.id,
        group: nGroup,
        hitMesh: nCore,
        coreMat,
        haloMat,
        angleOffset: (idx / CATEGORY_DEFINITIONS.length) * Math.PI * 2,
        radius: 3.16 + (idx % 2) * 0.36,
        yAmp: 0.72 + (idx % 3) * 0.16,
      });
    });

    // 6. 5 Outer Platform Page Beacons
    const outerPages: HologramPageTarget[] = HOLOGRAM_PAGE_TARGETS.filter(
      (p) => p.sectionId !== 'workspace'
    );
    const pageBeaconGeo = track(new THREE.DodecahedronGeometry(0.23, 0));
    const pageBeacons: Array<{
      group: THREE.Group;
      hitMesh: THREE.Mesh;
      mat: THREE.MeshStandardMaterial;
      baseAngle: number;
    }> = [];

    outerPages.forEach((page, idx) => {
      const pGroup = new THREE.Group();
      const colorHex = new THREE.Color(page.accentHex);
      const pMat = track(
        new THREE.MeshStandardMaterial({
          color: colorHex,
          emissive: colorHex,
          emissiveIntensity: 0.62,
          metalness: 0.78,
          roughness: 0.2,
        })
      );
      const pMesh = new THREE.Mesh(pageBeaconGeo, pMat);

      const tagTex = track(createHologramLabelTexture(page.shortLabel, page.accentHex));
      const tagMat = track(
        new THREE.SpriteMaterial({ map: tagTex, transparent: true, depthTest: false })
      );
      const tagSprite = new THREE.Sprite(tagMat);
      tagSprite.scale.set(1.28, 0.31, 1);
      tagSprite.position.set(0, 0.48, 0);

      pGroup.add(pMesh, tagSprite);
      holoFloatGroup.add(pGroup);

      metaByMesh.set(pMesh, {
        id: page.id,
        label: page.label,
        subtitle: 'Click to open page',
        kind: 'page',
        sectionId: page.sectionId,
      });
      interactables.push(pMesh);

      pageBeacons.push({
        group: pGroup,
        hitMesh: pMesh,
        mat: pMat,
        baseAngle: (idx / outerPages.length) * Math.PI * 2 + 0.35,
      });
    });

    // 7. Ambient Holographic Light Dust
    const dustCount = 220;
    const dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      dustPos[i * 3] = (Math.random() - 0.5) * 10;
      dustPos[i * 3 + 1] = (Math.random() - 0.5) * 6;
      dustPos[i * 3 + 2] = (Math.random() - 0.5) * 6;
    }
    const dustGeo = track(new THREE.BufferGeometry());
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    const dustMat = track(
      new THREE.PointsMaterial({
        color: 0xf0d7a1,
        size: 0.05,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
      })
    );
    const dustPoints = new THREE.Points(dustGeo, dustMat);
    scene.add(dustPoints);

    // Scratch allocations (zero allocations inside tick!)
    const raycaster = new THREE.Raycaster();
    const _pointerNdc = new THREE.Vector2();
    const _targetCamPos = new THREE.Vector3(0, 1.1, 9.6);
    const _arcPoint = new THREE.Vector3();
    const _colorConfirmed = new THREE.Color(0xd5a94d);
    const _colorUnclear = new THREE.Color(0x38bdf8);
    const _colorMissing = new THREE.Color(0xc73542);
    const _colorCrystal = new THREE.Color();

    let activeHoveredMesh: THREE.Object3D | null = null;
    let isDragging = false;
    let pointerDownPos = { x: 0, y: 0 };
    let lastDragPos = { x: 0, y: 0 };

    const pickHit = (clientX: number, clientY: number): THREE.Object3D | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      _pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -(((clientY - rect.top) / rect.height) * 2 - 1);
      raycaster.setFromCamera(_pointerNdc, camera);
      const hits = raycaster.intersectObjects(interactables, false);
      return hits[0]?.object ?? null;
    };

    const handlePointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      stateRef.current.pointerX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      stateRef.current.pointerY = -(((e.clientY - rect.top) / rect.height) * 2 - 1);

      if (isDragging) {
        const dx = e.clientX - lastDragPos.x;
        const dy = e.clientY - lastDragPos.y;
        lastDragPos = { x: e.clientX, y: e.clientY };
        stateRef.current.dragYaw += dx * 0.008;
        stateRef.current.dragPitch = THREE.MathUtils.clamp(
          stateRef.current.dragPitch + dy * 0.005,
          -0.45,
          0.45
        );
        return;
      }

      const hit = pickHit(e.clientX, e.clientY);
      if (hit !== activeHoveredMesh) {
        activeHoveredMesh = hit;
        const meta = hit ? metaByMesh.get(hit) ?? null : null;
        setHoveredTarget(meta);
        renderer.domElement.style.cursor = meta ? 'pointer' : 'grab';
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      isDragging = true;
      pointerDownPos = { x: e.clientX, y: e.clientY };
      lastDragPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerUp = (e: PointerEvent) => {
      isDragging = false;
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 7) return;
      const hit = pickHit(e.clientX, e.clientY);
      if (!hit) return;
      const meta = metaByMesh.get(hit);
      if (!meta) return;
      handleTriggerElement(meta);
    };

    container.addEventListener('pointermove', handlePointerMove);
    container.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointerup', handlePointerUp);

    const handleResize = () => {
      if (disposed || !container) return;
      const nw = container.clientWidth || 640;
      const nh = container.clientHeight || 420;
      camera.aspect = nw / Math.max(1, nh);
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', handleResize);

    const startTime = performance.now();
    let lastTime = startTime;
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 76);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const elapsed = (now - startTime) / 1000;
      const st = stateRef.current;

      const speedBoost = st.isAnalyzing ? 2.2 : 1.0;
      const motionFactor = reducedMotion ? 0 : 1;

      if (st.completeness >= 0.85) {
        _colorCrystal.copy(_colorConfirmed);
      } else if (st.completeness >= 0.35) {
        _colorCrystal.lerpColors(_colorUnclear, _colorConfirmed, (st.completeness - 0.35) / 0.5);
      } else {
        _colorCrystal.lerpColors(_colorMissing, _colorUnclear, st.completeness / 0.35);
      }

      // Update shaders & calibrated light color
      plasmaMat.uniforms.uTime.value = elapsed;
      plasmaMat.uniforms.uCompleteness.value = st.completeness;
      plasmaMat.uniforms.uAnalyzeBoost.value = st.isAnalyzing ? 1.0 : 0.0;
      plasmaMat.uniforms.uPrimaryColor.value.lerp(_colorCrystal, 0.08);
      projector.coneMat.uniforms.uTime.value = elapsed;
      projector.coneMat.uniforms.uIntensity.value = st.isAnalyzing ? 0.56 : 0.4;
      projector.emitterRingMat.emissiveIntensity = 1.2 + Math.sin(elapsed * 3.0) * 0.35;

      crystalMat.emissive.lerp(_colorCrystal, 0.06);
      coreLight.color.lerp(_colorCrystal, 0.08);

      const coreHovered = activeHoveredMesh === crystalMesh;
      const targetCoreScale = coreHovered ? 1.14 : 1.0;
      crystalMesh.scale.setScalar(THREE.MathUtils.lerp(crystalMesh.scale.x, targetCoreScale, 0.14));

      // Interactive camera orbit + preset framing
      if (st.preset === 'core') {
        _targetCamPos.set(st.pointerX * 0.65, 0.55 + st.pointerY * 0.4, 5.25);
      } else if (st.preset === 'nodes') {
        _targetCamPos.set(st.pointerX * 1.15, 1.55 + st.pointerY * 0.55, 9.7);
      } else {
        _targetCamPos.set(st.pointerX * 0.95, 0.9 + st.pointerY * 0.45, 8.35);
      }
      const dampAlpha = 1 - Math.exp(-5.5 * dt);
      camera.position.lerp(_targetCamPos, dampAlpha);
      camera.lookAt(0, 0.02, 0);

      // Smooth root orbit from drag + subtle motion
      rootGroup.rotation.y = THREE.MathUtils.lerp(rootGroup.rotation.y, st.dragYaw, dampAlpha);
      rootGroup.rotation.x = THREE.MathUtils.lerp(rootGroup.rotation.x, st.dragPitch, dampAlpha);

      // Animate Fibonacci Hologram Globe, Plasma Orb, Scan Ring & Traveling Pulses
      crystalMesh.rotation.y += dt * 0.32 * speedBoost * motionFactor;
      cageLines.rotation.y = -crystalMesh.rotation.y * 0.75;
      cageLines.rotation.z += dt * 0.1 * motionFactor;

      holoGlobe.globeGroup.rotation.y += dt * 0.14 * speedBoost * motionFactor;
      holoGlobe.arcs.forEach((arc) => {
        const u = ((elapsed * arc.speed * speedBoost * motionFactor) + arc.phase) % 1;
        arc.curve.getPointAt(u, _arcPoint);
        arc.pulseMesh.position.copy(_arcPoint);
      });

      // Vertical volumetric scan ring sweeping across globe sphere
      const scanY = Math.sin(elapsed * 1.15 * motionFactor) * 1.38;
      const scanR = Math.sqrt(Math.max(0.08, 1.56 * 1.56 - scanY * scanY));
      holoGlobe.scanRing.position.y = scanY;
      holoGlobe.scanRing.scale.set(scanR, scanR, 1);

      ringOuter.rotation.z += dt * 0.22 * speedBoost * motionFactor;
      ringOuter.rotation.x = Math.sin(elapsed * 0.35) * 0.24;
      ringMid.rotation.y += dt * 0.3 * speedBoost * motionFactor;
      dustPoints.rotation.y += dt * 0.05 * motionFactor;

      // Update 8 Category Elements + Luminous Filaments
      const filAttr = filamentLineGeo.attributes.position as THREE.BufferAttribute;
      categoryNodes.forEach((n, i) => {
        const slot = st.slots[n.id];
        const status = slot?.status ?? 'Missing';
        const isTarget = st.activeSlotId === n.id;
        const isHovered = activeHoveredMesh === n.hitMesh;

        if (status === 'Confirmed') {
          n.coreMat.color.lerp(_colorConfirmed, 0.12);
          n.coreMat.emissive.lerp(_colorConfirmed, 0.12);
          n.haloMat.color.lerp(_colorConfirmed, 0.12);
        } else if (status === 'Unclear') {
          n.coreMat.color.lerp(_colorUnclear, 0.12);
          n.coreMat.emissive.lerp(_colorUnclear, 0.12);
          n.haloMat.color.lerp(_colorUnclear, 0.12);
        } else {
          n.coreMat.color.lerp(_colorMissing, 0.12);
          n.coreMat.emissive.lerp(_colorMissing, 0.12);
          n.haloMat.color.lerp(_colorMissing, 0.12);
        }

        const theta = n.angleOffset + elapsed * 0.18 * speedBoost * motionFactor;
        const nx = Math.cos(theta) * n.radius;
        const ny = Math.sin(theta * 1.2 + n.angleOffset) * n.yAmp + 0.15;
        const nz = Math.sin(theta) * (n.radius * 0.56);
        n.group.position.set(nx, ny, nz);

        filAttr.setXYZ(i * 2, 0, 0, 0);
        filAttr.setXYZ(i * 2 + 1, nx, ny, nz);

        const targetScale = isHovered ? 1.55 : isTarget ? 1.38 : status === 'Confirmed' ? 1.18 : 1.0;
        n.group.scale.setScalar(THREE.MathUtils.lerp(n.group.scale.x, targetScale, 0.14));
        n.group.lookAt(camera.position);
      });
      filAttr.needsUpdate = true;

      // Update 5 Outer Platform Page Beacons
      pageBeacons.forEach((pb, i) => {
        const theta = pb.baseAngle - elapsed * 0.11 * motionFactor;
        const rx = 3.92;
        const rz = 2.05;
        pb.group.position.set(
          Math.cos(theta) * rx,
          1.42 + Math.sin(elapsed * 0.9 + i) * 0.34 - (i % 2) * 2.4,
          Math.sin(theta) * rz
        );
        const isHovered = activeHoveredMesh === pb.hitMesh;
        const targetS = isHovered ? 1.48 : 1.0;
        pb.group.scale.setScalar(THREE.MathUtils.lerp(pb.group.scale.x, targetS, 0.14));
        pb.mat.emissiveIntensity = isHovered ? 1.25 : 0.62;
        pb.group.lookAt(camera.position);
      });

      renderer.render(scene, camera);

      if (reducedMotion) return;
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    if (isSoftwareGl && !reducedMotion) tick();
    else frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      container.removeEventListener('pointermove', handlePointerMove);
      container.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('resize', handleResize);
      for (const item of disposables) {
        item.dispose();
      }
      renderer.dispose();
    };
  }, []);

  return (
    <div
      className={`relative w-full h-full flex flex-col ${className}`}
      data-testid="hologram-stage"
    >
      {/* Top 3D Viewport */}
      <div className="relative flex-1 min-h-[250px] w-full">
        {webglFallback ? (
          <img
            src="/src/assets/images/hologram_core_preview_1797176691912.jpg"
            alt="buddy4BriefReady 3D holographic matrix"
            className="w-full h-full object-cover opacity-80"
            referrerPolicy="no-referrer"
          />
        ) : (
          <div ref={mountRef} className="w-full h-full" />
        )}

        {/* Interactive 3D Hover Callout */}
        {hoveredTarget && (
          <div
            data-testid="hologram-hover-tooltip"
            className="pointer-events-none absolute top-3 right-3 z-20 rounded-xl bg-[#070C20]/95 border border-[#D5A94D]/55 px-3.5 py-2 shadow-lg max-w-[240px]"
          >
            <p className="text-xs font-semibold text-[#F0D7A1]">{hoveredTarget.label}</p>
            <p className="text-[11px] text-[#A5A9B8] mt-0.5">{hoveredTarget.subtitle}</p>
          </div>
        )}

        {/* View Presets & Toggle */}
        <div className="pointer-events-auto absolute bottom-2 right-3 z-20 flex items-center gap-1.5 px-2 py-1 rounded-xl bg-[#070C20]/92 border border-white/15 shadow-lg">
          {(
            [
              { id: 'nodes', label: 'All Nodes' },
              { id: 'orbital', label: 'Orbit' },
              { id: 'core', label: 'Core' },
            ] as Array<{ id: ViewPreset; label: string }>
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setPreset(item.id)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                preset === item.id
                  ? 'bg-[#D5A94D] text-[#05060B]'
                  : 'text-[#F5F5FF]/80 hover:bg-white/10'
              }`}
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setElementsExpanded((v) => !v)}
            aria-expanded={elementsExpanded}
            className="px-2.5 py-1 rounded-lg text-[11px] font-medium text-[#F0D7A1] hover:bg-white/10 whitespace-nowrap cursor-pointer"
          >
            {elementsExpanded ? '▾ Hide Map' : '▴ All 14'}
          </button>
        </div>
      </div>

      {/* Interactive All-Elements Explorer inside Hologram Panel (Every single element clickable to open its page!) */}
      {elementsExpanded && (
        <div
          data-testid="hologram-all-elements"
          className="relative z-20 border-t border-[#F0D7A1]/18 bg-[#070C20]/92 px-3.5 py-2.5 space-y-2"
        >
          {/* 8 Category Elements */}
          <div>
            <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-[#A5A9B8] mb-1.5">
              <span className="inline-flex items-center gap-1 text-[#F0D7A1]">
                <Sparkles className="w-3 h-3" aria-hidden="true" />
                8 Category Nodes (Click to Open Page)
              </span>
              <span className="font-mono-tabular">
                {Math.round(completeness * 100)}% Ready
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {CATEGORY_DEFINITIONS.map((def) => {
                const slot = slots[def.id];
                const pct = Math.round((slot?.confidence ?? 0) * 100);
                const status = slot?.status ?? 'Missing';
                const dotColor =
                  status === 'Confirmed'
                    ? 'border-[#D5A94D]/60 text-[#F0D7A1] bg-[#D5A94D]/12'
                    : status === 'Unclear'
                      ? 'border-[#4D8CFF]/60 text-[#93C5FD] bg-[#4D8CFF]/12'
                      : 'border-white/15 text-[#F5F5FF]/85 bg-white/5';

                return (
                  <button
                    key={def.id}
                    type="button"
                    onClick={() =>
                      handleTriggerElement({
                        kind: 'category',
                        categoryId: def.id,
                        sectionId: 'eight-slots',
                      })
                    }
                    aria-label={`Open ${def.label} hologram element page (${pct}%)`}
                    className={`px-2 py-1.5 rounded-lg border text-left transition-all hover:border-[#F0D7A1] hover:bg-white/10 cursor-pointer ${dotColor}`}
                  >
                    <div className="text-[11px] font-medium truncate">
                      {def.id === 'success_metrics' ? 'Metrics' : def.label}
                    </div>
                    <div className="text-[10px] font-mono-tabular opacity-85">
                      {Math.round(def.weight * 100)}% · {pct}%
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 6 Platform Page Elements */}
          <div>
            <div className="flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider text-[#A5A9B8] mb-1.5">
              <Layers className="w-3 h-3 text-[#4D8CFF]" aria-hidden="true" />
              <span>6 Platform Pages (Click to Jump)</span>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
              {HOLOGRAM_PAGE_TARGETS.map((page) => (
                <button
                  key={page.id}
                  type="button"
                  onClick={() =>
                    handleTriggerElement({
                      kind: 'page',
                      sectionId: page.sectionId,
                    })
                  }
                  aria-label={`Open ${page.label} page`}
                  className="px-2 py-1 rounded-md bg-white/5 hover:bg-[#4D8CFF]/20 border border-white/10 hover:border-[#4D8CFF]/60 text-[11px] font-medium text-[#F5F5FF] truncate text-center transition-colors cursor-pointer"
                >
                  {page.shortLabel}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
