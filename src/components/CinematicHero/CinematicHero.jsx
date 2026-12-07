import React from "react";
import { Link } from "react-router-dom";
import "./CinematicHero.css";

export default function CinematicHero() {
  return (
    <header className="cinematic-hero" aria-label="Black Ball Pool Billiard Bar Digital Menu">
      {/* Ambient lighting & felt atmosphere layers */}
      <div className="cinematic-hero__backdrop" aria-hidden="true">
        <div className="cinematic-hero__felt-glow" />
        <div className="cinematic-hero__spotlight" />
        <div className="cinematic-hero__sweep" />
        <div className="cinematic-hero__vignette" />
        <div className="cinematic-hero__frame-line" />
      </div>

      <div className="cinematic-hero__content">
        {/* 1 & 2. Brand header */}
        <div className="cinematic-hero__brand">
          <div className="cinematic-hero__brand-row">
            <span className="cinematic-hero__brand-line" aria-hidden="true" />
            <span className="cinematic-hero__brand-name">BLACK BALL</span>
            <span className="cinematic-hero__brand-line" aria-hidden="true" />
          </div>
          <p className="cinematic-hero__subtitle">POOL BILLIARD BAR</p>
        </div>

        {/* 3. Central billiard composition */}
        <div className="cinematic-hero__stage" aria-hidden="true">
          <svg
            className="cinematic-hero__svg"
            viewBox="0 0 420 120"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            role="presentation"
          >
            <defs>
              {/* Table surface reflection */}
              <radialGradient id="baizePool" cx="50%" cy="62%" r="46%">
                <stop offset="0%" stopColor="#165a40" stopOpacity="0.48" />
                <stop offset="55%" stopColor="#0d3526" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#050807" stopOpacity="0" />
              </radialGradient>

              {/* Soft contact shadows */}
              <radialGradient id="ballShadow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#000000" stopOpacity="0.82" />
                <stop offset="60%" stopColor="#000000" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#000000" stopOpacity="0" />
              </radialGradient>

              {/* Cue stick wood/ebony shaft */}
              <linearGradient id="cueShaft" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#1a120d" />
                <stop offset="35%" stopColor="#3c281c" />
                <stop offset="68%" stopColor="#b58d63" />
                <stop offset="92%" stopColor="#e5cfa8" />
                <stop offset="100%" stopColor="#f3e6cc" />
              </linearGradient>

              {/* Cue stick top specular */}
              <linearGradient id="cueHighlight" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.45" />
                <stop offset="45%" stopColor="#ffffff" stopOpacity="0.06" />
                <stop offset="100%" stopColor="#000000" stopOpacity="0.4" />
              </linearGradient>

              {/* Brass joint ring */}
              <linearGradient id="brassRing" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#f5dfa6" />
                <stop offset="50%" stopColor="#c29547" />
                <stop offset="100%" stopColor="#6b4b18" />
              </linearGradient>

              {/* Cue ball 3D shading */}
              <radialGradient id="cueBallGrad" cx="35%" cy="30%" r="68%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="45%" stopColor="#ebe8e0" />
                <stop offset="78%" stopColor="#b8b3a8" />
                <stop offset="100%" stopColor="#5e5b54" />
              </radialGradient>

              {/* 8-Ball obsidian 3D shading */}
              <radialGradient id="eightBallGrad" cx="34%" cy="28%" r="70%">
                <stop offset="0%" stopColor="#464b49" />
                <stop offset="22%" stopColor="#1c201e" />
                <stop offset="62%" stopColor="#090b0a" />
                <stop offset="100%" stopColor="#000000" />
              </radialGradient>

              {/* Emerald rim reflection on 8-ball */}
              <radialGradient id="eightBallRim" cx="72%" cy="82%" r="48%">
                <stop offset="0%" stopColor="#268f66" stopOpacity="0.38" />
                <stop offset="100%" stopColor="#268f66" stopOpacity="0" />
              </radialGradient>

              {/* Subtle impact shimmer */}
              <radialGradient id="impactGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#e8fff5" stopOpacity="0.9" />
                <stop offset="45%" stopColor="#4ad29d" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#4ad29d" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Subtle baize light pool */}
            <ellipse cx="220" cy="84" rx="170" ry="26" fill="url(#baizePool)" />

            {/* Subtle guide rail line */}
            <line
              x1="46"
              y1="96"
              x2="374"
              y2="96"
              stroke="rgba(255,255,255,0.06)"
              strokeWidth="1"
            />

            {/* Cue stick group */}
            <g className="billiard-cue">
              {/* Cue drop shadow */}
              <path
                d="M14 82 L156 76 L156 79 L14 87 Z"
                fill="rgba(0,0,0,0.45)"
              />
              {/* Main tapered cue body */}
              <polygon
                points="10,63 142,57.8 142,62.2 10,69"
                fill="url(#cueShaft)"
              />
              {/* Gloss overlay */}
              <polygon
                points="10,63 142,57.8 142,62.2 10,69"
                fill="url(#cueHighlight)"
              />
              {/* Brass joint accent */}
              <rect x="74" y="59.8" width="4" height="5.4" rx="0.5" fill="url(#brassRing)" />
              {/* Ivory ferrule */}
              <polygon
                points="142,57.8 152,57.4 152,62.6 142,62.2"
                fill="#f2efe9"
              />
              {/* Leather tip with subtle chalk */}
              <path
                d="M152 57.5 L155.8 57.9 C157 58.1 157.5 59 157.5 60 C157.5 61 157 61.9 155.8 62.1 L152 62.5 Z"
                fill="#2c5f78"
              />
            </g>

            {/* Impact shimmer between cue ball and 8-ball */}
            <circle
              className="billiard-impact"
              cx="236"
              cy="60"
              r="14"
              fill="url(#impactGlow)"
            />

            {/* White Cue Ball */}
            <g className="billiard-cue-ball">
              <ellipse cx="198" cy="84" rx="22" ry="6.5" fill="url(#ballShadow)" />
              <circle cx="198" cy="60" r="22" fill="url(#cueBallGrad)" />
              {/* Specular highlight */}
              <ellipse
                cx="190"
                cy="51"
                rx="6.2"
                ry="3.6"
                transform="rotate(-26 190 51)"
                fill="rgba(255,255,255,0.85)"
              />
              {/* Subtle emerald bounce light */}
              <path
                d="M182 74 C191 81 206 81 214 73"
                stroke="rgba(34, 139, 98, 0.25)"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </g>

            {/* Black 8-Ball */}
            <g className="billiard-eight-ball">
              <ellipse cx="294" cy="85" rx="25" ry="7" fill="url(#ballShadow)" />
              <circle cx="294" cy="59" r="24" fill="url(#eightBallGrad)" />
              <circle cx="294" cy="59" r="24" fill="url(#eightBallRim)" />
              {/* Crisp white emblem disc */}
              <circle cx="297" cy="57" r="9.6" fill="#f5f3ee" />
              {/* Classic 8 numeral */}
              <text
                x="297"
                y="61.2"
                textAnchor="middle"
                fill="#0b0d0c"
                fontSize="12.5"
                fontWeight="700"
                fontFamily="Inter, system-ui, sans-serif"
              >
                8
              </text>
              {/* Glossy studio reflection */}
              <ellipse
                cx="285"
                cy="48.5"
                rx="6.8"
                ry="3.6"
                transform="rotate(-28 285 48.5)"
                fill="rgba(255,255,255,0.34)"
              />
              {/* Outer subtle rim */}
              <circle
                cx="294"
                cy="59"
                r="23.5"
                stroke="rgba(255,255,255,0.08)"
                strokeWidth="1"
              />
            </g>
          </svg>
        </div>

        {/* 4 & 5. Menu heading & supporting tagline */}
        <div className="cinematic-hero__heading">
          <h1 className="cinematic-hero__title">MENU</h1>
          <p className="cinematic-hero__tagline">
            <span>DRINKS</span>
            <span className="cinematic-hero__dot" aria-hidden="true">·</span>
            <span>FOOD</span>
            <span className="cinematic-hero__dot" aria-hidden="true">·</span>
            <span>GOOD TIMES</span>
          </p>
        </div>

        {/* Play Billiards CTA */}
        <Link to="/game" className="cinematic-hero__play-btn">
          <svg
            className="cinematic-hero__play-icon"
            viewBox="0 0 20 20"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <circle cx="10" cy="10" r="8.5" fill="#101312" stroke="rgba(255,255,255,0.45)" strokeWidth="1" />
            <circle cx="10" cy="9.5" r="3.8" fill="#f5f3ee" />
            <text
              x="10"
              y="11.3"
              textAnchor="middle"
              fill="#0b0d0c"
              fontSize="5.4"
              fontWeight="700"
              fontFamily="Inter, system-ui, sans-serif"
            >
              8
            </text>
          </svg>
          <span>Play Billiards</span>
        </Link>

        {/* 6. Subtle ELYX credit */}
        <div className="cinematic-hero__credit">
          <span>Digital menu by </span>
          <a
            href="https://elyx.work"
            target="_blank"
            rel="noopener noreferrer"
            className="cinematic-hero__credit-link"
          >
            ELYX
          </a>
        </div>
      </div>
    </header>
  );
}
