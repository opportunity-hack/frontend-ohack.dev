import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import dynamic from "next/dynamic";
import { FONT_DISPLAY } from "../../styles/fonts";

const Confetti = dynamic(() => import("react-confetti"), { ssr: false });

const SPARKLES = ["✨", "⭐", "💖", "🌟", "💫", "🎉"];
const RAINBOW = "#ff3b3b,#ff9f1a,#ffe600,#2ed573,#1e90ff,#8e44ff,#ff3bd4";

// The one loud surface on a calm site, on purpose: a level-up should feel huge.
// CSS + emoji only (nothing to download, no sound). Motion is switched off for
// anyone whose device asks for reduced motion.
const CSS = `
.lvl-overlay{position:fixed;inset:0;z-index:1400;display:flex;align-items:center;justify-content:center;padding:24px;overflow:hidden;
  background:radial-gradient(circle at 50% 28%,rgba(255,255,255,.97),rgba(255,236,250,.96) 42%,rgba(222,240,255,.97));}
.lvl-card{position:relative;z-index:3;max-width:820px;width:100%;text-align:center;padding:clamp(18px,3vw,34px);border-radius:32px;
  background:rgba(255,255,255,.78);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);box-shadow:0 20px 60px rgba(142,68,255,.18);}
.lvl-kicker{font-size:clamp(18px,2.6vw,28px);font-weight:800;letter-spacing:.18em;color:#1B3A6B;animation:lvl-drop .5s ease-out both;}
.lvl-title{font-family:${FONT_DISPLAY};font-weight:800;line-height:1.02;font-size:clamp(44px,9.5vw,116px);margin:6px 0 0;
  background:linear-gradient(90deg,${RAINBOW},#ff3b3b);background-size:200% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;
  animation:lvl-rainbow 2.4s linear infinite,lvl-pop .7s cubic-bezier(.2,1.6,.4,1) both;filter:drop-shadow(0 4px 0 rgba(27,58,107,.12));}
.lvl-shout{font-size:clamp(20px,3.2vw,34px);font-weight:800;color:#16181D;margin:18px 0 0;animation:lvl-drop .6s .25s ease-out both;}
.lvl-hype{font-size:clamp(16px,2vw,20px);color:#3A4150;max-width:34em;margin:10px auto 0;animation:lvl-drop .6s .4s ease-out both;}
.lvl-story{margin:18px auto 0;max-width:36em;max-height:28vh;overflow:auto;text-align:left;padding:16px 18px;border-radius:14px;background:#fff;
  border:3px solid transparent;background-image:linear-gradient(#fff,#fff),linear-gradient(90deg,${RAINBOW});background-origin:border-box;background-clip:padding-box,border-box;
  font-size:16.5px;line-height:1.6;white-space:pre-wrap;animation:lvl-drop .6s .5s ease-out both;}
.lvl-go{margin-top:24px;padding:16px 30px;font:inherit;font-size:clamp(18px,2.4vw,24px);font-weight:800;color:#fff;cursor:pointer;border:0;border-radius:999px;
  background:linear-gradient(90deg,#8e44ff,#ff3bd4,#ff9f1a);box-shadow:0 10px 26px rgba(142,68,255,.35);animation:lvl-drop .6s .6s ease-out both,lvl-pulse 1.3s 1.4s ease-in-out infinite;}
.lvl-go:focus-visible{outline:4px solid #1B3A6B;outline-offset:4px;}
.lvl-later{display:block;margin:14px auto 0;padding:6px 10px;font:inherit;font-size:15px;color:#5B6270;background:none;border:0;cursor:pointer;text-decoration:underline;}
.lvl-unicorn{position:absolute;left:-34vw;z-index:2;white-space:nowrap;font-size:clamp(54px,9vw,124px);animation:lvl-gallop var(--dur,4.2s) linear var(--delay,0s) infinite;}
.lvl-unicorn>span{display:inline-block;transform:scaleX(-1);animation:lvl-hop .45s ease-in-out infinite;}
.lvl-unicorn::before{content:"";position:absolute;right:62%;top:44%;width:58vw;height:.2em;border-radius:99px;opacity:.9;
  background:linear-gradient(90deg,transparent,${RAINBOW});}
.lvl-glitter{position:absolute;z-index:1;animation:lvl-twinkle var(--dur,1.6s) ease-in-out var(--delay,0s) infinite;}
.lvl-arc{position:absolute;z-index:0;left:50%;bottom:-46vmin;width:150vmin;height:150vmin;transform:translateX(-50%);border-radius:50%;opacity:.38;
  background:radial-gradient(circle,transparent 52%,#8e44ff 52% 55%,#1e90ff 55% 58%,#2ed573 58% 61%,#ffe600 61% 64%,#ff9f1a 64% 67%,#ff3b3b 67% 70%,transparent 70%);
  animation:lvl-rise 1.1s ease-out both;}
@keyframes lvl-rainbow{to{background-position:-200% 0}}
@keyframes lvl-pop{from{transform:scale(.15) rotate(-10deg);opacity:0}to{transform:none;opacity:1}}
@keyframes lvl-drop{from{transform:translateY(-18px);opacity:0}to{transform:none;opacity:1}}
@keyframes lvl-pulse{50%{transform:scale(1.06)}}
@keyframes lvl-gallop{to{transform:translateX(175vw)}}
@keyframes lvl-hop{50%{transform:scaleX(-1) translateY(-16px) rotate(6deg)}}
@keyframes lvl-twinkle{0%,100%{transform:scale(.3) rotate(0);opacity:.15}50%{transform:scale(1.25) rotate(25deg);opacity:1}}
@keyframes lvl-rise{from{transform:translate(-50%,40vmin);opacity:0}to{transform:translateX(-50%);opacity:.38}}
@media (prefers-reduced-motion: reduce){
  .lvl-overlay *{animation:none !important}
  .lvl-unicorn,.lvl-glitter{display:none}
  .lvl-title{color:#1B3A6B;background:none;-webkit-background-clip:border-box;background-clip:border-box}
}`;

// Fixed positions (not Math.random) so the layout is the same on every render.
const spot = (i, salt) => ((i * 37 + salt * 53) % 97) / 97;

function useReducedMotion() {
  const [reduced, setReduced] = useState(true); // assume calm until we know
  useEffect(() => {
    const query = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
    setReduced(Boolean(query && query.matches));
  }, []);
  return reduced;
}

/**
 * Full-screen "LEVEL N UNLOCKED!" Each level is bigger than the last: more
 * unicorns, more glitter, more confetti. Level 5 also shows the AI's story.
 *
 * Esc, the "Keep looking at my code" link or a click on the background closes it.
 */
export default function LevelUpCelebration({ level, totalLevels, next, story, onNext, onClose }) {
  const reduced = useReducedMotion();
  const goRef = useRef(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const isFinal = level.n >= totalLevels;

  useEffect(() => {
    const measure = () => setSize({ width: window.innerWidth, height: window.innerHeight });
    measure();
    window.addEventListener("resize", measure);
    const onKey = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const previous = document.activeElement;
    if (goRef.current) goRef.current.focus();
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("keydown", onKey);
      if (previous && previous.focus) previous.focus();
    };
  }, [onClose]);

  const unicorns = Math.min(level.n, 5);
  const glitter = 10 + level.n * 6;

  // Rendered on <body> so it covers the whole window, nav bar included.
  return createPortal(
    <div
      className="lvl-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lvl-title"
      aria-describedby="lvl-hype"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      {!reduced && size.width > 0 && (
        <Confetti
          width={size.width}
          height={size.height}
          numberOfPieces={120 + level.n * 110}
          recycle={isFinal}
          gravity={0.22}
          style={{ zIndex: 2, pointerEvents: "none" }}
        />
      )}
      <div className="lvl-arc" aria-hidden="true" />
      {Array.from({ length: glitter }, (_, i) => (
        <span
          key={`g${i}`}
          className="lvl-glitter"
          aria-hidden="true"
          style={{
            left: `${4 + spot(i, 1) * 92}%`,
            top: `${4 + spot(i, 2) * 90}%`,
            fontSize: 18 + Math.round(spot(i, 3) * 34),
            "--dur": `${1.1 + spot(i, 4) * 1.6}s`,
            "--delay": `${spot(i, 5) * 1.5}s`,
          }}
        >
          {SPARKLES[i % SPARKLES.length]}
        </span>
      ))}
      {Array.from({ length: unicorns }, (_, i) => (
        <div
          key={`u${i}`}
          className="lvl-unicorn"
          aria-hidden="true"
          style={{
            top: `${8 + ((i * 19) % 78)}%`,
            "--dur": `${3.4 + (i % 3) * 0.9}s`,
            "--delay": `${i * 0.55}s`,
          }}
        >
          <span>🦄</span>
        </div>
      ))}
      <div className="lvl-card">
        <div className="lvl-kicker">
          {level.emoji} {isFinal ? "FINAL LEVEL" : "LEVEL UP"} {level.emoji}
        </div>
        <h2 id="lvl-title" className="lvl-title">
          LEVEL {level.n} {isFinal ? "COMPLETE!" : "UNLOCKED!"}
        </h2>
        <p className="lvl-shout">{level.shout}</p>
        <p id="lvl-hype" className="lvl-hype">
          {level.hype}
        </p>
        {isFinal && story && <div className="lvl-story">{story}</div>}
        <button ref={goRef} type="button" className="lvl-go" onClick={onNext}>
          {next ? `Go to Level ${next.n} →` : "See my story →"}
        </button>
        <button type="button" className="lvl-later" onClick={onClose}>
          Keep looking at my code
        </button>
      </div>
    </div>,
    document.body
  );
}
