import { Component, Suspense, type ReactNode, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import type { DeviceQuality, MasterSequenceValues } from '../types/rose';
import { Atmosphere } from './Atmosphere';
import { RosePlant } from './RosePlant';
import { CameraRig } from './CameraRig';
import { WebGLFallback } from './WebGLFallback';

interface SceneCanvasProps {
  quality: DeviceQuality;
  maxDpr: number;
  seqRef: React.MutableRefObject<MasterSequenceValues>;
  roseProgressRef: React.MutableRefObject<number>;
  parallaxRef: React.MutableRefObject<{ x: number; y: number }>;
  isWelcome: boolean;
  cinematicCamera: boolean;
  reducedMotion: boolean;
  onUserInteract: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class CanvasErrorBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

/**
 * Transparent foreground WebGL canvas (`alpha: true`, z-index: 3) rendering
 * the glowing 3D rose and floating Christmas sparkles directly IN FRONT OF
 * the background photos and romantic letter for genuine 3D layered overlap.
 */
export function SceneCanvas({
  quality,
  maxDpr,
  seqRef,
  roseProgressRef,
  parallaxRef,
  isWelcome,
  cinematicCamera,
  reducedMotion,
  onUserInteract,
}: SceneCanvasProps) {
  const [contextLost, setContextLost] = useState(false);

  if (contextLost) {
    return (
      <WebGLFallback reason="Your graphics context was interrupted. Enjoy this lightweight botanical preview." />
    );
  }

  return (
    <CanvasErrorBoundary
      fallback={
        <WebGLFallback reason="Unable to initialize interactive 3D rendering on this device." />
      }
    >
      <div
        className={`canvas-wrapper ${isWelcome ? 'canvas-wrapper--welcome' : ''}`}
        aria-label="Interactive 3D Glowing Christmas Rose"
      >
        <Canvas
          shadows={quality === 'low' ? 'basic' : 'soft'}
          dpr={[1, maxDpr]}
          camera={{ fov: 38, near: 0.1, far: 60, position: [1.65, 1.15, 2.45] }}
          gl={{
            alpha: true,
            premultipliedAlpha: true,
            antialias: quality !== 'low',
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.18,
          }}
          onCreated={({ gl }) => {
            gl.setClearColor(0x000000, 0);
            const canvas = gl.domElement;
            const handleLost = (e: Event) => {
              e.preventDefault();
              setContextLost(true);
            };
            canvas.addEventListener('webglcontextlost', handleLost, false);
          }}
        >
          <Suspense fallback={null}>
            <Atmosphere
              quality={quality}
              progressRef={roseProgressRef}
              reducedMotion={reducedMotion}
            />
            <RosePlant
              progressRef={roseProgressRef}
              reducedMotion={reducedMotion}
            />
            <CameraRig
              seqRef={seqRef}
              parallaxRef={parallaxRef}
              isWelcome={isWelcome}
              cinematicCamera={cinematicCamera}
              reducedMotion={reducedMotion}
              onUserInteract={onUserInteract}
            />
          </Suspense>
        </Canvas>
      </div>
    </CanvasErrorBoundary>
  );
}
