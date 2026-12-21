import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { createBotanicalTextures } from '../three/textures';
import { SoilMound } from './SoilMound';
import { RoseStem } from './RoseStem';
import { RoseLeaves } from './RoseLeaves';
import { RoseHead } from './RoseHead';

interface RosePlantProps {
  progressRef: React.MutableRefObject<number>;
  reducedMotion: boolean;
}

/**
 * Top-level 3D botanical rose orchestrator. Reads `progressRef` driven by the
 * master GSAP timeline and applies continuous gentle breeze physics across the
 * stem, foliage, and glowing petals even after full bloom.
 */
export function RosePlant({ progressRef, reducedMotion }: RosePlantProps) {
  const textures = useMemo(() => createBotanicalTextures(), []);
  const windRef = useRef({ x: 0, z: 0, time: 0 });

  useEffect(() => {
    return () => {
      textures.dispose();
    };
  }, [textures]);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const windSpeed = reducedMotion ? 0.3 : 1.0;
    const t = windRef.current.time + delta * windSpeed;
    windRef.current.time = t;

    const breezeStrength =
      (0.045 + 0.03 * Math.sin(t * 0.37)) * (reducedMotion ? 0.35 : 1.0);
    windRef.current.x =
      (Math.sin(t * 0.95) * 0.65 + Math.sin(t * 1.85 + 1.1) * 0.35) * breezeStrength;
    windRef.current.z =
      (Math.cos(t * 0.78 + 0.4) * 0.6 + Math.sin(t * 1.55 + 2.2) * 0.4) *
      breezeStrength *
      0.8;
  });

  return (
    <group name="living-rose-plant">
      <SoilMound textures={textures} />
      <RoseStem textures={textures} progressRef={progressRef} windRef={windRef} />
      <RoseLeaves textures={textures} progressRef={progressRef} windRef={windRef} />
      <RoseHead textures={textures} progressRef={progressRef} windRef={windRef} />
    </group>
  );
}
