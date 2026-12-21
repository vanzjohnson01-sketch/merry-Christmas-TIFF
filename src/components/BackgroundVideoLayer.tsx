import { useEffect, useRef } from 'react';
import type { VideoAsset } from '../types/rose';

interface BackgroundVideoLayerProps {
  videos: VideoAsset[];
  activeIndex: number;
  videoReveal: number; // 0..1 driven by master GSAP timeline
  parallax: { x: number; y: number };
  hasStarted: boolean;
  reducedMotion: boolean;
  onVideoEnded: () => void;
}

/**
 * Blended multi-video background layer (`z-index: 1`) sitting physically BEHIND
 * the glowing 3D foreground rose (`z-index: 3`).
 *
 * Plays Tiff's videos continuously with `autoPlay`, `muted`, `playsInline`, and
 * seamless looping/crossfading (zero black screens or freezes), color-graded in
 * soft warm pink, crimson, and burgundy tones with feathered edges so it melts
 * organically into the rose's glowing atmosphere.
 */
export function BackgroundVideoLayer({
  videos,
  activeIndex,
  videoReveal,
  parallax,
  hasStarted,
  reducedMotion,
  onVideoEnded,
}: BackgroundVideoLayerProps) {
  const mainVideoRefs = useRef<(HTMLVideoElement | null)[]>([]);
  const ambientVideoRef = useRef<HTMLVideoElement | null>(null);

  // Ensure active video & ambient backdrop stay playing reliably across desktop & mobile Safari/Chrome
  useEffect(() => {
    if (videos.length === 0) return;

    mainVideoRefs.current.forEach((vid, idx) => {
      if (!vid) return;
      if (idx === activeIndex) {
        vid.muted = true;
        vid.playsInline = true;
        if (vid.paused) {
          void vid.play().catch(() => {
            // Browser may defer autoplay until user clicks START EXPERIENCE
          });
        }
      } else if (videos.length > 1) {
        // Keep inactive videos paused at t=0 ready for an instant black-screen-free crossfade
        if (!vid.paused) {
          vid.pause();
        }
        try {
          if (vid.currentTime > 0.1) vid.currentTime = 0;
        } catch {
          // ignore if metadata not yet ready
        }
      }
    });

    const amb = ambientVideoRef.current;
    if (amb) {
      amb.muted = true;
      amb.playsInline = true;
      if (amb.paused) {
        void amb.play().catch(() => {});
      }
    }
  }, [activeIndex, hasStarted, videos.length]);

  if (videos.length === 0) return null;

  const t = Math.max(0, Math.min(1, videoReveal));
  const activeVideo = videos[activeIndex] ?? videos[0];
  const isSingleVideo = videos.length === 1;

  // Emerge organically from behind the blooming rose center outward
  const opacity = t;
  const revealBlur = reducedMotion ? 0 : (1 - t) * 20;
  const ambientSoftBlur = 0.55; // dreamy subtle romantic softness
  const totalBlur = revealBlur + ambientSoftBlur;
  const scale = reducedMotion ? 1 : 0.72 + t * 0.28;
  const emergeShiftX = reducedMotion ? 0 : (1 - t) * 20;
  const px = reducedMotion ? 0 : -parallax.x * 16;
  const py = reducedMotion ? 0 : -parallax.y * 12;

  return (
    <div
      className="scene-video-layer"
      aria-label="Romantic background video of Tiff"
      style={{
        opacity,
        pointerEvents: 'none',
      }}
    >
      {/* Full-canvas dreamy warm burgundy & soft pink ambient video aura */}
      <div
        className="scene-video-ambient-wash"
        style={{
          opacity: t * 0.34,
          transform: `translate3d(${(px * 0.45).toFixed(1)}px, ${(py * 0.45).toFixed(1)}px, 0) scale(1.14)`,
        }}
        aria-hidden="true"
      >
        <video
          ref={ambientVideoRef}
          key={`amb-${activeVideo.id}`}
          src={activeVideo.url}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          className="scene-video-ambient-el"
        />
      </div>

      {/* Main feathered cinematic video plane blended naturally behind the 3D rose */}
      <div
        className="scene-video-plane"
        style={{
          filter: `blur(${totalBlur.toFixed(2)}px)`,
          transform: `translate3d(calc(${emergeShiftX}% + ${px.toFixed(1)}px), ${py.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`,
        }}
      >
        {/* Warm rose-gold & burgundy halo radiating softly behind the video */}
        <div className="scene-video-aura" aria-hidden="true" />

        <div className="scene-video-feather-mask">
          {videos.map((video, idx) => {
            const isActive = idx === activeIndex;
            return (
              <div
                key={video.id}
                className={`scene-video-slide ${
                  isActive ? 'scene-video-slide--active' : ''
                }`}
                aria-hidden={!isActive}
              >
                <video
                  ref={(el) => {
                    mainVideoRefs.current[idx] = el;
                  }}
                  src={video.url}
                  autoPlay
                  muted
                  loop={isSingleVideo}
                  playsInline
                  preload="auto"
                  onEnded={() => {
                    if (!isSingleVideo && isActive) {
                      onVideoEnded();
                    }
                  }}
                  className="scene-video-el"
                />
              </div>
            );
          })}

          {/* Romantic warm pink, rose-gold & burgundy cinematic color-grading glaze */}
          <div className="scene-video-color-grade" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}
