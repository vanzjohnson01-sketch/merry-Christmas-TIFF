import type { AudioAsset, PhotoAsset, VideoAsset } from '../types/rose';

/**
 * Automatically discovers and bundles:
 * - Supported videos inside `jill/` (excludes the raw 113MB unoptimized IMG_6082.MOV
 *   since its web-optimized H.264 sibling `IMG_6082.mp4` is present right beside it)
 * - All supported background music inside `music/`
 * - The application logo inside `logo/`
 */
const rawVideoModules = import.meta.glob(
  [
    '../../jill/*.{mp4,webm,m4v,mov,MP4,WEBM,M4V,MOV}',
    '!../../jill/IMG_6082.MOV',
  ],
  { eager: true, import: 'default', query: '?url' }
) as Record<string, string>;

const rawAudioModules = import.meta.glob(
  '../../music/*.{mp3,wav,ogg,m4a,aac,flac,MP3,WAV,OGG,M4A,AAC,FLAC}',
  { eager: true, import: 'default', query: '?url' }
) as Record<string, string>;

const rawLogoModules = import.meta.glob(
  '../../logo/*.{jpg,jpeg,png,webp,svg,avif,JPG,JPEG,PNG,WEBP,SVG}',
  { eager: true, import: 'default', query: '?url' }
) as Record<string, string>;

function extractFilename(filePath: string): string {
  const parts = filePath.split('/');
  return parts[parts.length - 1] || filePath;
}

function buildUniqueList<T extends { id: string; name: string; url: string }>(
  modules: Record<string, string>
): T[] {
  const seenUrls = new Set<string>();
  return Object.entries(modules)
    .sort(([pathA], [pathB]) => pathA.localeCompare(pathB))
    .reduce<T[]>((acc, [filePath, url]) => {
      if (!url || seenUrls.has(url)) return acc;
      seenUrls.add(url);
      const name = extractFilename(filePath);
      acc.push({ id: name, name, url } as T);
      return acc;
    }, []);
}

export const JILL_VIDEOS: VideoAsset[] = buildUniqueList<VideoAsset>(rawVideoModules);
export const MUSIC_TRACKS: AudioAsset[] = buildUniqueList<AudioAsset>(rawAudioModules);
export const LOGO_ASSETS: PhotoAsset[] = buildUniqueList<PhotoAsset>(rawLogoModules);
export const APP_LOGO: PhotoAsset | null = LOGO_ASSETS[0] ?? null;
