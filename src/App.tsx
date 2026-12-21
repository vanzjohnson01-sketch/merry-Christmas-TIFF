import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { detectWebGLCapabilities } from './utils/webgl';
import { APP_LOGO, JILL_VIDEOS } from './utils/mediaAssets';
import { useBackgroundMusic } from './hooks/useBackgroundMusic';
import { useReducedMotion } from './hooks/useReducedMotion';
import type { MasterSequenceValues } from './types/rose';
import { SceneCanvas } from './components/SceneCanvas';
import { BackgroundVideoLayer } from './components/BackgroundVideoLayer';
import { RomanticLetterLayer } from './components/RomanticLetterLayer';
import { ControlPanel } from './components/ControlPanel';
import { WelcomeOverlay } from './components/WelcomeOverlay';
import { WebGLFallback } from './components/WebGLFallback';

export function App() {
  const capabilities = useMemo(() => detectWebGLCapabilities(), []);
  const reducedMotion = useReducedMotion();
  const music = useBackgroundMusic();

  // Master mutable sequence values animated smoothly by GSAP at 60fps
  const seqRef = useRef<MasterSequenceValues>({
    roseProgress: 0,
    stageShift: 0,
    videoReveal: 0,
    letterReveal: 0,
    wordProgress: 0,
  });
  const roseProgressRef = useRef(0);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);

  // Smooth damped pointer parallax shared across foreground 3D rose, letter, and background video
  const parallaxTargetRef = useRef({ x: 0, y: 0 });
  const parallaxRef = useRef({ x: 0, y: 0 });
  const [parallaxUi, setParallaxUi] = useState({ x: 0, y: 0 });

  const [isWelcome, setIsWelcome] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [cinematicCamera, setCinematicCamera] = useState(true);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [activeVideoIndex, setActiveVideoIndex] = useState(0);

  const [uiSeq, setUiSeq] = useState({
    masterProgress: 0,
    videoReveal: 0,
    letterReveal: 0,
    wordProgress: 0,
  });

  // Dynamically apply the image in `logo/` as the browser tab favicon
  useEffect(() => {
    if (!APP_LOGO) return;
    let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    link.href = APP_LOGO.url;
  }, []);

  // Build the master GSAP timeline orchestrating the unified 3-layer cinematic reveal
  useEffect(() => {
    const seq = seqRef.current;

    const syncFromGsap = (tl: gsap.core.Timeline) => {
      roseProgressRef.current = seq.roseProgress;
      setUiSeq({
        masterProgress: tl.progress(),
        videoReveal: seq.videoReveal,
        letterReveal: seq.letterReveal,
        wordProgress: seq.wordProgress,
      });
    };

    const tl = gsap.timeline({
      paused: true,
      onUpdate: function () {
        syncFromGsap(this as unknown as gsap.core.Timeline);
      },
      onComplete: () => {
        setIsPlaying(false);
        roseProgressRef.current = 1;
        setUiSeq({
          masterProgress: 1,
          videoReveal: 1,
          letterReveal: 1,
          wordProgress: 1,
        });
      },
    });

    // 1. Rose slowly sprouts, grows stem/leaves, buds, and blooms into full radiance (0s -> 14.5s)
    tl.to(seq, { roseProgress: 1, duration: 14.5, ease: 'none' }, 0);

    // 2. As petals bloom, camera gently eases into the unified foreground composition (9.2s -> 15.5s)
    tl.to(seq, { stageShift: 1, duration: 6.3, ease: 'power2.inOut' }, 9.2);

    // 3. Tiff's blended background video emerges smoothly from behind the rose outward (8.8s -> 14.8s)
    tl.to(seq, { videoReveal: 1, duration: 6.0, ease: 'power3.out' }, 8.8);

    // 4. Romantic Christmas letter emerges gently from behind the rose outward (12.6s -> 16.2s)
    tl.to(seq, { letterReveal: 1, duration: 3.6, ease: 'power3.out' }, 12.6);

    // 5. Smooth word-by-word glowing reveal of the exact Christmas message (13.6s -> 25.5s)
    tl.to(seq, { wordProgress: 1, duration: 11.9, ease: 'none' }, 13.6);

    timelineRef.current = tl;

    return () => {
      tl.kill();
      timelineRef.current = null;
    };
  }, []);

  // Gentle pointer parallax across all 3 depth layers
  useEffect(() => {
    if (reducedMotion) return;

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const nx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      const ny = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
      parallaxTargetRef.current.x = Math.max(-1, Math.min(1, nx));
      parallaxTargetRef.current.y = Math.max(-1, Math.min(1, ny));
    };

    const onPointerLeave = () => {
      parallaxTargetRef.current.x = 0;
      parallaxTargetRef.current.y = 0;
    };

    let rafId = 0;
    const tickParallax = () => {
      const curr = parallaxRef.current;
      const target = parallaxTargetRef.current;
      const dx = (target.x - curr.x) * 0.065;
      const dy = (target.y - curr.y) * 0.065;

      if (Math.abs(dx) > 0.0005 || Math.abs(dy) > 0.0005) {
        curr.x += dx;
        curr.y += dy;
        setParallaxUi({ x: curr.x, y: curr.y });
      }
      rafId = window.requestAnimationFrame(tickParallax);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('mouseleave', onPointerLeave);
    rafId = window.requestAnimationFrame(tickParallax);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('mouseleave', onPointerLeave);
      window.cancelAnimationFrame(rafId);
    };
  }, [reducedMotion]);

  const handleStartExperience = useCallback(() => {
    music.startMusic();
    setIsWelcome(false);
    setCinematicCamera(true);
    setActiveVideoIndex(0);
    const tl = timelineRef.current;
    if (tl) {
      tl.restart();
      setIsPlaying(true);
    }
  }, [music]);

  const handleReplay = useCallback(() => {
    setCinematicCamera(true);
    setActiveVideoIndex(0);
    const tl = timelineRef.current;
    if (tl) {
      tl.restart();
      setIsPlaying(true);
    }
  }, []);

  const handleTogglePlay = useCallback(() => {
    const tl = timelineRef.current;
    if (!tl) return;
    if (tl.progress() >= 0.995) {
      setCinematicCamera(true);
      tl.restart();
      setIsPlaying(true);
      return;
    }
    if (tl.paused()) {
      tl.play();
      setIsPlaying(true);
    } else {
      tl.pause();
      setIsPlaying(false);
    }
  }, []);

  const handleScrub = useCallback((nextProgress: number) => {
    const tl = timelineRef.current;
    if (!tl) return;
    const clamped = Math.max(0, Math.min(1, nextProgress));
    tl.progress(clamped);
    if (clamped >= 0.999) {
      tl.pause();
      setIsPlaying(false);
    }
  }, []);

  const handleUserInteract = useCallback(() => {
    setHasInteracted(true);
    setCinematicCamera(false);
  }, []);

  const handleToggleCamera = useCallback(() => {
    setCinematicCamera((prev) => !prev);
  }, []);

  const handlePrevVideo = useCallback(() => {
    if (JILL_VIDEOS.length <= 1) return;
    setActiveVideoIndex((prev) =>
      prev > 0 ? prev - 1 : JILL_VIDEOS.length - 1
    );
  }, []);

  const handleNextVideo = useCallback(() => {
    if (JILL_VIDEOS.length <= 1) return;
    setActiveVideoIndex((prev) => (prev + 1) % JILL_VIDEOS.length);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        isWelcome ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLButtonElement
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key === 'r' || e.key === 'R') {
        handleReplay();
      } else if (e.key === 'm' || e.key === 'M') {
        music.toggleMusic();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isWelcome, handleTogglePlay, handleReplay, music]);

  return (
    <main className="app-shell">
      {/* Layer 0 (z-index: 0): Deep Romantic Pink & Burgundy Christmas Twilight Backdrop */}
      <div className="twilight-backdrop" aria-hidden="true" />

      {/* Layer 1 (z-index: 1): Tiff's looping blended video (`jill/`) BEHIND the 3D rose */}
      <BackgroundVideoLayer
        videos={JILL_VIDEOS}
        activeIndex={activeVideoIndex}
        videoReveal={uiSeq.videoReveal}
        parallax={parallaxUi}
        hasStarted={!isWelcome}
        reducedMotion={reducedMotion}
        onVideoEnded={handleNextVideo}
      />

      {/* Layer 2 (z-index: 2): Romantic Christmas Letter BEHIND the 3D rose */}
      <RomanticLetterLayer
        letterReveal={uiSeq.letterReveal}
        wordProgress={uiSeq.wordProgress}
        parallax={parallaxUi}
        reducedMotion={reducedMotion}
      />

      {/* Layer 3 (z-index: 3): Transparent FOREGROUND 3D Glowing Rose overlapping video & letter */}
      {capabilities.supported ? (
        <SceneCanvas
          quality={capabilities.quality}
          maxDpr={capabilities.maxDpr}
          seqRef={seqRef}
          roseProgressRef={roseProgressRef}
          parallaxRef={parallaxRef}
          isWelcome={isWelcome}
          cinematicCamera={cinematicCamera}
          reducedMotion={reducedMotion}
          onUserInteract={handleUserInteract}
        />
      ) : (
        <WebGLFallback />
      )}

      {/* Subtle atmospheric edge vignette uniting all 3 depth layers */}
      <div className="scene-vignette" aria-hidden="true" />

      {/* Welcome Veil unlocking sound & starting the unified experience */}
      {isWelcome && (
        <WelcomeOverlay
          hasAudio={music.hasAudio}
          onStart={handleStartExperience}
        />
      )}

      {/* Layer 4 (z-index: 10): Minimal Floating HUD with Logo, Music & Controls */}
      {!isWelcome && (
        <ControlPanel
          masterProgress={uiSeq.masterProgress}
          videoReveal={uiSeq.videoReveal}
          isPlaying={isPlaying}
          cinematicCamera={cinematicCamera}
          hasInteracted={hasInteracted}
          hasAudio={music.hasAudio}
          isMusicPlaying={music.isPlaying}
          trackCount={music.trackCount}
          currentTrackIndex={music.currentTrackIndex}
          videoCount={JILL_VIDEOS.length}
          activeVideoIndex={activeVideoIndex}
          onToggleMusic={music.toggleMusic}
          onNextTrack={music.nextTrack}
          onTogglePlay={handleTogglePlay}
          onReplay={handleReplay}
          onScrub={handleScrub}
          onToggleCamera={handleToggleCamera}
          onPrevVideo={handlePrevVideo}
          onNextVideo={handleNextVideo}
        />
      )}
    </main>
  );
}

export default App;
