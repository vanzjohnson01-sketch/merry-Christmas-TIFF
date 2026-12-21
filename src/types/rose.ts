export type GrowthStageId =
  | 'dormant'
  | 'seedling'
  | 'rising'
  | 'foliage'
  | 'budding'
  | 'opening'
  | 'unveiling'
  | 'finale';

export interface GrowthStageInfo {
  id: GrowthStageId;
  label: string;
  subtitle: string;
  start: number;
  end: number;
}

/**
 * Stages mapped across the unified GSAP master timeline progress [0..1].
 */
export const GROWTH_STAGES: GrowthStageInfo[] = [
  {
    id: 'dormant',
    label: 'Christmas Eve',
    subtitle: 'A quiet seed awakens in golden starlight',
    start: 0.0,
    end: 0.03,
  },
  {
    id: 'seedling',
    label: 'First Sprout',
    subtitle: 'A tender shoot reaches upward',
    start: 0.03,
    end: 0.12,
  },
  {
    id: 'rising',
    label: 'Stem & Foliage',
    subtitle: 'Serrated rose leaves extend into the breeze',
    start: 0.12,
    end: 0.3,
  },
  {
    id: 'budding',
    label: 'Crimson Bud',
    subtitle: 'Sepals part to reveal glowing velvet petals',
    start: 0.3,
    end: 0.42,
  },
  {
    id: 'opening',
    label: 'Blooming',
    subtitle: 'Petals spiral open and unveil Tiff in warm glow',
    start: 0.42,
    end: 0.62,
  },
  {
    id: 'unveiling',
    label: 'Unveiling the Letter',
    subtitle: 'A heartfelt Christmas note appears behind the rose',
    start: 0.62,
    end: 0.94,
  },
  {
    id: 'finale',
    label: 'Merry Christmas, Tiff',
    subtitle: 'Drag to orbit the rose & move to feel the 3D depth',
    start: 0.94,
    end: 1.01,
  },
];

export type DeviceQuality = 'high' | 'medium' | 'low';

export interface MediaAsset {
  id: string;
  name: string;
  url: string;
}

export type VideoAsset = MediaAsset;
export type PhotoAsset = MediaAsset;
export type AudioAsset = MediaAsset;

/**
 * Shared mutable values driven smoothly at 60fps by the master GSAP timeline.
 */
export interface MasterSequenceValues {
  roseProgress: number; // 0..1 (3D rose seedling -> full bloom)
  stageShift: number; // 0..1 (centered growth -> layered finale framing)
  videoReveal: number; // 0..1 (blended background video emerging outward behind rose)
  letterReveal: number; // 0..1 (letter emerging outward behind rose)
  wordProgress: number; // 0..1 (word-by-word reveal across all words)
}

export function getStageForProgress(masterProgress: number): GrowthStageInfo {
  const clamped = Math.max(0, Math.min(1, masterProgress));
  for (let i = GROWTH_STAGES.length - 1; i >= 0; i--) {
    if (clamped >= GROWTH_STAGES[i].start) {
      return GROWTH_STAGES[i];
    }
  }
  return GROWTH_STAGES[0];
}
