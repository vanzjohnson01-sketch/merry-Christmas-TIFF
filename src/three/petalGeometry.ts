import * as THREE from 'three';
import { createSeededRandom } from '../utils/easing';

export interface PetalSpec {
  index: number;
  tier: number; // 0 = innermost heart, 4 = outermost guard
  rFrac: number; // 0 (center) .. 1 (outermost)
  azimuth: number; // golden-angle spiral placement
  baseRadius: number;
  baseY: number;
  scaleX: number;
  scaleY: number;
  closedTilt: number;
  openTilt: number;
  spiralTwist: number;
  budStart: number;
  budEnd: number;
  openStart: number;
  openEnd: number;
  maxBloomState: number; // innermost petals stay gently cupped (< 1)
  windPhase: number;
  windAmp: number;
}

export const PETAL_COUNT = 48;
export const PETAL_TIER_COUNT = 5;
const GOLDEN_ANGLE = 2.399963229728653; // ~137.507764 deg

/**
 * Generates deterministic botanical descriptors for all 48 rose petals
 * arranged in natural Fibonacci phyllotaxis from inner heart to outer guard petals.
 */
export function buildPetalSpecs(): PetalSpec[] {
  const rand = createSeededRandom(20261221);
  const specs: PetalSpec[] = [];

  for (let i = 0; i < PETAL_COUNT; i++) {
    const rFrac = i / (PETAL_COUNT - 1);
    const tier = Math.min(
      PETAL_TIER_COUNT - 1,
      Math.floor(rFrac * PETAL_TIER_COUNT)
    );

    const azimuth = i * GOLDEN_ANGLE + (rand() - 0.5) * 0.05;
    const baseRadius = 0.018 + Math.pow(rFrac, 1.24) * 0.165;
    const baseY = 0.07 - rFrac * 0.085;

    // Inner petals are delicate and upright; outer petals are lush, broad, and gracefully arched
    const sizeJitter = 0.96 + rand() * 0.08;
    const scaleX = (0.28 + Math.pow(rFrac, 0.72) * 0.54) * sizeJitter;
    const scaleY = (0.36 + Math.pow(rFrac, 0.65) * 0.46) * sizeJitter;

    // Closed bud posture: tight sleek conical rosebud
    const closedTilt = 0.01 + rFrac * 0.12 + (rand() - 0.5) * 0.015;

    // Bloomed posture: monotonic outward flare keeps lush layered depth without clipping
    const openTilt =
      0.08 + Math.pow(rFrac, 1.08) * 1.12 + (rand() - 0.5) * 0.03;

    // Subtle helical imbrication twist so overlapping edges nestle naturally
    const spiralTwist = (0.15 - rFrac * 0.055) * (i % 2 === 0 ? 1 : 0.8);

    // Bud swelling timing
    const budStart = 0.37 + (1 - rFrac) * 0.06;
    const budEnd = budStart + 0.16;

    // Staggered blooming sequence: outer guard petals peel open first, inner heart last
    const openStart = 0.53 + Math.pow(1 - rFrac, 1.15) * 0.26;
    const openDuration = 0.2 + rFrac * 0.05;
    const openEnd = Math.min(1.0, openStart + openDuration);

    // Innermost heart petals remain softly cupped in a classic high-centered rose swirl
    const maxBloomState = 0.35 + Math.pow(rFrac, 0.65) * 0.65;

    specs.push({
      index: i,
      tier,
      rFrac,
      azimuth,
      baseRadius,
      baseY,
      scaleX,
      scaleY,
      closedTilt,
      openTilt,
      spiralTwist,
      budStart,
      budEnd,
      openStart,
      openEnd,
      maxBloomState,
      windPhase: rand() * Math.PI * 2,
      windAmp: 0.35 + rFrac * 0.85,
    });
  }

  return specs;
}

interface PetalPoseParams {
  cupCurvature: number; // inverse cylinder radius for smooth lateral cupping
  bellyOut: number; // outward (+Z) swell along mid-blade
  tipCurl: number; // positive rolls upper lip outward (+Z, reflexed); negative curls inward (-Z, bud)
  tipDrop: number; // gentle downward (-Y) roll of reflexed upper lip
  edgeRuffle: number; // subtle organic margin wave
  widthScale: number; // narrower in closed bud, plush in full bloom
  heightScale: number;
  shoulderRound: number; // softens upper left/right shoulders into a broad silky arch
}

/**
 * Generates vertex positions for a silky, broad-rounded botanical rose petal.
 * Rather than pinching width to a pointy tip at v=1, the upper margin stays
 * broad and arches smoothly downward along the shoulders (u = ±1), matching
 * the true obovate contour of real rose petals with zero angular corners.
 */
function buildPetalPositions(
  segU: number,
  segV: number,
  pose: PetalPoseParams,
  tierFrac: number,
  seed: number
): Float32Array {
  const vertCount = (segU + 1) * (segV + 1);
  const positions = new Float32Array(vertCount * 3);

  let ptr = 0;
  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV; // 0 = base claw, 1 = broad rounded upper rim

    // Smooth obovate width envelope: narrow claw (0.18) -> lush upper blade (1.0 at v~0.72) -> soft rounded top (0.78)
    const widthEnv =
      0.18 + 0.82 * Math.sin(Math.pow(v, 0.62) * Math.PI * 0.78);
    const halfWidth = 0.52 * pose.widthScale * widthEnv;

    // Gentle outward belly along mid-blade
    const belly = Math.sin(v * Math.PI) * pose.bellyOut;

    // Smooth C2 roll along the upper lip (starts softly around v=0.45 so there is zero crease!)
    const lipT = Math.max(0, (v - 0.45) / 0.55);
    const lipSmooth = lipT * lipT * (3 - 2 * lipT); // C1/C2 smoothstep curve
    const lipRoll = lipSmooth * lipT;

    // Lateral cupping curvature eases gently toward the softly rolled top edge
    const cupK =
      pose.cupCurvature * (0.42 + 0.58 * Math.sin(v * Math.PI * 0.85));

    for (let iu = 0; iu <= segU; iu++) {
      const u = (iu / segU) * 2 - 1; // -1 .. +1
      const u2 = u * u;
      const absU = Math.abs(u);

      // Soft rounded petal top arch: shoulders curve gently lower than center,
      // with a delicate rose-petal heart dimple on broad outer petals
      const shoulderArch = pose.shoulderRound * u2 * Math.pow(v, 1.35);
      const heartDimple =
        0.022 * tierFrac * Math.exp(-u2 * 9.0) * lipSmooth;
      const baseY = (v - shoulderArch - heartDimple) * pose.heightScale;

      // Arc-length-preserving lateral wrap around a smooth cupping cylinder:
      // Concave interior faces -Z (rose center), convex back faces +Z (outward).
      const arcLen = u * halfWidth;
      let x: number;
      let cupZ: number;
      if (cupK > 0.001) {
        const radius = 1 / cupK;
        const theta = Math.max(-1.28, Math.min(1.28, arcLen * cupK));
        x = Math.sin(theta) * radius;
        cupZ = (Math.cos(theta) - 1) * radius;
      } else {
        x = arcLen;
        cupZ = 0;
      }

      // Smooth velvety outward curl along the upper rim (uniformly smooth across u, no sharp corner kink)
      const rimDistribution = 0.78 + 0.22 * Math.cos(u * Math.PI * 0.5);
      const reflexZ = pose.tipCurl * lipRoll * rimDistribution;
      const reflexY = -pose.tipDrop * lipRoll * lipT * rimDistribution;

      // Delicate organic petal margin wave
      const ruffle =
        pose.edgeRuffle *
        lipSmooth *
        (0.35 + 0.65 * absU) *
        Math.sin(u * Math.PI * 1.65 + seed);

      const y = baseY + reflexY;
      const z = belly + cupZ + reflexZ + ruffle;

      positions[ptr++] = x;
      positions[ptr++] = y;
      positions[ptr++] = z;
    }
  }

  return positions;
}

/**
 * Builds a silky sculpted 3D rose petal BufferGeometry for the given tier (0..4),
 * equipped with GPU morph targets (`halfOpen`, `fullOpen`) and morph normals
 * plus botanical crimson-velvet vertex colors for rich inner-core depth.
 */
export function createTierPetalGeometry(
  tier: number,
  segU = 16,
  segV = 16
): THREE.BufferGeometry {
  const tierFrac = tier / Math.max(1, PETAL_TIER_COUNT - 1);
  const seed = 1.37 + tier * 2.13;

  // Pose 0 (base): Tightly cupped vertical bud petal
  const budPose: PetalPoseParams = {
    cupCurvature: 2.95 - tierFrac * 0.85,
    bellyOut: 0.055 + tierFrac * 0.03,
    tipCurl: -0.095 + tierFrac * 0.025, // gently cupped inward into classic pointed bud
    tipDrop: 0.0,
    edgeRuffle: 0.005,
    widthScale: 0.76,
    heightScale: 0.88,
    shoulderRound: 0.22,
  };

  // Pose 1 (morph 0): Half-open plush bowl petal
  const halfPose: PetalPoseParams = {
    cupCurvature: 2.05 - tierFrac * 0.65,
    bellyOut: 0.09 + tierFrac * 0.05,
    tipCurl: 0.045 + tierFrac * 0.09,
    tipDrop: 0.01 + tierFrac * 0.025,
    edgeRuffle: 0.014,
    widthScale: 0.96,
    heightScale: 0.98,
    shoulderRound: 0.2,
  };

  // Pose 2 (morph 1): Fully bloomed, broad, smoothly reflexed velvet lip
  const fullPose: PetalPoseParams = {
    cupCurvature: 1.38 - tierFrac * 0.52,
    bellyOut: 0.1 + tierFrac * 0.055,
    tipCurl: 0.11 + tierFrac * 0.22,
    tipDrop: 0.025 + tierFrac * 0.105,
    edgeRuffle: 0.022 + tierFrac * 0.012,
    widthScale: 1.08,
    heightScale: 1.04,
    shoulderRound: 0.19,
  };

  const basePos = buildPetalPositions(segU, segV, budPose, tierFrac, seed);
  const halfPos = buildPetalPositions(segU, segV, halfPose, tierFrac, seed);
  const fullPos = buildPetalPositions(segU, segV, fullPose, tierFrac, seed);

  const vertCount = (segU + 1) * (segV + 1);
  const uvs = new Float32Array(vertCount * 2);
  const colors = new Float32Array(vertCount * 3);

  // Inner heart petals hold deep velvety burgundy depth; outer petals catch luminous ruby light
  const baseDark = new THREE.Color().setHSL(0.968, 0.86, 0.2 + tierFrac * 0.09);
  const midVelvet = new THREE.Color().setHSL(0.974, 0.82, 0.42 + tierFrac * 0.12);
  const tipGlow = new THREE.Color().setHSL(0.978, 0.86, 0.56 + tierFrac * 0.14);
  const tmpColor = new THREE.Color();

  let uvPtr = 0;
  let colPtr = 0;
  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      uvs[uvPtr++] = u;
      uvs[uvPtr++] = v;

      if (v < 0.45) {
        tmpColor.lerpColors(baseDark, midVelvet, v / 0.45);
      } else {
        tmpColor.lerpColors(midVelvet, tipGlow, (v - 0.45) / 0.55);
      }
      const edgeHighlight = 1 + Math.abs(u - 0.5) * 0.12 * v;
      colors[colPtr++] = Math.min(1, tmpColor.r * edgeHighlight);
      colors[colPtr++] = Math.min(1, tmpColor.g * edgeHighlight);
      colors[colPtr++] = Math.min(1, tmpColor.b * edgeHighlight);
    }
  }

  const indices: number[] = [];
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute('position', new THREE.BufferAttribute(basePos, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();

  const halfGeo = new THREE.BufferGeometry();
  halfGeo.setIndex(indices);
  halfGeo.setAttribute('position', new THREE.BufferAttribute(halfPos, 3));
  halfGeo.computeVertexNormals();

  const fullGeo = new THREE.BufferGeometry();
  fullGeo.setIndex(indices);
  fullGeo.setAttribute('position', new THREE.BufferAttribute(fullPos, 3));
  fullGeo.computeVertexNormals();

  geometry.morphTargetsRelative = false;
  geometry.morphAttributes.position = [
    new THREE.BufferAttribute(halfPos, 3),
    new THREE.BufferAttribute(fullPos, 3),
  ];
  geometry.morphAttributes.normal = [
    halfGeo.getAttribute('normal').clone() as THREE.BufferAttribute,
    fullGeo.getAttribute('normal').clone() as THREE.BufferAttribute,
  ];

  halfGeo.dispose();
  fullGeo.dispose();

  geometry.computeBoundingSphere();
  return geometry;
}
