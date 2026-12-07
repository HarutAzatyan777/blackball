import React, { useEffect, useRef, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  createInitialBalls,
  areBallsMoving,
  applyShot,
  respawnCueBall,
  stepPhysics,
  FIXED_DT,
} from "../game/billiardsPhysics";
import {
  FULL_W,
  FULL_H,
  clientToTableCoords,
  renderBilliardsScene,
} from "../game/billiardsRenderer";
import { BilliardsAudio } from "../game/billiardsAudio";
import "./BilliardsGamePage.css";

const BEST_SCORE_KEY = "blackball_billiards_best_shots";
const MIN_POWER_THRESHOLD = 0.06;
const STRIKE_DURATION_MS = 85;

function normalizeAngle(angle) {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function readBestScore() {
  try {
    const raw = window.localStorage.getItem(BEST_SCORE_KEY);
    const parsed = raw ? parseInt(raw, 10) : null;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

function saveBestScore(shots) {
  try {
    window.localStorage.setItem(BEST_SCORE_KEY, String(shots));
  } catch {
    // Ignore storage errors (e.g. private browsing)
  }
}

export default function BilliardsGamePage() {
  const pageRef = useRef(null);
  const canvasRef = useRef(null);
  const powerTrackRef = useRef(null);
  const audioRef = useRef(null);

  // Mutable game state for smooth 60/120fps loop without React re-renders
  const gameRef = useRef({
    balls: createInitialBalls(),
    aimAngle: 0,
    powerRatio: 0,
    isCharging: false,
    striking: false,
    strikeProgress: 0,
    strikePower: 0,
    strikeStart: 0,
    aimDrag: null, // { pointerId, lastAngle }
    powerDrag: null, // { pointerId, startY, maxPull }
    moving: false,
    scratchPending: false,
    victory: false,
    shots: 0,
    pocketedCount: 0,
    portrait: false,
    needsRender: true,
    rafId: null,
    lastFrameTime: 0,
    accumulator: 0,
  });

  const [pocketedCount, setPocketedCount] = useState(0);
  const [shots, setShots] = useState(0);
  const [bestScore, setBestScore] = useState(() => readBestScore());
  const [isNewBest, setIsNewBest] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isVictory, setIsVictory] = useState(false);
  const [isMoving, setIsMoving] = useState(false);
  const [powerPercent, setPowerPercent] = useState(0);
  const [powerSide, setPowerSide] = useState("left"); // 'left' | 'right'
  const [statusMessage, setStatusMessage] = useState(
    "Drag table to aim · Pull power bar to shoot"
  );
  const [portrait, setPortrait] = useState(() =>
    typeof window !== "undefined" ? window.innerHeight > window.innerWidth : false
  );

  // Initialize Web Audio helper
  useEffect(() => {
    audioRef.current = new BilliardsAudio();
    return () => {
      if (audioRef.current) {
        audioRef.current.dispose();
        audioRef.current = null;
      }
    };
  }, []);

  // Sync sound toggle
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.setEnabled(soundEnabled);
    }
  }, [soundEnabled]);

  // Draw a single frame cleanly with high-DPI scaling
  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const g = gameRef.current;
    const logicalW = g.portrait ? FULL_H : FULL_W;
    const logicalH = g.portrait ? FULL_W : FULL_H;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const targetW = Math.round(logicalW * dpr);
    const targetH = Math.round(logicalH * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    renderBilliardsScene(ctx, {
      balls: g.balls,
      aimAngle: g.aimAngle,
      powerRatio: g.powerRatio,
      isCharging: g.isCharging,
      strikeProgress: g.striking ? g.strikeProgress : 0,
      canShoot: !g.moving && !g.victory && !g.balls[0].pocketed,
      portrait: g.portrait,
    });
    ctx.restore();
    g.needsRender = false;
  }, []);

  // Core animation loop — automatically pauses when idle or tab is hidden
  const startLoop = useCallback(() => {
    const g = gameRef.current;
    if (g.rafId !== null) return;
    g.lastFrameTime = performance.now();

    const tick = (now) => {
      if (document.hidden) {
        g.rafId = null;
        return;
      }

      const rawDt = Math.min(0.05, (now - g.lastFrameTime) / 1000);
      g.lastFrameTime = now;

      // 1. Animate cue forward to physically contact cue ball before applying impulse
      if (g.striking) {
        const elapsed = now - g.strikeStart;
        const t = Math.min(1, elapsed / STRIKE_DURATION_MS);
        // Ease-in cubic for crisp cue acceleration into contact
        g.strikeProgress = t * t * t;
        g.needsRender = true;

        if (t >= 1) {
          g.striking = false;
          g.strikeProgress = 0;
          const fired = applyShot(g.balls, g.aimAngle, g.strikePower);
          g.powerRatio = 0;
          g.strikePower = 0;
          setPowerPercent(0);

          if (fired) {
            audioRef.current?.playCueHit(g.strikePower || 0.5);
            g.shots += 1;
            g.moving = true;
            setShots(g.shots);
            setIsMoving(true);
            setStatusMessage("Balls in motion...");
          }
        }
      }

      // 2. Fixed-timestep physics simulation
      if (g.moving) {
        g.accumulator += rawDt;
        while (g.accumulator >= FIXED_DT) {
          stepPhysics(g.balls, FIXED_DT, {
            onBallCollision: (speed) => audioRef.current?.playBallCollision(speed),
            onCushionHit: (speed) => audioRef.current?.playCushionHit(speed),
            onPocket: (ball) => {
              audioRef.current?.playPocketDrop();
              if (ball.id === 0) {
                g.scratchPending = true;
              } else {
                const count = g.balls.filter((b) => b.id > 0 && b.pocketed).length;
                g.pocketedCount = count;
                setPocketedCount(count);
              }
            },
          });
          g.accumulator -= FIXED_DT;
        }
        g.needsRender = true;

        if (!areBallsMoving(g.balls)) {
          g.moving = false;
          g.accumulator = 0;
          setIsMoving(false);

          if (g.scratchPending) {
            respawnCueBall(g.balls);
            g.scratchPending = false;
            setStatusMessage("Scratch — Cue ball respawned");
          } else {
            setStatusMessage("Drag table to aim · Pull power bar to shoot");
          }

          if (g.pocketedCount >= 15 && !g.victory) {
            g.victory = true;
            setIsVictory(true);
            audioRef.current?.playVictory();

            const prevBest = readBestScore();
            if (prevBest === null || g.shots < prevBest) {
              saveBestScore(g.shots);
              setBestScore(g.shots);
              setIsNewBest(true);
            } else {
              setIsNewBest(false);
            }
          }
        }
      }

      if (g.needsRender) {
        drawFrame();
      }

      if (g.moving || g.striking || g.isCharging || g.needsRender) {
        g.rafId = requestAnimationFrame(tick);
      } else {
        g.rafId = null;
      }
    };

    g.rafId = requestAnimationFrame(tick);
  }, [drawFrame]);

  // Keep orientation & resize synced
  useEffect(() => {
    const game = gameRef.current;
    const updateOrientation = () => {
      const isPort = window.innerHeight > window.innerWidth && window.innerWidth < 820;
      game.portrait = isPort;
      game.needsRender = true;
      setPortrait(isPort);
      drawFrame();
    };

    updateOrientation();
    window.addEventListener("resize", updateOrientation);
    window.addEventListener("orientationchange", updateOrientation);

    const handleVisibility = () => {
      if (
        !document.hidden &&
        (game.moving || game.striking || game.needsRender)
      ) {
        startLoop();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.removeEventListener("resize", updateOrientation);
      window.removeEventListener("orientationchange", updateOrientation);
      document.removeEventListener("visibilitychange", handleVisibility);
      if (game.rafId !== null) {
        cancelAnimationFrame(game.rafId);
        game.rafId = null;
      }
    };
  }, [drawFrame, startLoop]);

  // Track fullscreen changes
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
      gameRef.current.needsRender = true;
      drawFrame();
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, [drawFrame]);

  // ----- 1. Independent Table Aiming (never shoots on release) -----
  const handleTablePointerDown = (e) => {
    const g = gameRef.current;
    if (g.moving || g.striking || g.victory || g.balls[0].pocketed) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture?.(e.pointerId);

    const rect = canvas.getBoundingClientRect();
    const pt = clientToTableCoords(e.clientX, e.clientY, rect, g.portrait);
    const cue = g.balls[0];

    g.aimDrag = {
      pointerId: e.pointerId,
      lastAngle: Math.atan2(pt.y - cue.y, pt.x - cue.x),
    };
  };

  const handleTablePointerMove = (e) => {
    const g = gameRef.current;
    if (!g.aimDrag || g.aimDrag.pointerId !== e.pointerId) return;
    if (g.moving || g.striking || g.victory) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const pt = clientToTableCoords(e.clientX, e.clientY, rect, g.portrait);
    const cue = g.balls[0];

    const dx = pt.x - cue.x;
    const dy = pt.y - cue.y;
    if (Math.hypot(dx, dy) < 8) return;

    const currentAngle = Math.atan2(dy, dx);
    const delta = normalizeAngle(currentAngle - g.aimDrag.lastAngle);
    g.aimAngle = normalizeAngle(g.aimAngle + delta);
    g.aimDrag.lastAngle = currentAngle;
    g.needsRender = true;
    drawFrame();
  };

  const handleTablePointerEnd = (e) => {
    const g = gameRef.current;
    if (!g.aimDrag || g.aimDrag.pointerId !== e.pointerId) return;
    canvasRef.current?.releasePointerCapture?.(e.pointerId);
    g.aimDrag = null;
    // Releasing after aiming NEVER triggers a shot; aiming angle is preserved
  };

  // ----- 2. Vertical Pull-to-Shoot Power Bar -----
  const handlePowerPointerDown = (e) => {
    const g = gameRef.current;
    if (g.moving || g.striking || g.victory || g.balls[0].pocketed) return;

    const track = powerTrackRef.current;
    if (!track) return;
    track.setPointerCapture?.(e.pointerId);

    const rect = track.getBoundingClientRect();
    const maxPull = Math.max(100, rect.height - 54);

    g.powerDrag = {
      pointerId: e.pointerId,
      startY: e.clientY,
      maxPull,
    };
    g.isCharging = true;
    g.powerRatio = 0;
    g.needsRender = true;
    setPowerPercent(0);
    setStatusMessage("Pull down to set power · Release to shoot");
    startLoop();
  };

  const handlePowerPointerMove = (e) => {
    const g = gameRef.current;
    if (!g.powerDrag || g.powerDrag.pointerId !== e.pointerId) return;

    const dy = Math.max(0, e.clientY - g.powerDrag.startY);
    const ratio = Math.min(1, dy / g.powerDrag.maxPull);
    g.powerRatio = ratio;
    g.needsRender = true;
    setPowerPercent(Math.round(ratio * 100));
    startLoop();
  };

  const cancelPowerDrag = (e) => {
    const g = gameRef.current;
    if (!g.powerDrag || g.powerDrag.pointerId !== e.pointerId) return;

    powerTrackRef.current?.releasePointerCapture?.(e.pointerId);
    g.powerDrag = null;
    g.isCharging = false;
    g.powerRatio = 0;
    g.needsRender = true;
    setPowerPercent(0);
    setStatusMessage("Shot cancelled · Drag table to aim");
    drawFrame();
  };

  const handlePowerPointerUp = (e) => {
    const g = gameRef.current;
    if (!g.powerDrag || g.powerDrag.pointerId !== e.pointerId) return;

    powerTrackRef.current?.releasePointerCapture?.(e.pointerId);
    const power = g.powerRatio;
    g.powerDrag = null;
    g.isCharging = false;

    if (power >= MIN_POWER_THRESHOLD && !g.moving && !g.victory && !g.balls[0].pocketed) {
      // Begin forward cue strike animation; impulse applies on physical contact
      g.striking = true;
      g.strikeProgress = 0;
      g.strikePower = power;
      g.strikeStart = performance.now();
      g.needsRender = true;
      startLoop();
    } else {
      g.powerRatio = 0;
      g.needsRender = true;
      setPowerPercent(0);
      setStatusMessage("Drag table to aim · Pull power bar to shoot");
      drawFrame();
    }
  };

  const handleRestart = () => {
    const g = gameRef.current;
    g.balls = createInitialBalls();
    g.aimAngle = 0;
    g.powerRatio = 0;
    g.isCharging = false;
    g.striking = false;
    g.strikeProgress = 0;
    g.strikePower = 0;
    g.aimDrag = null;
    g.powerDrag = null;
    g.moving = false;
    g.scratchPending = false;
    g.victory = false;
    g.shots = 0;
    g.pocketedCount = 0;
    g.accumulator = 0;
    g.needsRender = true;

    setPocketedCount(0);
    setShots(0);
    setPowerPercent(0);
    setIsVictory(false);
    setIsNewBest(false);
    setIsMoving(false);
    setStatusMessage("Drag table to aim · Pull power bar to shoot");
    drawFrame();
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await pageRef.current?.requestFullscreen?.();
      } else {
        await document.exitFullscreen?.();
      }
    } catch {
      // Fullscreen may be unsupported on some mobile browsers
    }
  };

  const powerZone =
    powerPercent >= 78 ? "high" : powerPercent >= 48 ? "mid" : "low";
  const powerBarDisabled = isMoving || isVictory;

  return (
    <div
      ref={pageRef}
      className={`billiards-page ${portrait ? "is-portrait" : "is-landscape"} ${
        isFullscreen ? "is-fullscreen" : ""
      }`}
    >
      {/* Top Compact Header */}
      <header className="billiards-header">
        <div className="billiards-header__left">
          <Link to="/" className="billiards-btn billiards-btn--ghost">
            ← Menu
          </Link>
          <div className="billiards-brand">
            <span className="billiards-brand__title">BLACK BALL</span>
            <span className="billiards-brand__sub">BILLIARDS LOUNGE</span>
          </div>
        </div>

        <div className="billiards-stats" aria-label="Game statistics">
          <div className="billiards-stat">
            <span className="billiards-stat__label">Pocketed</span>
            <strong className="billiards-stat__value">{pocketedCount}/15</strong>
          </div>
          <div className="billiards-stat">
            <span className="billiards-stat__label">Shots</span>
            <strong className="billiards-stat__value">{shots}</strong>
          </div>
          <div className="billiards-stat">
            <span className="billiards-stat__label">Best</span>
            <strong className="billiards-stat__value">
              {bestScore !== null ? bestScore : "—"}
            </strong>
          </div>
        </div>

        <div className="billiards-actions">
          <button
            type="button"
            className="billiards-btn"
            onClick={() =>
              setPowerSide((prev) => (prev === "left" ? "right" : "left"))
            }
            title="Switch power bar side (left/right-handed)"
          >
            Bar: {powerSide === "left" ? "L" : "R"}
          </button>
          <button
            type="button"
            className={`billiards-btn ${soundEnabled ? "is-active" : ""}`}
            onClick={() => setSoundEnabled((prev) => !prev)}
            aria-pressed={soundEnabled}
            title={soundEnabled ? "Mute sound" : "Enable sound"}
          >
            {soundEnabled ? "Sound On" : "Sound Off"}
          </button>
          <button
            type="button"
            className="billiards-btn"
            onClick={toggleFullscreen}
            title="Toggle fullscreen"
          >
            {isFullscreen ? "Exit Full" : "Fullscreen"}
          </button>
          <button
            type="button"
            className="billiards-btn"
            onClick={handleRestart}
            title="Restart game"
          >
            Restart
          </button>
        </div>
      </header>

      {/* Main Play Area: Vertical Power Bar + Billiard Table */}
      <main className="billiards-stage">
        <div
          className={`billiards-play-area ${
            powerSide === "right" ? "is-power-right" : "is-power-left"
          }`}
        >
          {/* Dedicated Vertical Pull-to-Shoot Power Bar */}
          <aside
            className={`billiards-power-bar ${
              powerBarDisabled ? "is-disabled" : ""
            } zone-${powerZone}`}
            aria-label="Shot power control"
          >
            <span className="billiards-power-readout">{powerPercent}%</span>
            <div
              ref={powerTrackRef}
              className="billiards-power-track"
              onPointerDown={handlePowerPointerDown}
              onPointerMove={handlePowerPointerMove}
              onPointerUp={handlePowerPointerUp}
              onPointerCancel={cancelPowerDrag}
              role="slider"
              aria-label="Pull down to set shot power and release to shoot"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={powerPercent}
              aria-disabled={powerBarDisabled}
            >
              <div
                className="billiards-power-fill"
                style={{ height: `${powerPercent}%` }}
              />
              <div
                className="billiards-power-handle"
                style={{ top: `calc(${powerPercent}% * 0.78)` }}
              >
                <span className="billiards-power-cue-tip" />
                <span className="billiards-power-cue-ferrule" />
                <span className="billiards-power-cue-shaft" />
                <span className="billiards-power-cue-grip" />
              </div>
            </div>
            <span className="billiards-power-caption">PULL</span>
          </aside>

          {/* Billiard Table Canvas */}
          <div className="billiards-canvas-wrap">
            <canvas
              ref={canvasRef}
              className="billiards-canvas"
              onPointerDown={handleTablePointerDown}
              onPointerMove={handleTablePointerMove}
              onPointerUp={handleTablePointerEnd}
              onPointerCancel={handleTablePointerEnd}
              aria-label="Black Ball Billiards Table"
            />
          </div>
        </div>

        {/* Clean Centered Status Message */}
        <p className="billiards-status" role="status" aria-live="polite">
          {statusMessage}
        </p>
      </main>

      {/* Subtle ELYX Credit */}
      <footer className="billiards-footer">
        <span>Digital menu by </span>
        <a
          href="https://elyx.work"
          target="_blank"
          rel="noopener noreferrer"
          className="billiards-footer__link"
        >
          ELYX
        </a>
      </footer>

      {/* Victory Modal */}
      {isVictory && (
        <div className="billiards-victory-overlay" role="dialog" aria-modal="true">
          <div className="billiards-victory-card">
            <p className="billiards-victory-eyebrow">TABLE CLEARED</p>
            <h2 className="billiards-victory-title">Victory</h2>
            {isNewBest && (
              <span className="billiards-victory-badge">New Personal Best</span>
            )}
            <p className="billiards-victory-summary">
              All 15 balls pocketed in <strong>{shots}</strong> shots.
            </p>
            {bestScore !== null && (
              <p className="billiards-victory-best">
                Personal Best: <strong>{bestScore}</strong> shots
              </p>
            )}
            <div className="billiards-victory-actions">
              <button
                type="button"
                className="billiards-btn billiards-btn--primary"
                onClick={handleRestart}
              >
                Play Again
              </button>
              <Link to="/" className="billiards-btn billiards-btn--ghost">
                Back to Menu
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
