import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { BotanicalTextureSet } from '../three/textures';
import { sampleStemPoint, sampleStemTangent } from '../three/stemCurve';
import {
  PETAL_TIER_COUNT,
  buildPetalSpecs,
  createTierPetalGeometry,
} from '../three/petalGeometry';
import { createSepalGeometry } from '../three/leafGeometry';
import {
  easeOrganicBloom,
  easeOutBack,
  easeOutCubic,
  lerp,
  remap,
  smoothstep,
} from '../utils/easing';

interface RoseHeadProps {
  textures: BotanicalTextureSet;
  progressRef: React.MutableRefObject<number>;
  windRef: React.MutableRefObject<{ x: number; z: number; time: number }>;
}

const SEPAL_COUNT = 5;
const _pt = new THREE.Vector3();
const _tan = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();

function createAuraTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0.0, 'rgba(255, 220, 165, 0.72)');
  grad.addColorStop(0.28, 'rgba(255, 118, 148, 0.42)');
  grad.addColorStop(0.62, 'rgba(185, 24, 62, 0.14)');
  grad.addColorStop(1.0, 'rgba(120, 10, 38, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * The centerpiece rose blossom: swollen urn-shaped receptacle, 5 peeling sepals,
 * warm golden stamen core, and 44 layered morphing velvet crimson petals that
 * unfold organically from outer guard petals inward to the cupped heart.
 */
export function RoseHead({ textures, progressRef, windRef }: RoseHeadProps) {
  const headGroupRef = useRef<THREE.Group>(null);
  const receptacleRef = useRef<THREE.Mesh>(null);
  const stamenGroupRef = useRef<THREE.Group>(null);
  const auraSpriteRef = useRef<THREE.Sprite>(null);
  const sepalPivotRefs = useRef<(THREE.Group | null)[]>([]);
  const sepalMeshRefs = useRef<(THREE.Mesh | null)[]>([]);
  const petalPivotRefs = useRef<(THREE.Group | null)[]>([]);
  const petalMeshRefs = useRef<(THREE.Mesh | null)[]>([]);

  const auraTexture = useMemo(() => createAuraTexture(), []);

  const petalSpecs = useMemo(() => buildPetalSpecs(), []);

  // 5 sculpted morph-target geometries shared across tiers (inner heart -> outer guard)
  const tierGeometries = useMemo(() => {
    return Array.from({ length: PETAL_TIER_COUNT }, (_, tier) =>
      createTierPetalGeometry(tier, 16, 16)
    );
  }, []);

  const sepalGeometry = useMemo(() => createSepalGeometry(6, 12), []);

  // Urn-shaped botanical rose receptacle / hip
  const receptacleGeometry = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.044, -0.22),
      new THREE.Vector2(0.068, -0.16),
      new THREE.Vector2(0.145, -0.07),
      new THREE.Vector2(0.165, 0.0),
      new THREE.Vector2(0.14, 0.055),
      new THREE.Vector2(0.0, 0.07),
    ];
    return new THREE.LatheGeometry(pts, 20);
  }, []);

  // Soft matte velvet crimson PBR material with subtle romantic inner luminescence
  const petalMaterial = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        map: textures.petalColor,
        bumpMap: textures.petalBump,
        bumpScale: 0.014,
        roughnessMap: textures.petalRoughness,
        roughness: 0.76,
        metalness: 0.0,
        vertexColors: true,
        emissive: new THREE.Color('#6b0a22'),
        emissiveIntensity: 0.06,
        sheen: 1.0,
        sheenRoughness: 0.54,
        sheenColor: new THREE.Color('#ff8aa3'),
        clearcoat: 0.0,
        side: THREE.DoubleSide,
      }),
    [textures]
  );

  const calyxMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: textures.leafColor,
        bumpMap: textures.leafBump,
        bumpScale: 0.018,
        color: new THREE.Color('#7db06a'),
        roughness: 0.52,
        metalness: 0.02,
        side: THREE.DoubleSide,
      }),
    [textures]
  );

  const stamenMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#ffcf6e'),
        emissive: new THREE.Color('#ffb542'),
        emissiveIntensity: 0.85,
        roughness: 0.45,
      }),
    []
  );

  const auraMaterial = useMemo(
    () =>
      new THREE.SpriteMaterial({
        map: auraTexture,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    [auraTexture]
  );

  // Small cluster of golden stamen filaments visible deep inside the bloom heart
  const stamens = useMemo(() => {
    return Array.from({ length: 16 }, (_, idx) => {
      const ang = idx * 2.39996;
      const r = 0.012 + (idx / 16) * 0.032;
      const h = 0.14 + (idx % 3) * 0.025;
      return {
        x: Math.cos(ang) * r,
        z: Math.sin(ang) * r,
        h,
        tiltX: Math.sin(ang) * 0.22,
        tiltZ: -Math.cos(ang) * 0.22,
      };
    });
  }, []);

  useEffect(() => {
    return () => {
      tierGeometries.forEach((g) => g.dispose());
      sepalGeometry.dispose();
      receptacleGeometry.dispose();
      petalMaterial.dispose();
      calyxMaterial.dispose();
      stamenMaterial.dispose();
      auraMaterial.dispose();
      auraTexture.dispose();
    };
  }, [
    tierGeometries,
    sepalGeometry,
    receptacleGeometry,
    petalMaterial,
    calyxMaterial,
    stamenMaterial,
    auraMaterial,
    auraTexture,
  ]);

  useFrame(() => {
    const progress = progressRef.current;
    const { x: windX, z: windZ, time } = windRef.current;

    const rawStem = remap(progress, 0.01, 0.46, 0, 1);
    const stemGrowth =
      rawStem <= 0 ? 0 : 0.25 * easeOutCubic(rawStem) + 0.75 * smoothstep(0, 1, rawStem);

    const headGroup = headGroupRef.current;
    if (!headGroup) return;

    const budAppear = smoothstep(0.32, 0.46, progress);
    headGroup.visible = budAppear > 0.005;
    if (!headGroup.visible) return;

    // Ride seamlessly on the swaying stem apex
    sampleStemPoint(stemGrowth, windX, windZ, _pt);
    sampleStemTangent(stemGrowth, windX, windZ, _tan);

    headGroup.position.copy(_pt);
    _quat.setFromUnitVectors(_up, _tan);
    headGroup.quaternion.copy(_quat);

    // Subtle organic nodding of the heavy full bloom in the gentle breeze
    const headSwayScale = 0.35 + 0.65 * smoothstep(0.55, 1.0, progress);
    headGroup.rotateX(windZ * 0.24 * headSwayScale + Math.sin(time * 1.15) * 0.015);
    headGroup.rotateZ(-windX * 0.24 * headSwayScale + Math.cos(time * 0.95) * 0.012);

    // 1. Receptacle / rose hip swelling
    if (receptacleRef.current) {
      const recScale = easeOutBack(remap(progress, 0.33, 0.5, 0, 1), 0.35);
      // Receptacle subtly widens as full flower opens
      const bloomPlump = 1 + 0.14 * smoothstep(0.54, 0.88, progress);
      receptacleRef.current.scale.set(
        recScale * bloomPlump,
        recScale,
        recScale * bloomPlump
      );
    }

    // 2. Five green sepals: enclose tight teardrop bud -> peel back and curl under bloom
    for (let sIdx = 0; sIdx < SEPAL_COUNT; sIdx++) {
      const pivot = sepalPivotRefs.current[sIdx];
      const mesh = sepalMeshRefs.current[sIdx];
      if (!pivot || !mesh) continue;

      const stagger = sIdx * 0.016;
      const sepalGrow = easeOutCubic(
        remap(progress, 0.36 + stagger, 0.52 + stagger, 0, 1)
      );
      const sepalPeel = easeOrganicBloom(
        remap(progress, 0.49 + stagger, 0.74 + stagger, 0, 1)
      );

      pivot.visible = sepalGrow > 0.01;
      if (!pivot.visible) continue;

      const flutter = Math.sin(time * 2.0 + sIdx * 1.3) * 0.025 * sepalPeel;
      // Rotate outward (+X in local frame where +Z points radially outward)
      const tilt = lerp(0.08, 1.24, sepalPeel) + flutter;
      mesh.rotation.set(tilt, 0, 0);
      mesh.scale.set(sepalGrow, sepalGrow * (0.88 + 0.18 * sepalPeel), sepalGrow);

      if (mesh.morphTargetInfluences && mesh.morphTargetInfluences.length > 0) {
        mesh.morphTargetInfluences[0] = sepalPeel;
      }
    }

    // 3. Stamen heart & romantic blossom luminescence
    const bloomGlow = smoothstep(0.55, 1.0, progress);
    const pulse = 0.5 + 0.5 * Math.sin(time * 1.45);
    petalMaterial.emissiveIntensity = 0.05 + bloomGlow * (0.24 + pulse * 0.06);

    if (stamenGroupRef.current) {
      const stamenGrow = smoothstep(0.62, 0.86, progress);
      stamenGroupRef.current.visible = stamenGrow > 0.02;
      stamenGroupRef.current.scale.setScalar(stamenGrow);
    }

    if (auraSpriteRef.current) {
      auraSpriteRef.current.visible = bloomGlow > 0.02;
      const auraSize = 1.15 + bloomGlow * (1.25 + pulse * 0.14);
      auraSpriteRef.current.scale.set(auraSize, auraSize, 1);
      auraMaterial.opacity = bloomGlow * (0.34 + pulse * 0.1);
    }

    // 4. 44 Layered morphing rose petals unfolding sequentially from outside inward
    for (let i = 0; i < petalSpecs.length; i++) {
      const spec = petalSpecs[i];
      const pivot = petalPivotRefs.current[i];
      const mesh = petalMeshRefs.current[i];
      if (!pivot || !mesh) continue;

      // Bud emergence scaling
      const budGrow = easeOutCubic(remap(progress, spec.budStart, spec.budEnd, 0, 1));
      pivot.visible = budGrow > 0.01;
      if (!pivot.visible) continue;

      // Individual organic petal bloom progression
      const rawOpen = remap(progress, spec.openStart, spec.openEnd, 0, 1);
      const bloomT = easeOrganicBloom(rawOpen) * spec.maxBloomState;

      // Subtle living breath + wind ripple on bloomed petals
      const windWave =
        (Math.sin(time * 1.9 + spec.windPhase) * 0.022 +
          Math.sin(time * 3.4 + spec.windPhase * 1.6) * 0.008) *
        spec.windAmp *
        (0.15 + 0.85 * bloomT);

      // Radial base subtly expands as flower blooms to keep lush silhouette without center gap
      const currentRadius = spec.baseRadius * (0.58 + 0.42 * budGrow + 0.24 * bloomT);
      pivot.position.set(
        Math.sin(spec.azimuth) * currentRadius,
        spec.baseY + 0.03 * (1 - bloomT),
        Math.cos(spec.azimuth) * currentRadius
      );

      // Pitch outward away from rose vertical axis (+Z is outward, so +X rotation tilts outward)
      const tilt = lerp(spec.closedTilt, spec.openTilt, bloomT) + windWave;
      const twist = spec.spiralTwist * (1 - 0.38 * bloomT);
      mesh.rotation.set(tilt, twist, windWave * 0.35);

      // Petal grows subtly larger as it unfurls from bud to lush mature form
      const growthBoost = 0.72 + 0.28 * bloomT;
      mesh.scale.set(
        spec.scaleX * budGrow * growthBoost,
        spec.scaleY * budGrow * (0.8 + 0.2 * bloomT),
        budGrow
      );

      // Blend GPU morph targets cleanly across the 3 sculpted poses:
      // 0.0 -> closed bud, 0.5 -> half-open cupped, 1.0 -> full reflexed bloom
      if (mesh.morphTargetInfluences && mesh.morphTargetInfluences.length >= 2) {
        if (bloomT <= 0.5) {
          const t = bloomT * 2;
          mesh.morphTargetInfluences[0] = t;
          mesh.morphTargetInfluences[1] = 0;
        } else {
          const t = (bloomT - 0.5) * 2;
          mesh.morphTargetInfluences[0] = 1 - t;
          mesh.morphTargetInfluences[1] = t;
        }
      }
    }
  });

  return (
    <group ref={headGroupRef} name="rose-head" visible={false}>
      {/* Swollen green calyx receptacle */}
      <mesh
        ref={receptacleRef}
        geometry={receptacleGeometry}
        material={calyxMaterial}
        castShadow
        receiveShadow
      />

      {/* Five peeling green calyx sepals */}
      {Array.from({ length: SEPAL_COUNT }, (_, sIdx) => {
        const angle = (sIdx / SEPAL_COUNT) * Math.PI * 2 + 0.28;
        const r = 0.138;
        return (
          <group
            key={`sepal-${sIdx}`}
            ref={(el) => {
              sepalPivotRefs.current[sIdx] = el;
            }}
            position={[Math.sin(angle) * r, 0.015, Math.cos(angle) * r]}
            rotation={[0, angle, 0]}
            visible={false}
          >
            <mesh
              ref={(el) => {
                sepalMeshRefs.current[sIdx] = el;
                if (el && !el.morphTargetInfluences) {
                  el.updateMorphTargets();
                }
              }}
              geometry={sepalGeometry}
              material={calyxMaterial}
              castShadow
              receiveShadow
            />
          </group>
        );
      })}

      {/* Soft romantic Christmas glow halo behind the blooming petals */}
      <sprite
        ref={auraSpriteRef}
        material={auraMaterial}
        position={[0, 0.36, 0]}
        visible={false}
      />

      {/* Warm golden stamens nestled deep inside the blossom heart */}
      <group ref={stamenGroupRef} position={[0, 0.05, 0]} visible={false}>
        {stamens.map((st, idx) => (
          <group
            key={`stamen-${idx}`}
            position={[st.x, 0, st.z]}
            rotation={[st.tiltX, 0, st.tiltZ]}
          >
            <mesh position={[0, st.h * 0.5, 0]} material={stamenMaterial}>
              <cylinderGeometry args={[0.003, 0.004, st.h, 5]} />
            </mesh>
            <mesh position={[0, st.h, 0]} material={stamenMaterial}>
              <sphereGeometry args={[0.011, 6, 6]} />
            </mesh>
          </group>
        ))}
      </group>

      {/* 44 Individually animated layered velvet petals */}
      {petalSpecs.map((spec, idx) => (
        <group
          key={`petal-${spec.index}`}
          ref={(el) => {
            petalPivotRefs.current[idx] = el;
          }}
          rotation={[0, spec.azimuth, 0]}
          visible={false}
        >
          <mesh
            ref={(el) => {
              petalMeshRefs.current[idx] = el;
              if (el && !el.morphTargetInfluences) {
                el.updateMorphTargets();
              }
            }}
            geometry={tierGeometries[spec.tier]}
            material={petalMaterial}
            castShadow
            receiveShadow
          />
        </group>
      ))}
    </group>
  );
}
