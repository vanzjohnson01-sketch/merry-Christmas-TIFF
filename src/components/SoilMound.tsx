import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { BotanicalTextureSet } from '../three/textures';

interface SoilMoundProps {
  textures: BotanicalTextureSet;
}

/**
 * Generates a soft radial alpha mask so the organic mossy soil mound blends
 * seamlessly into the twilight studio backdrop with zero harsh floor seam.
 */
function createRadialFadeAlpha(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 28, 128, 128, 126);
  grad.addColorStop(0.0, '#ffffff');
  grad.addColorStop(0.55, '#dcdcdc');
  grad.addColorStop(0.82, '#444444');
  grad.addColorStop(1.0, '#000000');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Grounded dark mossy earth mound fading smoothly into a shadow-only infinite
 * studio ground plane so the rose sits organically in atmospheric space.
 */
export function SoilMound({ textures }: SoilMoundProps) {
  const alphaMap = useMemo(() => createRadialFadeAlpha(), []);

  const moundGeometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(3.1, 3.1, 48, 48);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const r = Math.sqrt(x * x + z * z);

      // Smooth Gaussian-like earth dome tapering softly to ground level
      const radialFalloff = Math.exp(-r * r * 1.55);
      const organicNoise =
        (Math.sin(x * 5.2 + z * 3.8) * 0.5 +
          Math.cos(x * 9.7 - z * 8.1) * 0.3 +
          Math.sin((x - z) * 14.3) * 0.2) *
        0.022 *
        radialFalloff;

      // Tiny recessed crown right where the sprout emerges
      const sproutDimple = -0.024 * Math.exp(-r * r * 42);
      const y = radialFalloff * 0.16 + organicNoise + sproutDimple;
      pos.setY(i, Math.max(0, y));
    }

    geo.computeVertexNormals();
    return geo;
  }, []);

  const soilMaterial = useMemo(() => {
    return new THREE.MeshStandardMaterial({
      map: textures.soilColor,
      bumpMap: textures.soilBump,
      bumpScale: 0.045,
      alphaMap,
      transparent: true,
      roughness: 0.94,
      metalness: 0.02,
      color: new THREE.Color('#9e9287'),
    });
  }, [textures, alphaMap]);

  useEffect(() => {
    return () => {
      alphaMap.dispose();
      moundGeometry.dispose();
      soilMaterial.dispose();
    };
  }, [alphaMap, moundGeometry, soilMaterial]);

  return (
    <group name="soil-base">
      {/* Organic mossy earth mound with soft radial feathering */}
      <mesh
        geometry={moundGeometry}
        material={soilMaterial}
        receiveShadow
        position={[0, 0.0, 0]}
      />

      {/* Seamless shadow-only receiver extending softly under the plant */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.002, 0]}
        receiveShadow
      >
        <circleGeometry args={[6.5, 48]} />
        <shadowMaterial transparent opacity={0.48} color="#040206" />
      </mesh>
    </group>
  );
}
