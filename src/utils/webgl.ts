import type { DeviceQuality } from '../types/rose';

export interface WebGLCapabilities {
  supported: boolean;
  quality: DeviceQuality;
  maxDpr: number;
  isTouchDevice: boolean;
}

export function detectWebGLCapabilities(): WebGLCapabilities {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return {
      supported: true,
      quality: 'medium',
      maxDpr: 1.5,
      isTouchDevice: false,
    };
  }

  const isTouchDevice =
    'ontouchstart' in window || (navigator.maxTouchPoints ?? 0) > 0;

  let gl: WebGLRenderingContext | WebGL2RenderingContext | null = null;
  try {
    const canvas = document.createElement('canvas');
    gl =
      (canvas.getContext('webgl2', {
        failIfMajorPerformanceCaveat: false,
      }) as WebGL2RenderingContext | null) ||
      (canvas.getContext('webgl', {
        failIfMajorPerformanceCaveat: false,
      }) as WebGLRenderingContext | null) ||
      (canvas.getContext('experimental-webgl') as WebGLRenderingContext | null);
  } catch {
    gl = null;
  }

  if (!gl) {
    return {
      supported: false,
      quality: 'low',
      maxDpr: 1,
      isTouchDevice,
    };
  }

  // Inspect basic hardware hints without breaking privacy or failing in restricted contexts
  const cores = navigator.hardwareConcurrency ?? 4;
  const smallScreen = Math.min(window.innerWidth, window.innerHeight) < 720;
  let maxTextureSize = 2048;
  try {
    maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 2048;
  } catch {
    maxTextureSize = 2048;
  }

  // Release probe context promptly
  const loseCtx = gl.getExtension('WEBGL_lose_context');
  if (loseCtx) {
    loseCtx.loseContext();
  }

  let quality: DeviceQuality = 'high';
  if (maxTextureSize < 2048 || cores <= 2) {
    quality = 'low';
  } else if (smallScreen || isTouchDevice || cores <= 4) {
    quality = 'medium';
  }

  const maxDpr = quality === 'high' ? 2 : quality === 'medium' ? 1.6 : 1.25;

  return {
    supported: true,
    quality,
    maxDpr,
    isTouchDevice,
  };
}
