import { useState } from 'react';
import { RotateCcw, Pause, Play } from 'lucide-react';

interface WebGLFallbackProps {
  reason?: string;
}

/**
 * Graceful animated botanical fallback rendered if a device or browser
 * cannot initialize WebGL.
 */
export function WebGLFallback({ reason }: WebGLFallbackProps) {
  const [cycle, setCycle] = useState(0);
  const [paused, setPaused] = useState(false);

  return (
    <div className="fallback-stage" role="main">
      <div className="fallback-card">
        <div
          key={cycle}
          className={`fallback-rose-wrap ${paused ? 'fallback-paused' : ''}`}
          aria-hidden="true"
        >
          <svg viewBox="0 0 240 300" className="fallback-svg">
            <defs>
              <radialGradient id="roseGrad" cx="50%" cy="42%" r="55%">
                <stop offset="0%" stopColor="#e82b4d" />
                <stop offset="55%" stopColor="#9f0e27" />
                <stop offset="100%" stopColor="#3d0410" />
              </radialGradient>
              <linearGradient id="stemGrad" x1="0" y1="1" x2="0" y2="0">
                <stop offset="0%" stopColor="#1e3c1b" />
                <stop offset="100%" stopColor="#3c6e34" />
              </linearGradient>
            </defs>

            {/* Soil silhouette */}
            <ellipse cx="120" cy="274" rx="68" ry="12" fill="#1e171c" />

            {/* Rising stem */}
            <path
              className="fb-stem"
              d="M120 272 C112 228, 128 186, 120 124"
              fill="none"
              stroke="url(#stemGrad)"
              strokeWidth="5"
              strokeLinecap="round"
            />

            {/* Left & Right leaves */}
            <path
              className="fb-leaf fb-leaf-l"
              d="M118 214 C94 202, 74 198, 62 184 C82 180, 104 192, 118 210 Z"
              fill="#2f5f29"
            />
            <path
              className="fb-leaf fb-leaf-r"
              d="M122 186 C146 174, 166 168, 178 152 C158 150, 136 162, 122 182 Z"
              fill="#356b2e"
            />

            {/* Layered blooming rose petals */}
            <g className="fb-bloom" transform="translate(120, 108)">
              <ellipse className="fb-p-outer" cx="-26" cy="4" rx="28" ry="34" fill="#820a20" transform="rotate(-24)" />
              <ellipse className="fb-p-outer" cx="26" cy="4" rx="28" ry="34" fill="#8e0c23" transform="rotate(24)" />
              <ellipse className="fb-p-mid" cx="-16" cy="-4" rx="24" ry="30" fill="#b31230" transform="rotate(-12)" />
              <ellipse className="fb-p-mid" cx="16" cy="-4" rx="24" ry="30" fill="#be1634" transform="rotate(12)" />
              <ellipse className="fb-p-inner" cx="0" cy="-8" rx="22" ry="26" fill="url(#roseGrad)" />
              <path
                className="fb-p-inner"
                d="M-10 -12 C-4 -22, 8 -20, 10 -10 C12 -2, -2 4, -8 -4 C-11 -8, -4 -14, 2 -11"
                fill="none"
                stroke="#ff7c97"
                strokeOpacity="0.55"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </g>
          </svg>
        </div>

        <h1 className="brand-title">Rosa</h1>
        <p className="fallback-message">
          {reason ||
            'WebGL 3D rendering is unavailable on this browser or device. Showing an animated botanical fallback.'}
        </p>

        <div className="fallback-actions">
          <button
            type="button"
            className="ctrl-btn ctrl-btn--primary"
            onClick={() => {
              setPaused(false);
              setCycle((c) => c + 1);
            }}
          >
            <RotateCcw className="ctrl-icon" />
            <span>Replay Growth</span>
          </button>
          <button
            type="button"
            className="ctrl-btn"
            onClick={() => setPaused((p) => !p)}
          >
            {paused ? <Play className="ctrl-icon" /> : <Pause className="ctrl-icon" />}
            <span>{paused ? 'Resume' : 'Pause'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
