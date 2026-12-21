import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import type { MasterSequenceValues } from '../types/rose';
import { lerp, remap, smootherstep } from '../utils/easing';

interface CameraRigProps {
  seqRef: React.MutableRefObject<MasterSequenceValues>;
  parallaxRef: React.MutableRefObject<{ x: number; y: number }>;
  isWelcome: boolean;
  cinematicCamera: boolean;
  reducedMotion: boolean;
  onUserInteract: () => void;
}

const _desiredPos = new THREE.Vector3();
const _desiredTarget = new THREE.Vector3();
const _rightVec = new THREE.Vector3();
const _viewDir = new THREE.Vector3();
const _worldUp = new THREE.Vector3(0, 1, 0);

/**
 * Smooth cinematic camera controller that:
 * 1. Tracks the rose dead-center as it sprouts, grows stem/leaves, and buds.
 * 2. As the petals bloom and unveil the background photos & romantic letter,
 *    glides smoothly into a heroic foreground composition where the glowing 3D
 *    rose overlaps both the photos (left-behind) and letter edge (right-behind)
 *    without blocking the readable text.
 * 3. Applies subtle foreground parallax for genuine 3D layer separation, and
 *    yields seamlessly to OrbitControls whenever the user drags or zooms.
 */
export function CameraRig({
  seqRef,
  parallaxRef,
  isWelcome,
  cinematicCamera,
  reducedMotion,
  onUserInteract,
}: CameraRigProps) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera, size } = useThree();
  const isInteractingRef = useRef(false);

  const isPortrait = size.width < 900 || size.width < size.height;
  const portraitScale =
    size.width < size.height
      ? Math.min(1.52, (size.height / Math.max(1, size.width)) * 0.78)
      : 1.0;

  useEffect(() => {
    camera.position.set(1.65 * portraitScale, 1.15, 2.45 * portraitScale);
    if (controlsRef.current) {
      controlsRef.current.target.set(0, 0.55, 0);
      controlsRef.current.update();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useFrame(({ clock }, rawDelta) => {
    const controls = controlsRef.current;
    if (!controls) return;

    const delta = Math.min(rawDelta, 0.05);
    const t = clock.getElapsedTime() * (reducedMotion ? 0.25 : 1.0);
    const { roseProgress: p, stageShift } = seqRef.current;
    const px = reducedMotion ? 0 : parallaxRef.current.x;
    const py = reducedMotion ? 0 : parallaxRef.current.y;

    const autoFollow = isWelcome || (cinematicCamera && !isInteractingRef.current);

    if (autoFollow) {
      if (isWelcome) {
        const ang = 0.45 + Math.sin(t * 0.14) * 0.24;
        const r = 2.75 * portraitScale;
        _desiredPos.set(
          Math.sin(ang) * r + px * 0.16,
          1.22 + Math.sin(t * 0.3) * 0.05 - py * 0.1,
          Math.cos(ang) * r
        );
        _desiredTarget.set(0, 0.62, 0);
      } else {
        const riseT = smootherstep(0.04, 0.46, p);
        const budT = smootherstep(0.4, 0.66, p);
        const bloomT = smootherstep(0.62, 1.0, p);

        // Gentle sweeping azimuth during growth -> serene breathing drift at full bloom
        const orbitAngle =
          0.52 +
          riseT * 0.72 +
          budT * 0.58 +
          bloomT * 0.45 +
          stageShift * Math.sin(t * 0.2) * 0.22;

        // Pull back slightly as stageShift reveals the full 3-layer composition
        const radiusBase =
          lerp(2.45, 4.35, riseT) -
          budT * 0.42 +
          stageShift * (isPortrait ? 0.65 : 1.08);
        const radius = radiusBase * portraitScale;

        // Desktop: frames the lush rose right between the left photo and right letter so
        // 100% of every face in `jill/` AND 100% of every letter word stay completely visible!
        // Mobile: elevates & shifts rose to the lower-left edge between photo and letter.
        const camY =
          lerp(0.9, 2.85, riseT) +
          budT * 1.18 +
          bloomT * 1.28 +
          stageShift * (isPortrait ? 2.85 : 0.42) +
          Math.sin(t * 0.45) * 0.05;

        const targetY =
          lerp(0.4, 2.25, riseT) +
          budT * 1.18 +
          bloomT * 0.06 -
          stageShift * (isPortrait ? 0.48 : -0.18);

        _desiredPos.set(
          Math.sin(orbitAngle) * radius,
          camY,
          Math.cos(orbitAngle) * radius
        );
        _desiredTarget.set(0, targetY, 0);

        // Position the glowing foreground rose gently between the left photo and right letter:
        // outer petals overlap the edges of both for true 3D depth without covering faces or text!
        _viewDir.subVectors(_desiredTarget, _desiredPos).normalize();
        _rightVec.crossVectors(_viewDir, _worldUp).normalize();

        const screenShiftRight = isPortrait
          ? stageShift * 1.32
          : stageShift * 0.24;
        _desiredPos.addScaledVector(_rightVec, screenShiftRight);
        _desiredTarget.addScaledVector(_rightVec, screenShiftRight);

        // Subtle foreground 3D parallax offset responding to mouse/touch position
        _desiredPos.addScaledVector(_rightVec, px * 0.28);
        _desiredPos.y -= py * 0.18;
      }

      const speed = p < 0.05 && !isWelcome ? 3.2 : 2.3;
      const damping = 1 - Math.exp(-delta * speed);
      camera.position.lerp(_desiredPos, damping);
      controls.target.lerp(_desiredTarget, damping);
    }

    const minTargetY = remap(p, 0, 0.4, 0.25, 0.6);
    controls.target.y = Math.max(minTargetY, Math.min(4.6, controls.target.y));
    controls.update();
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={!isWelcome}
      enableDamping
      dampingFactor={0.055}
      enablePan={false}
      minDistance={1.65}
      maxDistance={9.2}
      minPolarAngle={0.18}
      maxPolarAngle={Math.PI * 0.495}
      rotateSpeed={0.72}
      zoomSpeed={0.85}
      onStart={() => {
        isInteractingRef.current = true;
        onUserInteract();
      }}
      onEnd={() => {
        isInteractingRef.current = false;
      }}
    />
  );
}
