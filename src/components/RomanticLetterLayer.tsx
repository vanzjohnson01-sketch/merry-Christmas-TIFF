import { useMemo } from 'react';
import { Sparkles } from 'lucide-react';

interface RomanticLetterLayerProps {
  letterReveal: number; // 0..1 driven by master GSAP timeline
  wordProgress: number; // 0..1 driven by master GSAP timeline
  parallax: { x: number; y: number };
  reducedMotion: boolean;
}

/**
 * Exact verbatim personal Christmas message for Tiff.
 * Do not modify, shorten, or rewrite any character.
 */
export const EXACT_ROMANTIC_MESSAGE =
  'Tiff unta ma appreciate nimo akong gibuhat nga application para sa imo. Love you and Merry Christmas. Gina ampo gyud nako nga hatagan paka ug maayong panglawas ug daghan pang blessings. Unta next year mas happy naka ug mas daghan pa ka ug reasons nga mag smile. Salamat kaayo sa tanan memories nga imong gihatag sa ako this year. Na appreciate gyud nako ang tanan moments nga magkauban ta. Love you so much and thank you for everything. ❤️🎄';

/**
 * Integrated romantic letter layer (`z-index: 2`) positioned BEHIND the
 * foreground 3D glowing rose (`z-index: 3`) and IN FRONT OF the background
 * photo layer (`z-index: 1`). Emerges smoothly from behind the rose center
 * outward with glowing word-by-word text reveal and mid-layer 3D parallax.
 */
export function RomanticLetterLayer({
  letterReveal,
  wordProgress,
  parallax,
  reducedMotion,
}: RomanticLetterLayerProps) {
  const words = useMemo(() => EXACT_ROMANTIC_MESSAGE.split(' '), []);

  const t = Math.max(0, Math.min(1, letterReveal));
  const visibleCount = Math.floor(
    Math.max(0, Math.min(1, wordProgress)) * words.length
  );
  const isFinished = visibleCount >= words.length && t >= 0.95;

  const blurPx = reducedMotion ? 0 : (1 - t) * 14;
  const scale = reducedMotion ? 1 : 0.86 + t * 0.14;
  const emergeShiftX = reducedMotion ? 0 : -(1 - t) * 16; // emerges right out from behind the center rose
  const px = reducedMotion ? 0 : -parallax.x * 9;
  const py = reducedMotion ? 0 : -parallax.y * 7;

  return (
    <div
      className="scene-letter-layer"
      aria-label="Personal Christmas Letter for Tiff"
      style={{
        opacity: t,
        pointerEvents: 'none',
      }}
    >
      <article
        className="scene-letter-paper"
        style={{
          filter: blurPx > 0.2 ? `blur(${blurPx.toFixed(1)}px)` : 'none',
          transform: `translate3d(calc(${emergeShiftX}% + ${px.toFixed(1)}px), ${py.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`,
        }}
      >
        <header className="scene-letter-header">
          <Sparkles className="scene-letter-star" aria-hidden="true" />
          <span className="chapter-kicker">For You, Tiff</span>
        </header>

        <p className="scene-letter-body" aria-live="polite">
          {words.map((word, idx) => {
            const shown = idx < visibleCount;
            const isNewest = !reducedMotion && idx === visibleCount - 1 && wordProgress < 0.995;
            return (
              <span key={`${idx}-${word}`}>
                <span
                  className={`msg-word ${shown ? 'msg-word--visible' : ''} ${
                    isNewest ? 'msg-word--glow' : ''
                  }`}
                >
                  {word}
                </span>
                {idx < words.length - 1 ? ' ' : ''}
              </span>
            );
          })}
        </p>

        <footer
          className={`scene-letter-signoff ${
            isFinished ? 'scene-letter-signoff--visible' : ''
          }`}
        >
          <span className="scene-letter-rule" aria-hidden="true" />
          <span className="scene-letter-signature">Merry Christmas, Love ✨</span>
        </footer>
      </article>
    </div>
  );
}
