import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { BotanicalTextureSet } from '../three/textures';
import {
  THORN_SPECS,
  sampleStemPoint,
  sampleStemRadius,
  sampleStemTangent,
} from '../three/stemCurve';
import { createCotyledonGeometry, createThornGeometry } from '../three/leafGeometry';
import { easeOutBack, easeOutCubic, remap, smoothstep } from '../utils/easing';

interface RoseStemProps {
  textures: BotanicalTextureSet;
  progressRef: React.MutableRefObject<number>;
  windRef: React.MutableRefObject<{ x: number; z: number; time: number }>;
}

const HEIGHT_SEGMENTS = 38;
const RADIAL_SEGMENTS = 12;

const _pt = new THREE.Vector3();
const _tan = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _zAxis = new THREE.Vector3(0, 0, 1);
const _sideA = new THREE.Vector3();
const _sideB = new THREE.Vector3();
const _outward = new THREE.Vector3();
const _quat = new THREE.Quaternion();

/**
 * Progressively growing curved 3D rose stem with real-time wind bend,
 * tender seedling cotyledons, and sequentially emerging hooked rose thorns.
 */
export function RoseStem({ textures, progressRef, windRef }: RoseStemProps) {
  const stemMeshRef = useRef<THREE.Mesh>(null);
  const cotyledonGroupRef = useRef<THREE.Group>(null);
  const cotLeftRef = useRef<THREE.Mesh>(null);
  const cotRightRef = useRef<THREE.Mesh>(null);
  const thornRefs = useRef<(THREE.Mesh | null)[]>([]);

  // Pre-allocated tube BufferGeometry updated smoothly as stem elongates or sways
  const stemGeometry = useMemo(() => {
    const vertCount = (HEIGHT_SEGMENTS + 1) * (RADIAL_SEGMENTS + 1);
    const positions = new Float32Array(vertCount * 3);
    const normals = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);

    let uvPtr = 0;
    for (let ih = 0; ih <= HEIGHT_SEGMENTS; ih++) {
      const v = ih / HEIGHT_SEGMENTS;
      for (let ir = 0; ir <= RADIAL_SEGMENTS; ir++) {
        uvs[uvPtr++] = ir / RADIAL_SEGMENTS;
        uvs[uvPtr++] = v;
      }
    }

    const indices: number[] = [];
    for (let ih = 0; ih < HEIGHT_SEGMENTS; ih++) {
      for (let ir = 0; ir < RADIAL_SEGMENTS; ir++) {
        const a = ih * (RADIAL_SEGMENTS + 1) + ir;
        const b = a + 1;
        const c = a + (RADIAL_SEGMENTS + 1);
        const d = c + 1;
        indices.push(a, b, d);
        indices.push(a, d, c);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setIndex(indices);
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    return geo;
  }, []);

  const cotyledonGeometry = useMemo(() => createCotyledonGeometry(), []);
  const thornGeometry = useMemo(() => createThornGeometry(), []);

  const stemMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#2d5426'),
        bumpMap: textures.stemBump,
        bumpScale: 0.014,
        roughness: 0.52,
        metalness: 0.02,
      }),
    [textures]
  );

  const thornMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#5a2d28'),
        roughness: 0.45,
        metalness: 0.04,
      }),
    []
  );

  const cotyledonMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#447835'),
        roughness: 0.46,
        metalness: 0.0,
        side: THREE.DoubleSide,
      }),
    []
  );

  useEffect(() => {
    return () => {
      stemGeometry.dispose();
      cotyledonGeometry.dispose();
      thornGeometry.dispose();
      stemMaterial.dispose();
      thornMaterial.dispose();
      cotyledonMaterial.dispose();
    };
  }, [
    stemGeometry,
    cotyledonGeometry,
    thornGeometry,
    stemMaterial,
    thornMaterial,
    cotyledonMaterial,
  ]);

  useFrame(() => {
    const progress = progressRef.current;
    const { x: windX, z: windZ, time } = windRef.current;

    // Smooth organic stem rise from 0.01 -> 0.46
    const rawStem = remap(progress, 0.01, 0.46, 0, 1);
    const stemGrowth =
      rawStem <= 0 ? 0 : 0.25 * easeOutCubic(rawStem) + 0.75 * smoothstep(0, 1, rawStem);

    const mesh = stemMeshRef.current;
    if (mesh) {
      mesh.visible = stemGrowth > 0.002;
    }

    if (stemGrowth > 0.002) {
      const posAttr = stemGeometry.attributes.position as THREE.BufferAttribute;
      const normAttr = stemGeometry.attributes.normal as THREE.BufferAttribute;
      const posArr = posAttr.array as Float32Array;
      const normArr = normAttr.array as Float32Array;

      let ptr = 0;
      for (let ih = 0; ih <= HEIGHT_SEGMENTS; ih++) {
        const v = ih / HEIGHT_SEGMENTS;
        const s = v * stemGrowth;

        sampleStemPoint(s, windX, windZ, _pt);
        sampleStemTangent(s, windX, windZ, _tan);

        // Build stable orthonormal cross-section frame around tangent
        _sideA.crossVectors(_tan, _zAxis);
        if (_sideA.lengthSq() < 0.0001) {
          _sideA.set(1, 0, 0);
        } else {
          _sideA.normalize();
        }
        _sideB.crossVectors(_tan, _sideA).normalize();

        // Smoothly round the shoot apex during early sprout phase before receptacle forms
        const budCover = smoothstep(0.35, 0.48, progress);
        let tipTaper = 1;
        if (v > 0.88) {
          const tipU = (v - 0.88) / 0.12;
          const dome = Math.sqrt(Math.max(0.002, 1 - tipU * tipU));
          tipTaper = budCover + (1 - budCover) * dome;
        }
        const radius = sampleStemRadius(s, stemGrowth) * tipTaper;

        for (let ir = 0; ir <= RADIAL_SEGMENTS; ir++) {
          const theta = (ir / RADIAL_SEGMENTS) * Math.PI * 2;
          const cosT = Math.cos(theta);
          const sinT = Math.sin(theta);

          const nx = _sideA.x * cosT + _sideB.x * sinT;
          const ny = _sideA.y * cosT + _sideB.y * sinT;
          const nz = _sideA.z * cosT + _sideB.z * sinT;

          posArr[ptr] = _pt.x + nx * radius;
          posArr[ptr + 1] = _pt.y + ny * radius;
          posArr[ptr + 2] = _pt.z + nz * radius;

          normArr[ptr] = nx;
          normArr[ptr + 1] = ny;
          normArr[ptr + 2] = nz;
          ptr += 3;
        }
      }

      posAttr.needsUpdate = true;
      normAttr.needsUpdate = true;
      stemGeometry.computeBoundingSphere();
    }

    // Seedling cotyledons near the base (s = 0.095)
    if (cotyledonGroupRef.current) {
      const cotT = easeOutCubic(remap(progress, 0.04, 0.18, 0, 1));
      const visible = cotT > 0.01 && stemGrowth > 0.085;
      cotyledonGroupRef.current.visible = visible;
      if (visible) {
        sampleStemPoint(0.095, windX, windZ, _pt);
        cotyledonGroupRef.current.position.copy(_pt);
        const flutter = Math.sin(time * 2.1) * 0.03;
        const openPitch = -1.15 + cotT * 1.42;
        if (cotLeftRef.current) {
          cotLeftRef.current.scale.setScalar(cotT * 0.95);
          cotLeftRef.current.rotation.set(openPitch + flutter, 0.6, 0);
        }
        if (cotRightRef.current) {
          cotRightRef.current.scale.setScalar(cotT * 0.95);
          cotRightRef.current.rotation.set(openPitch - flutter, Math.PI + 0.6, 0);
        }
      }
    }

    // Sequentially emerging rose thorns along the stem
    for (let i = 0; i < THORN_SPECS.length; i++) {
      const thornMesh = thornRefs.current[i];
      if (!thornMesh) continue;
      const spec = THORN_SPECS[i];

      const tipPassed = stemGrowth > spec.s + 0.025;
      const growT = easeOutBack(
        remap(progress, spec.appearAt, spec.appearAt + 0.08, 0, 1),
        0.55
      );
      const visible = tipPassed && growT > 0.01;
      thornMesh.visible = visible;
      if (!visible) continue;

      sampleStemPoint(spec.s, windX, windZ, _pt);
      sampleStemTangent(spec.s, windX, windZ, _tan);
      const r = sampleStemRadius(spec.s, stemGrowth) * 0.85;

      // Orient thorn outward perpendicular to stem tangent
      _quat.setFromUnitVectors(_up, _tan);
      _outward.set(Math.sin(spec.angle), 0, Math.cos(spec.angle)).applyQuaternion(_quat);

      thornMesh.position.copy(_pt).addScaledVector(_outward, r);
      thornMesh.quaternion.copy(_quat);
      thornMesh.rotateY(spec.angle);
      thornMesh.scale.setScalar(spec.size * growT);
    }
  });

  return (
    <group name="rose-stem-assembly">
      <mesh
        ref={stemMeshRef}
        geometry={stemGeometry}
        material={stemMaterial}
        castShadow
        receiveShadow
      />

      {/* Early seedling cotyledons */}
      <group ref={cotyledonGroupRef} visible={false}>
        <mesh
          ref={cotLeftRef}
          geometry={cotyledonGeometry}
          material={cotyledonMaterial}
          castShadow
          receiveShadow
        />
        <mesh
          ref={cotRightRef}
          geometry={cotyledonGeometry}
          material={cotyledonMaterial}
          castShadow
          receiveShadow
        />
      </group>

      {/* Hooked botanical rose thorns */}
      {THORN_SPECS.map((spec, idx) => (
        <mesh
          key={`thorn-${spec.s}`}
          ref={(el) => {
            thornRefs.current[idx] = el;
          }}
          geometry={thornGeometry}
          material={thornMaterial}
          castShadow
          visible={false}
        />
      ))}
    </group>
  );
}
