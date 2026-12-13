import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { createIntroTextures } from './introTextures';
import { computeScrollChapterState } from '../utils/scroll3dMath';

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

const AURORA_VERTEX_SHADER = `
  varying vec2 vUv;
  uniform float uTime;
  uniform float uScroll;
  uniform float uPhase;

  void main() {
    vUv = uv;
    vec3 pos = position;
    float waveA = sin(pos.x * 0.24 + uTime * 0.65 + uPhase + uScroll * 4.0) * 1.45;
    float waveB = cos(pos.x * 0.42 - uTime * 0.45 + uPhase * 1.7) * 0.85;
    pos.y += (waveA + waveB) * (0.35 + uv.y * 0.9);
    pos.z += sin(pos.x * 0.18 + uTime * 0.4 + uPhase) * 1.6;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const AURORA_FRAGMENT_SHADER = `
  varying vec2 vUv;
  uniform float uTime;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform float uOpacity;
  uniform float uPhase;

  void main() {
    float verticalFade = smoothstep(0.0, 0.28, vUv.y) * (1.0 - smoothstep(0.45, 1.0, vUv.y));
    float horizontalFade = smoothstep(0.0, 0.18, vUv.x) * (1.0 - smoothstep(0.82, 1.0, vUv.x));
    float curtain = 0.55 + 0.45 * sin(vUv.x * 22.0 + uTime * 0.8 + uPhase);
    float shimmer = 0.65 + 0.35 * cos(vUv.x * 38.0 - uTime * 1.3 + vUv.y * 6.0);
    vec3 col = mix(uColorA, uColorB, clamp(vUv.y * 1.2 + 0.15 * sin(vUv.x * 6.0 + uTime * 0.5), 0.0, 1.0));
    float alpha = verticalFade * horizontalFade * curtain * shimmer * uOpacity;
    gl_FragColor = vec4(col, alpha);
  }
`;

const _cEmerald = new THREE.Color(0x1dd3b0);
const _cSapphire = new THREE.Color(0x4d8cff);
const _cViolet = new THREE.Color(0x7c4dff);
const _cGold = new THREE.Color(0xd5a94d);
const _cCrimson = new THREE.Color(0xc73542);
const _scratchA = new THREE.Color();
const _scratchB = new THREE.Color();

export function CosmicBackdrop() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [fallbackMode, setFallbackMode] = useState(false);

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
        alpha: false,
      });
    } catch {
      setFallbackMode(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.75));
    renderer.setSize(window.innerWidth, window.innerHeight);
    // Deep luminous midnight-indigo cosmos (never dead flat black)
    renderer.setClearColor(0x070c22, 1);

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070c22);
    scene.fog = new THREE.FogExp2(0x070c22, 0.011);

    const camera = new THREE.PerspectiveCamera(
      54,
      window.innerWidth / Math.max(1, window.innerHeight),
      0.1,
      200
    );
    camera.position.set(0, 0, 18);

    const textures = createIntroTextures(1);
    const disposables: Array<{ dispose: () => void }> = [textures];
    const track = <T extends { dispose: () => void }>(item: T): T => {
      disposables.push(item);
      return item;
    };

    // 1. Multi-Depth Interactive Bokeh Starfield (2400 stars spanning full scroll corridor)
    const starCount = isSoftwareGl ? 1200 : 2400;
    const starPositions = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);
    const palette = [
      new THREE.Color(0xf4dc9c),
      new THREE.Color(0x8be9fd),
      new THREE.Color(0xb49cff),
      new THREE.Color(0x4d8cff),
      new THREE.Color(0xf5f5ff),
    ];

    for (let i = 0; i < starCount; i++) {
      starPositions[i * 3] = (Math.random() - 0.5) * 90;
      starPositions[i * 3 + 1] = (Math.random() - 0.5) * 62;
      starPositions[i * 3 + 2] = 16 - Math.random() * 115;

      const c = palette[i % palette.length];
      starColors[i * 3] = c.r;
      starColors[i * 3 + 1] = c.g;
      starColors[i * 3 + 2] = c.b;
    }

    const starGeo = track(new THREE.BufferGeometry());
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
    const starMat = track(
      new THREE.PointsMaterial({
        size: 0.48,
        map: textures.glowSpriteMap,
        vertexColors: true,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const starField = new THREE.Points(starGeo, starMat);
    scene.add(starField);

    // 2. Interactive Foreground Constellation Filaments responding to cursor & scroll
    const filamentCount = 34;
    const filamentCoords: THREE.Vector3[] = [];
    for (let i = 0; i < filamentCount; i++) {
      const ang = (i / filamentCount) * Math.PI * 2;
      const rad = 5.5 + (i % 5) * 3.4;
      filamentCoords.push(
        new THREE.Vector3(
          Math.cos(ang) * rad * 1.45,
          Math.sin(ang) * rad * 0.9,
          -4 - (i % 6) * 5.2
        )
      );
    }
    const lineVerts: number[] = [];
    for (let i = 0; i < filamentCount; i++) {
      for (let j = i + 1; j < filamentCount; j++) {
        if (filamentCoords[i].distanceTo(filamentCoords[j]) < 8.8) {
          lineVerts.push(
            filamentCoords[i].x,
            filamentCoords[i].y,
            filamentCoords[i].z,
            filamentCoords[j].x,
            filamentCoords[j].y,
            filamentCoords[j].z
          );
        }
      }
    }
    const filamentGeo = track(new THREE.BufferGeometry());
    filamentGeo.setAttribute('position', new THREE.Float32BufferAttribute(lineVerts, 3));
    const filamentMat = track(
      new THREE.LineBasicMaterial({
        color: 0x7aa8ff,
        transparent: true,
        opacity: 0.24,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const filamentLines = new THREE.LineSegments(filamentGeo, filamentMat);
    scene.add(filamentLines);

    // 3. Sweeping 3D Volumetric Aurora Borealis Ribbons
    const auroraConfigs = [
      { y: 7.2, z: -20, rotX: 0.24, rotZ: -0.09, phase: 0.0, opacity: 0.58, w: 72, h: 13 },
      { y: -2.8, z: -32, rotX: -0.18, rotZ: 0.14, phase: 2.1, opacity: 0.52, w: 78, h: 14 },
      { y: 2.4, z: -48, rotX: 0.12, rotZ: -0.16, phase: 4.3, opacity: 0.46, w: 88, h: 16 },
    ];
    const auroraUniformsList: Array<{
      uTime: { value: number };
      uScroll: { value: number };
      uPhase: { value: number };
      uColorA: { value: THREE.Color };
      uColorB: { value: THREE.Color };
      uOpacity: { value: number };
    }> = [];

    for (const ac of auroraConfigs) {
      const geo = track(new THREE.PlaneGeometry(ac.w, ac.h, 48, 12));
      const uniforms = {
        uTime: { value: 0 },
        uScroll: { value: 0 },
        uPhase: { value: ac.phase },
        uColorA: { value: _cEmerald.clone() },
        uColorB: { value: _cViolet.clone() },
        uOpacity: { value: ac.opacity },
      };
      const mat = track(
        new THREE.ShaderMaterial({
          vertexShader: AURORA_VERTEX_SHADER,
          fragmentShader: AURORA_FRAGMENT_SHADER,
          uniforms,
          transparent: true,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(0, ac.y, ac.z);
      mesh.rotation.set(ac.rotX, 0, ac.rotZ);
      scene.add(mesh);
      auroraUniformsList.push(uniforms);
    }

    // 4. Celestial Scroll Waypoint Astrolabe Rings along the Z corridor
    const ringGeo = track(new THREE.TorusGeometry(11.5, 0.045, 10, 84));
    const ringMatGold = track(
      new THREE.MeshBasicMaterial({
        color: 0xd5a94d,
        transparent: true,
        opacity: 0.24,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const ringMatCyan = track(
      new THREE.MeshBasicMaterial({
        color: 0x4d8cff,
        transparent: true,
        opacity: 0.2,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const waypointRings: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(ringGeo, i % 2 === 0 ? ringMatGold : ringMatCyan);
      m.position.set((i % 2 === 0 ? -1 : 1) * 1.4, (i % 3 - 1) * 1.2, 4 - i * 11.5);
      m.rotation.set(0.22 * (i % 2 ? 1 : -1), 0.15 * i, i * 0.4);
      scene.add(m);
      waypointRings.push(m);
    }

    // Interactive Cursor Starlight Halo Sprite
    const cursorHaloMat = track(
      new THREE.SpriteMaterial({
        map: textures.glowSpriteMap,
        color: 0xf4dc9c,
        transparent: true,
        opacity: 0.35,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const cursorHalo = new THREE.Sprite(cursorHaloMat);
    cursorHalo.scale.set(9, 9, 1);
    cursorHalo.position.set(0, 0, -2);
    scene.add(cursorHalo);

    const state = {
      pointerX: 0,
      pointerY: 0,
      scrollProgress: 0,
      smoothScroll: 0,
      scrollVelocity: 0,
      lastScrollY: window.scrollY,
    };

    const onPointerMove = (e: PointerEvent) => {
      state.pointerX = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      state.pointerY = -((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1);
    };

    const SECTION_IDS = [
      'hero-stage',
      'eight-slots',
      'workflow-pipeline',
      'security-integrity',
      'workspace',
      'brief-studio',
      'footer-team',
    ];

    const onScroll = () => {
      const sy = window.scrollY;
      state.scrollVelocity = THREE.MathUtils.clamp((sy - state.lastScrollY) * 0.04, -1.8, 1.8);
      state.lastScrollY = sy;
      const ch = computeScrollChapterState(
        sy,
        document.documentElement.scrollHeight,
        window.innerHeight,
        SECTION_IDS.length
      );
      state.scrollProgress = ch.progress;

      const vhMid = window.innerHeight * 0.45;
      let activeIdx = 0;
      for (let i = 0; i < SECTION_IDS.length; i++) {
        const el = document.getElementById(SECTION_IDS[i]);
        if (el && el.getBoundingClientRect().top <= vhMid) {
          activeIdx = i;
        }
      }
      document.body.dataset.scrollChapter = String(activeIdx);
    };

    const onResize = () => {
      if (disposed) return;
      camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    onScroll();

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
          frameId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 52);
        }
      };
      frameId = window.setTimeout(poll, 6);
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.004, (now - lastTime) / 1000));
      lastTime = now;
      const elapsed = (now - startTime) / 1000;

      // Exponential smoothing for scroll depth & velocity decay
      const damp = 1 - Math.exp(-6.5 * dt);
      state.smoothScroll = THREE.MathUtils.lerp(state.smoothScroll, state.scrollProgress, damp);
      state.scrollVelocity = THREE.MathUtils.lerp(state.scrollVelocity, 0, damp);

      // Camera flies smoothly forward in Z and tilts subtly with scroll & pointer
      const targetCamX = state.pointerX * 1.85 + Math.sin(state.smoothScroll * Math.PI * 2) * 1.4;
      const targetCamY = state.pointerY * 1.25 - state.smoothScroll * 2.2;
      const targetCamZ = 18 - state.smoothScroll * 34;

      camera.position.x = THREE.MathUtils.lerp(camera.position.x, targetCamX, damp);
      camera.position.y = THREE.MathUtils.lerp(camera.position.y, targetCamY, damp);
      camera.position.z = THREE.MathUtils.lerp(camera.position.z, targetCamZ, damp);
      camera.rotation.z = THREE.MathUtils.lerp(
        camera.rotation.z,
        -state.pointerX * 0.035 + state.scrollVelocity * 0.018,
        damp
      );
      camera.lookAt(
        camera.position.x * 0.35,
        camera.position.y * 0.35 - 0.3,
        camera.position.z - 22
      );

      // Rotate starfield & filament constellation interactively
      starField.rotation.z = elapsed * 0.015 + state.smoothScroll * 0.55;
      starField.rotation.y = state.pointerX * 0.14;
      filamentLines.rotation.z = -elapsed * 0.025 + state.smoothScroll * 0.9;
      filamentLines.rotation.x = state.pointerY * 0.12;
      filamentLines.position.z = -state.smoothScroll * 22;

      cursorHalo.position.set(
        camera.position.x + state.pointerX * 9.5,
        camera.position.y + state.pointerY * 6.0,
        camera.position.z - 14
      );

      // Dynamic Aurora Palette Morph across scroll chapters:
      // Top (Hero): Emerald + Violet -> Mid (Workspace): Sapphire + Gold -> Bottom (Brief/Team): Gold + Crimson-Violet
      const s = state.smoothScroll;
      if (s < 0.5) {
        const k = s * 2;
        _scratchA.lerpColors(_cEmerald, _cSapphire, k);
        _scratchB.lerpColors(_cViolet, _cGold, k);
      } else {
        const k = (s - 0.5) * 2;
        _scratchA.lerpColors(_cSapphire, _cGold, k);
        _scratchB.lerpColors(_cGold, _cCrimson, k * 0.7);
      }

      auroraUniformsList.forEach((u, idx) => {
        u.uTime.value = elapsed;
        u.uScroll.value = s;
        u.uColorA.value.copy(idx % 2 === 0 ? _scratchA : _cEmerald).lerp(_cSapphire, idx * 0.18);
        u.uColorB.value.copy(idx % 2 === 0 ? _scratchB : _cViolet);
      });

      waypointRings.forEach((ring, idx) => {
        ring.rotation.z += dt * (0.09 + idx * 0.02) * (idx % 2 === 0 ? 1 : -1);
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
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      for (const item of disposables) {
        item.dispose();
      }
      renderer.dispose();
    };
  }, []);

  if (fallbackMode) {
    return (
      <div
        aria-hidden="true"
        className="fixed inset-0 z-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at 20% 20%, rgba(29, 211, 176, 0.22) 0%, transparent 50%), radial-gradient(ellipse at 80% 35%, rgba(124, 77, 255, 0.26) 0%, transparent 55%), radial-gradient(ellipse at 50% 85%, rgba(213, 169, 77, 0.16) 0%, transparent 55%), #070c22',
        }}
      />
    );
  }

  return (
    <div
      ref={mountRef}
      data-testid="cosmic-backdrop-canvas"
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none"
    />
  );
}
