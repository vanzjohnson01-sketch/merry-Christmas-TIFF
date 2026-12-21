import {
  Play,
  Pause,
  RotateCcw,
  Video,
  Compass,
  Volume2,
  VolumeX,
  SkipForward,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { getStageForProgress } from '../types/rose';
import { APP_LOGO } from '../utils/mediaAssets';

interface ControlPanelProps {
  masterProgress: number;
  videoReveal: number;
  isPlaying: boolean;
  cinematicCamera: boolean;
  hasInteracted: boolean;
  hasAudio: boolean;
  isMusicPlaying: boolean;
  trackCount: number;
  currentTrackIndex: number;
  videoCount: number;
  activeVideoIndex: number;
  onToggleMusic: () => void;
  onNextTrack: () => void;
  onTogglePlay: () => void;
  onReplay: () => void;
  onScrub: (nextProgress: number) => void;
  onToggleCamera: () => void;
  onPrevVideo: () => void;
  onNextVideo: () => void;
}

const STAGE_MARKERS = [
  { at: 0.14, title: 'Stem & Leaves' },
  { at: 0.34, title: 'Bud & Sepals' },
  { at: 0.52, title: 'Video Reveal' },
  { at: 0.74, title: 'Christmas Letter' },
];

export function ControlPanel({
  masterProgress,
  videoReveal,
  isPlaying,
  cinematicCamera,
  hasInteracted,
  hasAudio,
  isMusicPlaying,
  trackCount,
  currentTrackIndex,
  videoCount,
  activeVideoIndex,
  onToggleMusic,
  onNextTrack,
  onTogglePlay,
  onReplay,
  onScrub,
  onToggleCamera,
  onPrevVideo,
  onNextVideo,
}: ControlPanelProps) {
  const stage = getStageForProgress(masterProgress);
  const percent = Math.round(masterProgress * 100);
  const isComplete = masterProgress >= 0.995;
  const showVideoNav = videoCount > 1 && videoReveal > 0.35;

  return (
    <div className="hud-overlay" role="region" aria-label="Experience controls">
      <header className="hud-header">
        <div className="brand-row">
          {APP_LOGO && (
            <div className="brand-logo-wrap">
              <img
                src={APP_LOGO.url}
                alt="Rosa Logo"
                className="brand-logo-img"
              />
            </div>
          )}
          <div className="brand-block">
            <h1 className="brand-title">Rosa</h1>
            <p className="brand-latin">Merry Christmas &middot; For Tiff</p>
          </div>
        </div>

        <div className="hud-header-right">
          {hasAudio && (
            <div className="music-control-group">
              <button
                type="button"
                className={`music-pill ${isMusicPlaying ? 'music-pill--playing' : ''}`}
                onClick={onToggleMusic}
                aria-label={
                  isMusicPlaying
                    ? 'Pause background music'
                    : 'Play background music'
                }
                aria-pressed={isMusicPlaying}
              >
                {isMusicPlaying ? (
                  <Volume2 className="music-icon" aria-hidden="true" />
                ) : (
                  <VolumeX className="music-icon" aria-hidden="true" />
                )}
                <span className="music-bars" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </span>
                <span className="music-label">
                  {isMusicPlaying
                    ? trackCount > 1
                      ? `Song ${currentTrackIndex + 1}/${trackCount}`
                      : 'Music On'
                    : 'Music Off'}
                </span>
              </button>

              {trackCount > 1 && (
                <button
                  type="button"
                  className="music-skip-btn"
                  onClick={onNextTrack}
                  aria-label="Next background song"
                  title="Switch to next song"
                >
                  <SkipForward className="music-icon" aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          <div className="stage-pill" aria-live="polite">
            <span
              className={`stage-dot ${isPlaying ? 'stage-dot--active' : ''}`}
            />
            <div className="stage-text">
              <span className="stage-name">{stage.label}</span>
              <span className="stage-sub">{stage.subtitle}</span>
            </div>
          </div>
        </div>
      </header>

      <div
        className={`explore-hint ${hasInteracted ? 'explore-hint--hidden' : ''}`}
        aria-hidden={hasInteracted}
      >
        Drag to rotate rose &middot; Move to feel 3D depth
      </div>

      <div className="control-dock">
        <div className="scrubber-row">
          <div className="scrubber-track-wrap">
            <div className="scrubber-fill" style={{ width: `${percent}%` }} />
            {STAGE_MARKERS.map((m) => (
              <span
                key={m.title}
                className={`scrubber-tick ${
                  masterProgress >= m.at ? 'scrubber-tick--passed' : ''
                }`}
                style={{ left: `${m.at * 100}%` }}
                title={m.title}
              />
            ))}
            <input
              type="range"
              min={0}
              max={1000}
              step={1}
              value={Math.round(masterProgress * 1000)}
              onChange={(e) => onScrub(Number(e.target.value) / 1000)}
              className="scrubber-input"
              aria-label="Experience timeline progress"
              aria-valuetext={`${percent}% — ${stage.label}`}
            />
          </div>
          <span className="progress-readout">{percent}%</span>
        </div>

        <div className="buttons-row">
          <button
            type="button"
            className="ctrl-btn ctrl-btn--primary"
            onClick={onReplay}
            aria-label="Replay complete experience"
          >
            <RotateCcw className="ctrl-icon" aria-hidden="true" />
            <span>{isComplete ? 'Replay Surprise' : 'Replay'}</span>
          </button>

          <button
            type="button"
            className="ctrl-btn"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pause animation' : 'Resume animation'}
          >
            {isPlaying ? (
              <>
                <Pause className="ctrl-icon" aria-hidden="true" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="ctrl-icon" aria-hidden="true" />
                <span>{isComplete ? 'Play Again' : 'Resume'}</span>
              </>
            )}
          </button>

          <button
            type="button"
            className={`ctrl-btn ctrl-btn--ghost ${
              cinematicCamera ? 'ctrl-btn--active' : ''
            }`}
            onClick={onToggleCamera}
            aria-pressed={cinematicCamera}
            title={
              cinematicCamera
                ? 'Cinematic camera active (drag canvas to orbit freely)'
                : 'Return to cinematic 3D composition'
            }
          >
            {cinematicCamera ? (
              <>
                <Video className="ctrl-icon" aria-hidden="true" />
                <span className="ctrl-label-desktop">Cinematic</span>
              </>
            ) : (
              <>
                <Compass className="ctrl-icon" aria-hidden="true" />
                <span className="ctrl-label-desktop">Free View</span>
              </>
            )}
          </button>

          {showVideoNav && (
            <div className="photo-mini-nav" aria-label="Switch background video">
              <button
                type="button"
                className="mini-nav-btn"
                onClick={onPrevVideo}
                aria-label="Previous video"
              >
                <ChevronLeft className="ctrl-icon" aria-hidden="true" />
              </button>
              <span className="mini-nav-count">
                {activeVideoIndex + 1}/{videoCount}
              </span>
              <button
                type="button"
                className="mini-nav-btn"
                onClick={onNextVideo}
                aria-label="Next video"
              >
                <ChevronRight className="ctrl-icon" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
