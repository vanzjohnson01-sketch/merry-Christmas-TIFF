import { useCallback, useEffect, useRef, useState } from 'react';
import { MUSIC_TRACKS } from '../utils/mediaAssets';

export interface BackgroundMusicController {
  hasAudio: boolean;
  trackCount: number;
  currentTrackIndex: number;
  isPlaying: boolean;
  isReady: boolean;
  error: string | null;
  startMusic: () => void;
  toggleMusic: () => void;
  nextTrack: () => void;
}

const TARGET_VOLUME = 0.68;

/**
 * Persistent multi-track background music controller wired automatically to all
 * supported audio files inside the root `music/` folder.
 * Preloads all tracks for gapless sequential playback and loops endlessly
 * across every track (Track 1 -> Track 2 -> ... -> Track 1).
 */
export function useBackgroundMusic(): BackgroundMusicController {
  const tracks = MUSIC_TRACKS;
  const hasAudio = tracks.length > 0;

  const audioPoolRef = useRef<HTMLAudioElement[]>([]);
  const activeIdxRef = useRef(0);
  const fadeRafRef = useRef<number | null>(null);
  const userPausedRef = useRef(false);

  const [currentTrackIndex, setCurrentTrackIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cancelFade = useCallback(() => {
    if (fadeRafRef.current !== null) {
      window.cancelAnimationFrame(fadeRafRef.current);
      fadeRafRef.current = null;
    }
  }, []);

  const fadeVolumeIn = useCallback(
    (audio: HTMLAudioElement, durationMs = 1400) => {
      cancelFade();
      const startTime = performance.now();
      const startVol = Math.min(audio.volume, 0.08);
      audio.volume = startVol;

      const step = (now: number) => {
        const t = Math.min(1, (now - startTime) / durationMs);
        audio.volume = startVol + (TARGET_VOLUME - startVol) * t;
        if (t < 1 && !audio.paused) {
          fadeRafRef.current = window.requestAnimationFrame(step);
        } else {
          fadeRafRef.current = null;
        }
      };
      fadeRafRef.current = window.requestAnimationFrame(step);
    },
    [cancelFade]
  );

  // Initialize preloaded HTMLAudioElement pool for gapless multi-track looping
  useEffect(() => {
    if (!hasAudio) return;

    const cleanups: Array<() => void> = [];
    const pool = tracks.map((track, idx) => {
      const audio = new Audio(track.url);
      audio.preload = 'auto';
      // Single track uses native loop; multi-track cycles seamlessly via `ended`
      audio.loop = tracks.length === 1;
      audio.volume = TARGET_VOLUME;

      const onCanPlay = () => {
        if (idx === 0) setIsReady(true);
      };
      const onPlay = () => {
        if (activeIdxRef.current === idx) {
          setIsPlaying(true);
          setError(null);
        }
      };
      const onPause = () => {
        // Only reflect paused state if this is the active track and not mid-switch
        if (activeIdxRef.current === idx && userPausedRef.current) {
          setIsPlaying(false);
        }
      };
      const onEnded = () => {
        if (userPausedRef.current || activeIdxRef.current !== idx) return;
        const nextIdx = (idx + 1) % pool.length;
        activeIdxRef.current = nextIdx;
        setCurrentTrackIndex(nextIdx);
        const nextAudio = pool[nextIdx];
        if (nextAudio) {
          nextAudio.currentTime = 0;
          nextAudio.volume = TARGET_VOLUME;
          nextAudio.muted = false;
          void nextAudio.play().catch(() => {
            setIsPlaying(false);
          });
        }
      };
      const onError = () => {
        if (activeIdxRef.current === idx) {
          setError('Audio unavailable');
          setIsPlaying(false);
        }
      };

      audio.addEventListener('canplay', onCanPlay);
      audio.addEventListener('play', onPlay);
      audio.addEventListener('pause', onPause);
      audio.addEventListener('ended', onEnded);
      audio.addEventListener('error', onError);

      cleanups.push(() => {
        audio.pause();
        audio.removeEventListener('canplay', onCanPlay);
        audio.removeEventListener('play', onPlay);
        audio.removeEventListener('pause', onPause);
        audio.removeEventListener('ended', onEnded);
        audio.removeEventListener('error', onError);
      });

      return audio;
    });

    audioPoolRef.current = pool;

    return () => {
      cancelFade();
      cleanups.forEach((fn) => fn());
      audioPoolRef.current = [];
    };
  }, [hasAudio, tracks, cancelFade]);

  const startMusic = useCallback(() => {
    const pool = audioPoolRef.current;
    const audio = pool[activeIdxRef.current];
    if (!audio) return;

    userPausedRef.current = false;
    audio.muted = false;
    if (audio.paused) {
      audio.volume = 0.05;
      const playPromise = audio.play();
      if (playPromise) {
        playPromise
          .then(() => {
            setIsPlaying(true);
            fadeVolumeIn(audio, 1400);
          })
          .catch(() => {
            setIsPlaying(false);
          });
      }
    }
  }, [fadeVolumeIn]);

  const toggleMusic = useCallback(() => {
    const pool = audioPoolRef.current;
    const audio = pool[activeIdxRef.current];
    if (!audio) return;

    if (audio.paused) {
      userPausedRef.current = false;
      audio.muted = false;
      const playPromise = audio.play();
      if (playPromise) {
        playPromise
          .then(() => {
            setIsPlaying(true);
            fadeVolumeIn(audio, 550);
          })
          .catch(() => {
            setIsPlaying(false);
          });
      }
    } else {
      userPausedRef.current = true;
      cancelFade();
      audio.pause();
      setIsPlaying(false);
    }
  }, [cancelFade, fadeVolumeIn]);

  const nextTrack = useCallback(() => {
    const pool = audioPoolRef.current;
    if (pool.length <= 1) return;

    cancelFade();
    const prevIdx = activeIdxRef.current;
    const nextIdx = (prevIdx + 1) % pool.length;
    const prevAudio = pool[prevIdx];
    const nextAudio = pool[nextIdx];

    if (prevAudio) {
      prevAudio.pause();
      prevAudio.currentTime = 0;
    }

    activeIdxRef.current = nextIdx;
    setCurrentTrackIndex(nextIdx);

    if (nextAudio && !userPausedRef.current) {
      nextAudio.currentTime = 0;
      nextAudio.volume = 0.08;
      nextAudio.muted = false;
      const playPromise = nextAudio.play();
      if (playPromise) {
        playPromise
          .then(() => {
            setIsPlaying(true);
            fadeVolumeIn(nextAudio, 650);
          })
          .catch(() => {
            setIsPlaying(false);
          });
      }
    }
  }, [cancelFade, fadeVolumeIn]);

  return {
    hasAudio,
    trackCount: tracks.length,
    currentTrackIndex,
    isPlaying,
    isReady,
    error,
    startMusic,
    toggleMusic,
    nextTrack,
  };
}
