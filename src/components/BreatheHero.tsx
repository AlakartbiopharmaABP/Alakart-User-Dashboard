import { ArrowDown, Play } from "lucide-react";
import breatheHeroImage from "../assets/breathe-hero.jpg";

type BreatheHeroProps = {
  onStart: () => void;
  onExplore: () => void;
};

export default function BreatheHero({ onStart, onExplore }: BreatheHeroProps) {
  return (
    <section className="bb-hero" aria-labelledby="bb-hero-title">
      <style>{`
        .bb-hero {
          position: relative;
          isolation: isolate;
          display: grid;
          width: min(1256px, calc(100vw - 64px));
          grid-template-columns: minmax(0, 1.12fr) minmax(310px, .88fr);
          align-items: stretch;
          gap: 26px;
          min-height: 400px;
          overflow: hidden;
          margin: 0 0 30px 50%;
          padding: 22px;
          transform: translateX(-50%);
          border: 1px solid #e4e9e3;
          border-radius: 24px;
          background-color: #173b29;
          box-shadow: 0 16px 38px rgba(34, 78, 47, .08);
        }

        .bb-hero::before,
        .bb-hero::after {
          position: absolute;
          inset: 0;
          content: "";
          pointer-events: none;
        }

        .bb-hero::before {
          z-index: 0;
          background-image: url(${breatheHeroImage});
          background-position: center 21%;
          background-size: cover;
          transform: scaleX(-1);
        }

        .bb-hero::after {
          z-index: 1;
          background: linear-gradient(
            90deg,
            rgba(9, 43, 26, .94) 0%,
            rgba(10, 48, 29, .84) 34%,
            rgba(12, 49, 30, .45) 58%,
            rgba(10, 39, 24, .12) 100%
          );
        }

        .bb-hero-copy {
          position: relative;
          z-index: 2;
          display: flex;
          max-width: 570px;
          flex-direction: column;
          justify-content: center;
          padding: 30px 18px 30px 32px;
        }

        .bb-hero-eyebrow {
          display: inline-flex;
          align-items: center;
          gap: 9px;
          color: rgba(255, 255, 255, .86);
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 1.8px;
        }

        .bb-hero-eyebrow::before {
          width: 25px;
          height: 1px;
          background: rgba(255, 255, 255, .72);
          content: "";
        }

        .bb-hero-copy h1 {
          margin: 15px 0 12px;
          color: #fff;
          font-size: clamp(38px, 4.2vw, 53px);
          font-weight: 760;
          letter-spacing: -3.4px;
          line-height: .98;
        }

        .bb-hero-copy p {
          max-width: 470px;
          margin: 0;
          color: rgba(255, 255, 255, .9);
          font-size: 15px;
          line-height: 1.7;
        }

        .bb-hero-actions {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 12px;
          margin-top: 23px;
        }

        .bb-hero-primary,
        .bb-hero-secondary {
          display: inline-flex;
          min-height: 48px;
          align-items: center;
          justify-content: center;
          gap: 9px;
          padding: 0 18px;
          border: 1px solid transparent;
          border-radius: 999px;
          cursor: pointer;
          font: inherit;
          font-size: 13px;
          font-weight: 750;
          text-decoration: none;
          transition: transform .2s ease, box-shadow .2s ease, background .2s ease;
        }

        .bb-hero-primary {
          background: #fff;
          box-shadow: 0 8px 18px rgba(0, 0, 0, .16);
          color: #173b29;
        }

        .bb-hero-primary:hover {
          transform: translateY(-2px);
          background: #edf5ed;
          box-shadow: 0 11px 22px rgba(0, 0, 0, .2);
        }

        .bb-hero-secondary {
          border-color: rgba(255, 255, 255, .72);
          background: rgba(255, 255, 255, .1);
          color: #fff;
        }

        .bb-hero-secondary:hover {
          transform: translateY(-2px);
          background: rgba(255, 255, 255, .2);
        }

        .bb-hero-primary:focus-visible,
        .bb-hero-secondary:focus-visible {
          outline: 3px solid #fff;
          outline-offset: 3px;
        }

        @media (max-width: 1000px) {
          .bb-hero {
            width: calc(100vw - 48px);
            grid-template-columns: minmax(0, 1.05fr) minmax(280px, .95fr);
            min-height: 380px;
            gap: 18px;
            padding: 17px;
          }

          .bb-hero-copy {
            padding: 24px 12px 24px 21px;
          }

        }

        @media (max-width: 650px) {
          .bb-hero {
            width: calc(100vw - 32px);
            align-items: stretch;
            grid-template-columns: minmax(0, 1fr);
            gap: 14px;
            min-height: auto;
            margin-bottom: 22px;
            padding: 14px;
            border-radius: 20px;
          }

          .bb-hero::before {
            background-position: 65% 21%;
          }

          .bb-hero-copy {
            max-width: clamp(220px, 60%, 420px);
            margin: 0;
            padding: 18px 10px 20px;
            text-align: left;
          }

          .bb-hero-copy h1 {
            max-width: none;
            margin-top: 12px;
            font-size: clamp(34px, 9.5vw, 45px);
            letter-spacing: -1.2px;
          }

          .bb-hero-copy p {
            max-width: 420px;
            margin: 0 auto;
            font-size: 13px;
          }

          .bb-hero-actions {
            justify-content: center;
            gap: 9px;
            margin-top: 18px;
          }

          .bb-hero-primary,
          .bb-hero-secondary {
            min-height: 42px;
            padding: 0 13px;
            font-size: 11px;
          }

        }

        @media (prefers-reduced-motion: reduce) {
          .bb-hero-primary,
          .bb-hero-secondary {
            transition: none;
          }
        }
      `}</style>

      <div className="bb-hero-copy">
        <span className="bb-hero-eyebrow">MINDFULNESS &amp; WELLNESS</span>
        <h1 id="bb-hero-title">Breathe</h1>
        <p>
          Take a moment for yourself. Relax your mind, slow down, and discover
          the power of mindful breathing.
        </p>
        <div className="bb-hero-actions">
          <button className="bb-hero-primary" type="button" onClick={onStart}>
            <Play size={15} fill="currentColor" aria-hidden="true" />
            Start Breathing
          </button>
          <button
            className="bb-hero-secondary"
            type="button"
            onClick={onExplore}
          >
            Explore Techniques
            <ArrowDown size={15} aria-hidden="true" />
          </button>
        </div>
      </div>

    </section>
  );
}
