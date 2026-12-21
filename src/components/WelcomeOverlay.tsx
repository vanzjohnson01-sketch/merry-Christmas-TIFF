import { Sparkles, Volume2 } from 'lucide-react';
import { APP_LOGO } from '../utils/mediaAssets';

interface WelcomeOverlayProps {
  hasAudio: boolean;
  onStart: () => void;
}

/**
 * Elegant Christmas welcome veil featuring the app logo from `logo/`.
 * Unlocks browser audio autoplay with sound on click and smoothly begins
 * the unified 3D rose, photo, and letter reveal.
 */
export function WelcomeOverlay({ hasAudio, onStart }: WelcomeOverlayProps) {
  return (
    <section
      className="welcome-overlay"
      aria-label="Christmas Surprise Welcome"
    >
      <div className="welcome-card">
        {APP_LOGO && (
          <div className="welcome-logo-ring">
            <img
              src={APP_LOGO.url}
              alt="Application Logo"
              className="welcome-logo-img"
            />
          </div>
        )}

        <div className="welcome-badge">
          <Sparkles className="welcome-badge-icon" aria-hidden="true" />
          <span>Merry Christmas &middot; For Tiff</span>
        </div>

        <h1 className="welcome-title">A Christmas Rose for You</h1>

        <p className="welcome-subtitle">
          Watch a glowing 3D rose bloom in the starlight and gently unveil our
          favorite memories and a Christmas letter written from my heart.
        </p>

        <button
          type="button"
          className="start-experience-btn"
          onClick={onStart}
        >
          <Sparkles className="start-btn-icon" aria-hidden="true" />
          <span>START EXPERIENCE</span>
        </button>

        {hasAudio && (
          <p className="welcome-sound-note">
            <Volume2 className="sound-note-icon" aria-hidden="true" />
            <span>Turn up your sound for the full experience</span>
          </p>
        )}
      </div>
    </section>
  );
}
