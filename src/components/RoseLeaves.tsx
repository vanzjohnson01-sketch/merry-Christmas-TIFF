import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { BotanicalTextureSet } from '../three/textures';
import {
  COMPOUND_LEAF_SPECS,
  sampleStemPoint,
  sampleStemRadius,
  sampleStemTangent,
  type CompoundLeafSpec,
} from '../three/stemCurve';
import { createLeafletGeometry } from '../three/leafGeometry';
import { easeOutCubic, remap, smoothstep } from '../utils/easing';

interface RoseLeavesProps {
  textures: BotanicalTextureSet;
  progressRef: React.MutableRefObject<number>;
  windRef: React.MutableRefObject<{ x: number; z: number; time: number }>;
}

interface LeafletPlacement {
  zOffset: number;
  yaw: number;
  pitch: number;
  roll: number;
  scaleX: number;
  scaleZ: number;
  delay: number;
}

const LEAFLETS_5: LeafletPlacement[] = [
  // Basal opposite pair
  { zOffset: 0.34, yaw: 1.18, pitch: 0.08, roll: -0.14, scaleX: 0.56, scaleZ: 0.44, delay: 0.0 },
  { zOffset: 0.34, yaw: -1.18, pitch: 0.08, roll: 0.14, scaleX: 0.56, scaleZ: 0.44, delay: 0.03 },
  // Upper opposite pair
  { zOffset: 0.68, yaw: 1.02, pitch: 0.05, roll: -0.1, scaleX: 0.72, scaleZ: 0.56, delay: 0.12 },
  { zOffset: 0.68, yaw: -1.02, pitch: 0.05, roll: 0.1, scaleX: 0.72, scaleZ: 0.56, delay: 0.15 },
  // Terminal dominant leaflet
  { zOffset: 0.94, yaw: 0.0, pitch: 0.12, roll: 0.0, scaleX: 0.84, scaleZ: 0.74, delay: 0.24 },
];

const LEAFLETS_3: LeafletPlacement[] = [
  { zOffset: 0.42, yaw: 1.08, pitch: 0.06, roll: -0.12, scaleX: 0.66, scaleZ: 0.52, delay: 0.04 },
  { zOffset: 0.42, yaw: -1.08, pitch: 0.06, roll: 0.12, scaleX: 0.66, scaleZ: 0.52, delay: 0.08 },
  { zOffset: 0.76, yaw: 0.0, pitch: 0.1, roll: 0.0, scaleX: 0.8, scaleZ: 0.68, delay: 0.2 },
];

const _pt = new THREE.Vector3();
const _tan = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _outward = new THREE.Vector3();
const _quat = new THREE.Quaternion();

interface SingleCompoundLeafProps {
  spec: CompoundLeafSpec;
  leafletGeometry: THREE.BufferGeometry;
  petioleGeometry: THREE.BufferGeometry;
  leafMaterial: THREE.MeshPhysicalMaterial;
  petioleMaterial: THREE.MeshStandardMaterial;
  progressRef: React.MutableRefObject<number>;
  windRef: React.MutableRefObject<{ x: number; z: number; time: number }>;
}

function CompoundRoseLeaf({
  spec,
  leafletGeometry,
  petioleGeometry,
  leafMaterial,
  petioleMaterial,
  progressRef,
  windRef,
}: SingleCompoundLeafProps) {
  const rootRef = useRef<THREE.Group>(null);
  const armRef = useRef<THREE.Group>(null);
  const petioleRef = useRef<THREE.Mesh>(null);
  const leafletRefs = useRef<(THREE.Mesh | null)[]>([]);

  const placements = spec.leafletCount === 5 ? LEAFLETS_5 : LEAFLETS_3;

  useFrame(() => {
    const progress = progressRef.current;
    const { x: windX, z: windZ, time } = windRef.current;

    const rawStem = remap(progress, 0.01, 0.46, 0, 1);
    const stemGrowth =
      rawStem <= 0 ? 0 : 0.25 * easeOutCubic(rawStem) + 0.75 * smoothstep(0, 1, rawStem);

    const leafT = remap(progress, spec.startProgress, spec.endProgress, 0, 1);
    const visible = leafT > 0.005 && stemGrowth > spec.s + 0.015;

    if (rootRef.current) {
      rootRef.current.visible = visible;
    }
    if (!visible || !rootRef.current || !armRef.current) return;

    // Anchor node cleanly to the wind-displaced stem curve
    sampleStemPoint(spec.s, windX, windZ, _pt);
    sampleStemTangent(spec.s, windX, windZ, _tan);
    const r = sampleStemRadius(spec.s, stemGrowth) * 0.72;

    _quat.setFromUnitVectors(_up, _tan);
    _outward.set(Math.sin(spec.angle), 0, Math.cos(spec.angle)).applyQuaternion(_quat);

    rootRef.current.position.copy(_pt).addScaledVector(_outward, r);
    rootRef.current.quaternion.copy(_quat);
    rootRef.current.rotateY(spec.angle);

    // Petiole smoothly extends outward and lowers from upright bud angle to natural graceful droop
    const armGrow = easeOutCubic(remap(leafT, 0, 0.78, 0, 1));
    const windPitch =
      Math.sin(time * 1.7 + spec.phaseOffset) * 0.045 +
      Math.sin(time * 3.1 + spec.phaseOffset * 1.7) * 0.018;
    const windYaw = Math.cos(time * 1.3 + spec.phaseOffset) * 0.035;

    // Starts folded upright (-1.05 rad) along stem, unfurls gracefully to positive droop
    const pitch = -1.02 + armGrow * (1.02 + spec.droop) + windPitch * armGrow;
    armRef.current.rotation.set(pitch, windYaw * armGrow, 0);

    if (petioleRef.current) {
      const pLen = spec.scale * (0.15 + 0.85 * armGrow);
      petioleRef.current.scale.set(spec.scale, spec.scale, pLen);
    }

    // Animate each serrated leaflet unfolding sequentially along the rachis
    for (let i = 0; i < placements.length; i++) {
      const mesh = leafletRefs.current[i];
      if (!mesh) continue;
      const p = placements[i];

      const localT = remap(leafT, p.delay, Math.min(1, p.delay + 0.72), 0, 1);
      const growScale = easeOutCubic(localT);
      const unfoldMorph = smoothstep(0.1, 0.95, localT);

      mesh.visible = growScale > 0.01;
      if (!mesh.visible) continue;

      const zPos = p.zOffset * spec.scale * (0.18 + 0.82 * armGrow);
      mesh.position.set(0, -0.04 * zPos * zPos, zPos);

      // Leaflets swing outward from folded parallel orientation to pinnate spread
      const swingYaw = p.yaw * (0.28 + 0.72 * unfoldMorph);
      const flutter =
        Math.sin(time * 2.4 + spec.phaseOffset + i * 0.9) * 0.04 * unfoldMorph;
      const leafletPitch = -0.55 * (1 - unfoldMorph) + p.pitch + flutter;

      mesh.rotation.set(leafletPitch, swingYaw, p.roll * unfoldMorph);
      mesh.scale.set(
        p.scaleX * spec.scale * growScale,
        spec.scale * growScale,
        p.scaleZ * spec.scale * growScale
      );

      if (mesh.morphTargetInfluences && mesh.morphTargetInfluences.length > 0) {
        mesh.morphTargetInfluences[0] = unfoldMorph;
      }
    }
  });

  return (
    <group ref={rootRef} visible={false}>
      <group ref={armRef}>
        {/* Curved rachis / petiole */}
        <mesh
          ref={petioleRef}
          geometry={petioleGeometry}
          material={petioleMaterial}
          castShadow
        />

        {/* Serrated leaflets */}
        {placements.map((_, i) => (
          <mesh
            key={`leaflet-${spec.s}-${i}`}
            ref={(el) => {
              leafletRefs.current[i] = el;
              if (el && !el.morphTargetInfluences) {
                el.updateMorphTargets();
              }
            }}
            geometry={leafletGeometry}
            material={leafMaterial}
            castShadow
            receiveShadow
            visible={false}
          />
        ))}
      </group>
    </group>
  );
}

/**
 * Manages all pinnate compound rose leaves along the stem.
 */
export function RoseLeaves({ textures, progressRef, windRef }: RoseLeavesProps) {
  const leafletGeometry = useMemo(() => createLeafletGeometry(10, 14), []);

  // Gently arched tapered petiole extending along +Z (0 -> 0.95)
  const petioleGeometry = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0.015, 0.32),
      new THREE.Vector3(0, -0.01, 0.66),
      new THREE.Vector3(0, -0.048, 0.94),
    ]);
    return new THREE.TubeGeometry(curve, 12, 0.014, 6, false);
  }, []);

  const leafMaterial = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        map: textures.leafColor,
        bumpMap: textures.leafBump,
        bumpScale: 0.02,
        roughnessMap: textures.leafRoughness,
        roughness: 0.58,
        metalness: 0.0,
        clearcoat: 0.12,
        clearcoatRoughness: 0.48,
        sheen: 0.25,
        sheenColor: new THREE.Color('#6a9a58'),
        side: THREE.DoubleSide,
      }),
    [textures]
  );

  const petioleMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#345e2b'),
        roughness: 0.55,
        metalness: 0.0,
      }),
    []
  );

  useEffect(() => {
    return () => {
      leafletGeometry.dispose();
      petioleGeometry.dispose();
      leafMaterial.dispose();
      petioleMaterial.dispose();
    };
  }, [leafletGeometry, petioleGeometry, leafMaterial, petioleMaterial]);

  return (
    <group name="rose-compound-leaves">
      {COMPOUND_LEAF_SPECS.map((spec) => (
        <CompoundRoseLeaf
          key={`leaf-node-${spec.s}`}
          spec={spec}
          leafletGeometry={leafletGeometry}
          petioleGeometry={petioleGeometry}
          leafMaterial={leafMaterial}
          petioleMaterial={petioleMaterial}
          progressRef={progressRef}
          windRef={windRef}
        />
      ))}
    </group>
  );
}
