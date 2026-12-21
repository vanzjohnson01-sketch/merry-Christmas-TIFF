import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import type { DeviceQuality } from '../types/rose';
import { createSeededRandom, smoothstep } from '../utils/easing';

interface AtmosphereProps {
  quality: DeviceQuality;
  progressRef: React.MutableRefObject<number>;
  reducedMotion: boolean;
}

function createBokehTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0.0, 'rgba(255, 250, 232, 1.0)');
  grad.addColorStop(0.28, 'rgba(255, 224, 174, 0.78)');
  grad.addColorStop(0.62, 'rgba(255, 160, 180, 0.22)');
  grad.addColorStop(1.0, 'rgba(255, 140, 170, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSparkleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  const core = ctx.createRadialGradient(32, 32, 0, 32, 32, 18);
  core.addColorStop(0.0, 'rgba(255, 255, 245, 1.0)');
  core.addColorStop(0.4, 'rgba(255, 232, 172, 0.65)');
  core.addColorStop(1.0, 'rgba(255, 210, 145, 0.0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, 64, 64);

  ctx.save();
  ctx.translate(32, 32);
  for (let i = 0; i < 2; i++) {
    ctx.rotate((i * Math.PI) / 2);
    const ray = ctx.createLinearGradient(-30, 0, 30, 0);
    ray.addColorStop(0.0, 'rgba(255, 236, 190, 0)');
    ray.addColorStop(0.5, 'rgba(255, 252, 235, 0.95)');
    ray.addColorStop(1.0, 'rgba(255, 236, 190, 0)');
    ctx.fillStyle = ray;
    ctx.beginPath();
    ctx.ellipse(0, 0, 30, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Romantic Christmas lighting, studio reflections, and floating magical
 * particles rendered on a transparent foreground WebGL layer so the glowing
 * 3D rose overlaps the background photos and romantic letter with true depth.
 */
export function Atmosphere({ quality, progressRef, reducedMotion }: AtmosphereProps) {
  const bokehRef = useRef<THREE.Points>(null);
  const sparkleRef = useRef<THREE.Points>(null);
  const bloomGlowLightRef = useRef<THREE.PointLight>(null);
  const goldenAuraLightRef = useRef<THREE.PointLight>(null);

  const bokehCount = quality === 'high' ? 110 : quality === 'medium' ? 75 : 42;
  const sparkleCount = quality === 'high' ? 75 : quality === 'medium' ? 48 : 26;
  const shadowSize = quality === 'high' ? 2048 : 1024;

  const bokehTexture = useMemo(() => createBokehTexture(), []);
  const sparkleTexture = useMemo(() => createSparkleTexture(), []);

  const { bokehGeo, bokehMeta } = useMemo(() => {
    const rand = createSeededRandom(98123);
    const positions = new Float32Array(bokehCount * 3);
    const colors = new Float32Array(bokehCount * 3);
    const meta: Array<{
      baseX: number;
      baseY: number;
      baseZ: number;
      speed: number;
      driftAmp: number;
      phase: number;
    }> = [];

    const warmGold = new THREE.Color('#ffe0a3');
    const roseGlow = new THREE.Color('#ff9db8');
    const warmWhite = new THREE.Color('#fff7eb');
    const c = new THREE.Color();

    for (let i = 0; i < bokehCount; i++) {
      const radius = 0.65 + Math.pow(rand(), 0.72) * 3.1;
      const angle = rand() * Math.PI * 2;
      const baseX = Math.cos(angle) * radius;
      const baseZ = Math.sin(angle) * radius;
      const baseY = 0.25 + rand() * 5.2;

      positions[i * 3] = baseX;
      positions[i * 3 + 1] = baseY;
      positions[i * 3 + 2] = baseZ;

      const pick = rand();
      if (pick < 0.56) c.copy(warmGold);
      else if (pick < 0.82) c.copy(roseGlow);
      else c.copy(warmWhite);

      const brightness = 0.55 + rand() * 0.45;
      colors[i * 3] = c.r * brightness;
      colors[i * 3 + 1] = c.g * brightness;
      colors[i * 3 + 2] = c.b * brightness;

      meta.push({
        baseX,
        baseY,
        baseZ,
        speed: 0.06 + rand() * 0.11,
        driftAmp: 0.1 + rand() * 0.18,
        phase: rand() * Math.PI * 2,
      });
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return { bokehGeo: geo, bokehMeta: meta };
  }, [bokehCount]);

  const { sparkleGeo, sparkleMeta } = useMemo(() => {
    const rand = createSeededRandom(12252026);
    const positions = new Float32Array(sparkleCount * 3);
    const colors = new Float32Array(sparkleCount * 3);
    const meta: Array<{
      angle: number;
      radius: number;
      baseY: number;
      orbitSpeed: number;
      fallSpeed: number;
      phase: number;
      baseR: number;
      baseG: number;
      baseB: number;
    }> = [];

    const starGold = new THREE.Color('#ffebb8');
    const snowWhite = new THREE.Color('#fff9f2');
    const blushSpark = new THREE.Color('#ffc4d4');
    const c = new THREE.Color();

    for (let i = 0; i < sparkleCount; i++) {
      const radius = 0.55 + Math.pow(rand(), 0.78) * 2.25;
      const angle = rand() * Math.PI * 2;
      const baseY = 0.45 + rand() * 4.8;

      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = baseY;
      positions[i * 3 + 2] = Math.sin(angle) * radius;

      const pick = rand();
      if (pick < 0.5) c.copy(starGold);
      else if (pick < 0.82) c.copy(snowWhite);
      else c.copy(blushSpark);

      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;

      meta.push({
        angle,
        radius,
        baseY,
        orbitSpeed: (rand() > 0.5 ? 1 : -1) * (0.04 + rand() * 0.08),
        fallSpeed: 0.035 + rand() * 0.065,
        phase: rand() * Math.PI * 2,
        baseR: c.r,
        baseG: c.g,
        baseB: c.b,
      });
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return { sparkleGeo: geo, sparkleMeta: meta };
  }, [sparkleCount]);

  const bokehMaterial = useMemo(
    () =>
      new THREE.PointsMaterial({
        map: bokehTexture,
        size: quality === 'high' ? 0.1 : 0.115,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0.68,
        vertexColors: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    [bokehTexture, quality]
  );

  const sparkleMaterial = useMemo(
    () =>
      new THREE.PointsMaterial({
        map: sparkleTexture,
        size: quality === 'high' ? 0.115 : 0.125,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0.88,
        vertexColors: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    [sparkleTexture, quality]
  );

  useEffect(() => {
    return () => {
      bokehTexture.dispose();
      sparkleTexture.dispose();
      bokehGeo.dispose();
      sparkleGeo.dispose();
      bokehMaterial.dispose();
      sparkleMaterial.dispose();
    };
  }, [
    bokehTexture,
    sparkleTexture,
    bokehGeo,
    sparkleGeo,
    bokehMaterial,
    sparkleMaterial,
  ]);

  useFrame(({ clock }) => {
    const speedScale = reducedMotion ? 0.25 : 1.0;
    const t = clock.getElapsedTime() * speedScale;
    const progress = progressRef.current;

    if (bokehRef.current) {
      const posAttr = bokehGeo.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      for (let i = 0; i < bokehMeta.length; i++) {
        const m = bokehMeta[i];
        const yWrapped = ((m.baseY + t * m.speed) % 5.4) + 0.15;
        arr[i * 3] = m.baseX + Math.sin(t * 0.52 + m.phase) * m.driftAmp;
        arr[i * 3 + 1] = yWrapped;
        arr[i * 3 + 2] = m.baseZ + Math.cos(t * 0.45 + m.phase * 1.3) * m.driftAmp;
      }
      posAttr.needsUpdate = true;
    }

    if (sparkleRef.current) {
      const posAttr = sparkleGeo.attributes.position as THREE.BufferAttribute;
      const colAttr = sparkleGeo.attributes.color as THREE.BufferAttribute;
      const posArr = posAttr.array as Float32Array;
      const colArr = colAttr.array as Float32Array;
      const bloomBoost = 0.55 + 0.45 * smoothstep(0.45, 0.95, progress);

      for (let i = 0; i < sparkleMeta.length; i++) {
        const s = sparkleMeta[i];
        const ang = s.angle + t * s.orbitSpeed;
        const yFall = 5.4 - ((5.4 - s.baseY + t * s.fallSpeed) % 5.0);
        posArr[i * 3] = Math.cos(ang) * s.radius;
        posArr[i * 3 + 1] = yFall;
        posArr[i * 3 + 2] = Math.sin(ang) * s.radius;

        const twinkle =
          (0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.4 + s.phase), 2)) *
          bloomBoost;
        colArr[i * 3] = s.baseR * twinkle;
        colArr[i * 3 + 1] = s.baseG * twinkle;
        colArr[i * 3 + 2] = s.baseB * twinkle;
      }
      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;
    }

    const bloomOpen = smoothstep(0.48, 0.98, progress);
    const breath = 0.5 + 0.5 * Math.sin(clock.getElapsedTime() * 1.3);

    if (bloomGlowLightRef.current) {
      bloomGlowLightRef.current.intensity = 0.45 + bloomOpen * (1.85 + breath * 0.35);
    }
    if (goldenAuraLightRef.current) {
      goldenAuraLightRef.current.intensity = 0.25 + bloomOpen * (1.55 + (1 - breath) * 0.3);
    }
  });

  return (
    <group name="cinematic-christmas-atmosphere">
      {/* Procedural warm golden-rose Christmas studio IBL reflections */}
      <Environment resolution={256} frames={1}>
        <Lightformer
          form="ring"
          intensity={1.75}
          color="#ffe9c8"
          scale={8}
          position={[4, 6, 4]}
          target={[0, 2.5, 0]}
        />
        <Lightformer
          form="rect"
          intensity={2.2}
          color="#ffd1dc"
          scale={[6, 4, 1]}
          position={[-5, 4, -5]}
          target={[0, 2.8, 0]}
        />
        <Lightformer
          form="circle"
          intensity={1.05}
          color="#ffcf96"
          scale={6}
          position={[-5, 3.2, 4]}
          target={[0, 2.2, 0]}
        />
        <Lightformer
          form="rect"
          intensity={0.45}
          color="#2c4424"
          scale={[10, 10, 1]}
          position={[0, -3, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        />
      </Environment>

      <hemisphereLight args={['#ffecd6', '#1c121e', 0.58]} />

      {/* Warm champagne-gold key light casting soft sculptural shadows */}
      <directionalLight
        position={[3.6, 6.8, 4.2]}
        intensity={2.65}
        color="#fff0d8"
        castShadow
        shadow-mapSize-width={shadowSize}
        shadow-mapSize-height={shadowSize}
        shadow-camera-near={1}
        shadow-camera-far={16}
        shadow-camera-left={-3.4}
        shadow-camera-right={3.4}
        shadow-camera-top={5.4}
        shadow-camera-bottom={-1.2}
        shadow-bias={-0.00035}
        shadow-normalBias={0.025}
      />

      {/* Romantic rose-gold rim backlight outlining velvet petals & emerald leaves */}
      <spotLight
        position={[-2.8, 5.4, -3.6]}
        angle={0.58}
        penumbra={0.85}
        intensity={5.0}
        distance={14}
        decay={1.4}
        color="#ffc9d6"
      />

      {/* Soft warm holiday fill */}
      <directionalLight position={[-4.4, 2.6, 2.8]} intensity={0.75} color="#f5e6ff" />

      {/* Glowing crimson heart luminescence rising with full bloom */}
      <pointLight
        ref={bloomGlowLightRef}
        position={[0.15, 3.72, 0.35]}
        intensity={0.45}
        distance={4.5}
        decay={2}
        color="#ff4d72"
      />

      {/* Soft golden Christmas aura crowning the bloomed flower */}
      <pointLight
        ref={goldenAuraLightRef}
        position={[-0.35, 4.35, -0.25]}
        intensity={0.25}
        distance={5.2}
        decay={2}
        color="#ffd48a"
      />

      {/* Floating warm bokeh motes */}
      <points
        ref={bokehRef}
        geometry={bokehGeo}
        material={bokehMaterial}
        frustumCulled={false}
      />

      {/* Shimmering Christmas starlight sparkles */}
      <points
        ref={sparkleRef}
        geometry={sparkleGeo}
        material={sparkleMaterial}
        frustumCulled={false}
      />
    </group>
  );
}
