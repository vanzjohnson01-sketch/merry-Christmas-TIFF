import * as THREE from 'three';

export const STEM_BASE_Y = 0.05;
export const STEM_FULL_HEIGHT = 3.45;

export interface ThornSpec {
  s: number; // normalized height along stem [0..1]
  angle: number; // azimuth around stem in radians
  size: number;
  appearAt: number; // global growth progress when thorn starts emerging
}

export interface CompoundLeafSpec {
  s: number;
  angle: number;
  leafletCount: 3 | 5;
  scale: number;
  droop: number;
  startProgress: number;
  endProgress: number;
  phaseOffset: number;
}

export const THORN_SPECS: ThornSpec[] = [
  { s: 0.16, angle: 0.9, size: 0.075, appearAt: 0.14 },
  { s: 0.25, angle: 3.1, size: 0.082, appearAt: 0.18 },
  { s: 0.35, angle: 5.2, size: 0.08, appearAt: 0.22 },
  { s: 0.46, angle: 1.5, size: 0.078, appearAt: 0.27 },
  { s: 0.56, angle: 3.9, size: 0.072, appearAt: 0.31 },
  { s: 0.67, angle: 0.4, size: 0.068, appearAt: 0.35 },
  { s: 0.77, angle: 2.8, size: 0.06, appearAt: 0.39 },
  { s: 0.85, angle: 4.9, size: 0.052, appearAt: 0.42 },
];

export const COMPOUND_LEAF_SPECS: CompoundLeafSpec[] = [
  {
    s: 0.27,
    angle: 0.45,
    leafletCount: 5,
    scale: 1.02,
    droop: 0.42,
    startProgress: 0.18,
    endProgress: 0.44,
    phaseOffset: 0.0,
  },
  {
    s: 0.43,
    angle: 2.75,
    leafletCount: 5,
    scale: 1.08,
    droop: 0.36,
    startProgress: 0.25,
    endProgress: 0.51,
    phaseOffset: 1.4,
  },
  {
    s: 0.59,
    angle: 4.95,
    leafletCount: 5,
    scale: 0.94,
    droop: 0.32,
    startProgress: 0.32,
    endProgress: 0.57,
    phaseOffset: 2.8,
  },
  {
    s: 0.74,
    angle: 1.35,
    leafletCount: 3,
    scale: 0.76,
    droop: 0.28,
    startProgress: 0.38,
    endProgress: 0.62,
    phaseOffset: 4.1,
  },
];

/**
 * Evaluates a point along the organically curved rose stem, including real-time
 * wind sway that increases smoothly toward the flexible upper tip.
 */
export function sampleStemPoint(
  s: number,
  windX: number,
  windZ: number,
  target: THREE.Vector3
): THREE.Vector3 {
  const clampedS = Math.max(0, Math.min(1, s));
  const y = STEM_BASE_Y + clampedS * STEM_FULL_HEIGHT;

  // Graceful botanical S-curve that centers the rose head near x=0, z=0 at the apex
  const curveX =
    0.16 * Math.sin(clampedS * Math.PI * 1.15) - 0.06 * Math.sin(clampedS * Math.PI * 2.0);
  const curveZ =
    0.1 * Math.sin(clampedS * Math.PI * 1.35 + 0.35) - 0.035 * clampedS;

  // Quadratic cantilever bend under breeze (anchored rigidly at soil base s=0)
  const bend = clampedS * clampedS;
  const x = curveX + windX * bend;
  const z = curveZ + windZ * bend;

  // Subtle vertical shortening when swaying laterally to preserve stem arc length
  const lateralSq = windX * windX + windZ * windZ;
  const yCompensated = y - 0.14 * lateralSq * bend;

  return target.set(x, yCompensated, z);
}

/**
 * Computes the unit tangent vector along the stem at normalized height `s`.
 */
export function sampleStemTangent(
  s: number,
  windX: number,
  windZ: number,
  target: THREE.Vector3
): THREE.Vector3 {
  const eps = 0.008;
  const s0 = Math.max(0, s - eps);
  const s1 = Math.min(1, s + eps);
  const p0 = sampleStemPoint(s0, windX, windZ, _tmpA);
  const p1 = sampleStemPoint(s1, windX, windZ, _tmpB);
  return target.subVectors(p1, p0).normalize();
}

/**
 * Computes the stem radius at normalized position `s` along the full stem,
 * scaled slightly during early seedling growth.
 */
export function sampleStemRadius(s: number, stemProgress: number): number {
  const maturity = 0.3 + 0.7 * Math.min(1, stemProgress * 1.18);
  // Thickest near root collar, slim mid-stem, gentle swell near calyx neck
  const baseTaper = 0.062 * (1 - 0.34 * s);
  const neckSwell = 0.014 * Math.pow(Math.max(0, (s - 0.82) / 0.18), 2);
  return (baseTaper + neckSwell) * maturity;
}

const _tmpA = new THREE.Vector3();
const _tmpB = new THREE.Vector3();
