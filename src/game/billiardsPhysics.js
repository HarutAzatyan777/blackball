// Lightweight, deterministic 2D pool physics engine with fixed-timestep substeps

export const TABLE_W = 1000;
export const TABLE_H = 500;
export const BALL_RADIUS = 16;

export const MAX_SHOT_SPEED = 1450;
export const MIN_SHOT_SPEED = 110;
export const STOP_SPEED = 5.5;

export const BALL_RESTITUTION = 0.94;
export const CUSHION_RESTITUTION = 0.82;
export const FRICTION_DECEL = 0.989; // per 1/120s step
export const LINEAR_DRAG = 18; // px/s^2 rolling resistance
export const SLIDE_TO_ROLL_RATE = 14; // rad/s blend from initial slide into pure roll

export const FIXED_DT = 1 / 120;
export const SUBSTEPS = 4;

export const POCKETS = [
  { id: "tl", x: 6, y: 6, r: 30 },
  { id: "tm", x: TABLE_W / 2, y: -4, r: 27 },
  { id: "tr", x: TABLE_W - 6, y: 6, r: 30 },
  { id: "bl", x: 6, y: TABLE_H - 6, r: 30 },
  { id: "bm", x: TABLE_W / 2, y: TABLE_H + 4, r: 27 },
  { id: "br", x: TABLE_W - 6, y: TABLE_H - 6, r: 30 },
];

export const BALL_STYLES = {
  0: { color: "#f6f4ee", stripe: false },
  1: { color: "#e5b822", stripe: false },
  2: { color: "#1d56a5", stripe: false },
  3: { color: "#c92b2b", stripe: false },
  4: { color: "#5e2b8c", stripe: false },
  5: { color: "#dc641e", stripe: false },
  6: { color: "#146c43", stripe: false },
  7: { color: "#7c1d26", stripe: false },
  8: { color: "#121414", stripe: false },
  9: { color: "#e5b822", stripe: true },
  10: { color: "#1d56a5", stripe: true },
  11: { color: "#c92b2b", stripe: true },
  12: { color: "#5e2b8c", stripe: true },
  13: { color: "#dc641e", stripe: true },
  14: { color: "#146c43", stripe: true },
  15: { color: "#7c1d26", stripe: true },
};

// Authentic 15-ball rack order (row by row, 8-ball in center, solid & stripe on corners)
const RACK_ORDER = [
  [1],
  [9, 2],
  [3, 8, 10],
  [11, 4, 12, 5],
  [6, 13, 7, 14, 15],
];

// Rotate a 3D unit vector by small rolling angles (rx = roll along X, ry = roll along Y, rz = spin around Z)
function rotateVec3(v, rx, ry, rz) {
  let { x, y, z } = v;

  // Roll along X (rotation around +Y axis: +x moves top +z toward +x)
  if (rx !== 0) {
    const c = Math.cos(rx);
    const s = Math.sin(rx);
    const nx = x * c + z * s;
    const nz = -x * s + z * c;
    x = nx;
    z = nz;
  }

  // Roll along Y (rotation around -X axis: +y moves top +z toward +y)
  if (ry !== 0) {
    const c = Math.cos(ry);
    const s = Math.sin(ry);
    const ny = y * c + z * s;
    const nz = -y * s + z * c;
    y = ny;
    z = nz;
  }

  // Spin around Z axis (side english)
  if (rz !== 0) {
    const c = Math.cos(rz);
    const s = Math.sin(rz);
    const nx = x * c - y * s;
    const ny = x * s + y * c;
    x = nx;
    y = ny;
  }

  return { x, y, z };
}

function normalizeVec3(v) {
  const len = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

export function createBall(id, x, y) {
  const style = BALL_STYLES[id] || BALL_STYLES[0];
  return {
    id,
    x,
    y,
    vx: 0,
    vy: 0,
    pocketed: false,
    color: style.color,
    stripe: style.stripe,
    // Rotational state
    angularVelX: 0, // rolling rad/s along X
    angularVelY: 0, // rolling rad/s along Y
    spinZ: 0, // subtle Z-axis english rad/s
    rotation: 0, // cumulative roll distance (rad)
    // 3D orientation basis for realistic spherical rolling
    pole: { x: 0, y: 0, z: 1 }, // points to number patch center (initially facing up)
    up: { x: 0, y: -1, z: 0 }, // points to top of numeral
  };
}

export function createInitialBalls() {
  const balls = [];
  // Cue ball on the baulk/head spot
  balls.push(createBall(0, 250, TABLE_H / 2));

  // Triangle rack centered at foot spot
  const apexX = 715;
  const apexY = TABLE_H / 2;
  const spacing = BALL_RADIUS * 2 + 0.6;
  const rowDx = spacing * Math.cos(Math.PI / 6);

  RACK_ORDER.forEach((row, rowIdx) => {
    const x = apexX + rowIdx * rowDx;
    const startY = apexY - ((row.length - 1) * spacing) / 2;
    row.forEach((ballId, colIdx) => {
      const y = startY + colIdx * spacing;
      balls.push(createBall(ballId, x, y));
    });
  });

  return balls;
}

export function areBallsMoving(balls) {
  for (let i = 0; i < balls.length; i++) {
    const b = balls[i];
    if (!b.pocketed && (b.vx !== 0 || b.vy !== 0)) {
      return true;
    }
  }
  return false;
}

export function applyShot(balls, angle, powerRatio) {
  const cue = balls[0];
  if (!cue || cue.pocketed) return false;
  const clamped = Math.max(0.05, Math.min(1, powerRatio));
  const speed = MIN_SHOT_SPEED + (MAX_SHOT_SPEED - MIN_SHOT_SPEED) * (clamped * clamped * 0.55 + clamped * 0.45);
  cue.vx = Math.cos(angle) * speed;
  cue.vy = Math.sin(angle) * speed;
  // Brief initial sliding phase immediately after cue contact before cloth grip blends into pure roll
  cue.angularVelX = (cue.vx / BALL_RADIUS) * 0.18;
  cue.angularVelY = (cue.vy / BALL_RADIUS) * 0.18;
  cue.spinZ = 0;
  return true;
}

export function respawnCueBall(balls) {
  const cue = balls[0];
  if (!cue) return;

  const isFree = (cx, cy) => {
    if (
      cx < BALL_RADIUS + 8 ||
      cx > TABLE_W - BALL_RADIUS - 8 ||
      cy < BALL_RADIUS + 8 ||
      cy > TABLE_H - BALL_RADIUS - 8
    ) {
      return false;
    }
    for (let i = 1; i < balls.length; i++) {
      const other = balls[i];
      if (other.pocketed) continue;
      const dx = other.x - cx;
      const dy = other.y - cy;
      if (dx * dx + dy * dy < (BALL_RADIUS * 2 + 4) ** 2) {
        return false;
      }
    }
    return true;
  };

  let targetX = 250;
  let targetY = TABLE_H / 2;

  if (!isFree(targetX, targetY)) {
    // Spiral search outward for a safe non-overlapping spot
    let found = false;
    for (let radius = 20; radius <= 320 && !found; radius += 18) {
      for (let step = 0; step < 16; step++) {
        const theta = (step / 16) * Math.PI * 2;
        const cx = 250 + Math.cos(theta) * radius;
        const cy = TABLE_H / 2 + Math.sin(theta) * radius;
        if (isFree(cx, cy)) {
          targetX = cx;
          targetY = cy;
          found = true;
          break;
        }
      }
    }
  }

  cue.x = targetX;
  cue.y = targetY;
  cue.vx = 0;
  cue.vy = 0;
  cue.angularVelX = 0;
  cue.angularVelY = 0;
  cue.spinZ = 0;
  cue.pocketed = false;
}

function isNearPocketMouth(x, y) {
  for (let i = 0; i < POCKETS.length; i++) {
    const p = POCKETS[i];
    const dx = x - p.x;
    const dy = y - p.y;
    if (dx * dx + dy * dy < (p.r + BALL_RADIUS * 0.45) ** 2) {
      return true;
    }
  }
  return false;
}

/**
 * Advances physics by one fixed step (dt) using internal substeps to prevent tunneling.
 * Optional callbacks: { onBallCollision(speed), onCushionHit(speed), onPocket(ball) }
 */
export function stepPhysics(balls, dt = FIXED_DT, callbacks = {}) {
  const subDt = dt / SUBSTEPS;
  const minDist = BALL_RADIUS * 2;
  const minDistSq = minDist * minDist;

  for (let step = 0; step < SUBSTEPS; step++) {
    // 1. Integrate positions & check pockets / cushions
    for (let i = 0; i < balls.length; i++) {
      const b = balls[i];
      if (b.pocketed) continue;

      if (b.vx === 0 && b.vy === 0) continue;

      const dxMove = b.vx * subDt;
      const dyMove = b.vy * subDt;
      b.x += dxMove;
      b.y += dyMove;

      // Slide-to-roll blending: smoothly transition angular velocity toward pure rolling (v / R)
      const targetWx = b.vx / BALL_RADIUS;
      const targetWy = b.vy / BALL_RADIUS;
      const blend = Math.min(1, SLIDE_TO_ROLL_RATE * subDt);
      b.angularVelX += (targetWx - b.angularVelX) * blend;
      b.angularVelY += (targetWy - b.angularVelY) * blend;
      b.spinZ *= Math.max(0, 1 - 3.5 * subDt);

      // Integrate 3D spherical orientation
      const rx = b.angularVelX * subDt;
      const ry = b.angularVelY * subDt;
      const rz = b.spinZ * subDt;
      b.rotation += Math.hypot(rx, ry);

      b.pole = normalizeVec3(rotateVec3(b.pole, rx, ry, rz));
      const rawUp = rotateVec3(b.up, rx, ry, rz);
      // Re-orthogonalize up against pole to prevent any numerical drift
      const dotPU = rawUp.x * b.pole.x + rawUp.y * b.pole.y + rawUp.z * b.pole.z;
      b.up = normalizeVec3({
        x: rawUp.x - dotPU * b.pole.x,
        y: rawUp.y - dotPU * b.pole.y,
        z: rawUp.z - dotPU * b.pole.z,
      });

      // Pocket detection
      let sunk = false;
      for (let pIdx = 0; pIdx < POCKETS.length; pIdx++) {
        const p = POCKETS[pIdx];
        const pdx = b.x - p.x;
        const pdy = b.y - p.y;
        if (pdx * pdx + pdy * pdy <= p.r * p.r) {
          b.pocketed = true;
          b.vx = 0;
          b.vy = 0;
          sunk = true;
          if (callbacks.onPocket) callbacks.onPocket(b);
          break;
        }
      }
      if (sunk) continue;

      // Cushion rebounds (skip rail clamp if entering a pocket mouth)
      if (!isNearPocketMouth(b.x, b.y)) {
        let hitCushion = false;
        let impactSpeed = 0;

        if (b.x < BALL_RADIUS) {
          b.x = BALL_RADIUS;
          impactSpeed = Math.abs(b.vx);
          b.vx = Math.abs(b.vx) * CUSHION_RESTITUTION;
          hitCushion = true;
        } else if (b.x > TABLE_W - BALL_RADIUS) {
          b.x = TABLE_W - BALL_RADIUS;
          impactSpeed = Math.abs(b.vx);
          b.vx = -Math.abs(b.vx) * CUSHION_RESTITUTION;
          hitCushion = true;
        }

        if (b.y < BALL_RADIUS) {
          b.y = BALL_RADIUS;
          impactSpeed = Math.max(impactSpeed, Math.abs(b.vy));
          b.vy = Math.abs(b.vy) * CUSHION_RESTITUTION;
          hitCushion = true;
        } else if (b.y > TABLE_H - BALL_RADIUS) {
          b.y = TABLE_H - BALL_RADIUS;
          impactSpeed = Math.max(impactSpeed, Math.abs(b.vy));
          b.vy = -Math.abs(b.vy) * CUSHION_RESTITUTION;
          hitCushion = true;
        }

        if (hitCushion) {
          // Cushion impact damps spin and nudges angular velocity toward new direction
          b.angularVelX *= 0.74;
          b.angularVelY *= 0.74;
          b.spinZ *= 0.6;
          if (callbacks.onCushionHit) {
            callbacks.onCushionHit(impactSpeed);
          }
        }
      }
    }

    // 2. Ball-to-ball collisions
    for (let i = 0; i < balls.length; i++) {
      const a = balls[i];
      if (a.pocketed) continue;

      for (let j = i + 1; j < balls.length; j++) {
        const b = balls[j];
        if (b.pocketed) continue;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distSq = dx * dx + dy * dy;

        if (distSq < minDistSq && distSq > 1e-8) {
          const dist = Math.sqrt(distSq);
          const nx = dx / dist;
          const ny = dy / dist;

          // Positional separation (prevent overlap)
          const overlap = (minDist - dist) * 0.505;
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;

          // Relative velocity along normal
          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const velAlongNormal = rvx * nx + rvy * ny;

          if (velAlongNormal < 0) {
            const impulse = (-(1 + BALL_RESTITUTION) * velAlongNormal) / 2;
            const ix = impulse * nx;
            const iy = impulse * ny;

            a.vx -= ix;
            a.vy -= iy;
            b.vx += ix;
            b.vy += iy;

            // Subtle spin transfer & sliding response on ball-to-ball impact
            const tangSpeed = rvx * -ny + rvy * nx;
            a.angularVelX *= 0.88;
            a.angularVelY *= 0.88;
            b.angularVelX = (b.vx / BALL_RADIUS) * 0.28;
            b.angularVelY = (b.vy / BALL_RADIUS) * 0.28;
            a.spinZ += (tangSpeed / BALL_RADIUS) * 0.04;
            b.spinZ -= (tangSpeed / BALL_RADIUS) * 0.04;

            if (callbacks.onBallCollision) {
              callbacks.onBallCollision(Math.abs(velAlongNormal));
            }
          }
        }
      }
    }
  }

  // 3. Apply cloth friction once per fixed step
  const damp = Math.pow(FRICTION_DECEL, dt / FIXED_DT);
  for (let i = 0; i < balls.length; i++) {
    const b = balls[i];
    if (b.pocketed) continue;
    if (b.vx === 0 && b.vy === 0) continue;

    b.vx *= damp;
    b.vy *= damp;

    const speed = Math.hypot(b.vx, b.vy);
    const reduced = Math.max(0, speed - LINEAR_DRAG * dt);
    if (reduced < STOP_SPEED) {
      b.vx = 0;
      b.vy = 0;
      b.angularVelX = 0;
      b.angularVelY = 0;
      b.spinZ = 0;
    } else if (speed > 0) {
      const scale = reduced / speed;
      b.vx *= scale;
      b.vy *= scale;
    }
  }
}

/**
 * Computes the dotted aiming trajectory from the cue ball to the first ball or cushion hit.
 */
export function computeAimGuide(balls, aimAngle) {
  const cue = balls[0];
  if (!cue || cue.pocketed) return null;

  const dx = Math.cos(aimAngle);
  const dy = Math.sin(aimAngle);

  // Distance to cushions
  let minT = Infinity;
  let hitType = "cushion";
  let hitCushionAxis = null; // 'x' | 'y'
  let hitBall = null;

  if (dx > 1e-6) {
    const t = (TABLE_W - BALL_RADIUS - cue.x) / dx;
    if (t > 0 && t < minT) {
      minT = t;
      hitCushionAxis = "x";
    }
  } else if (dx < -1e-6) {
    const t = (BALL_RADIUS - cue.x) / dx;
    if (t > 0 && t < minT) {
      minT = t;
      hitCushionAxis = "x";
    }
  }

  if (dy > 1e-6) {
    const t = (TABLE_H - BALL_RADIUS - cue.y) / dy;
    if (t > 0 && t < minT) {
      minT = t;
      hitCushionAxis = "y";
    }
  } else if (dy < -1e-6) {
    const t = (BALL_RADIUS - cue.y) / dy;
    if (t > 0 && t < minT) {
      minT = t;
      hitCushionAxis = "y";
    }
  }

  // Swept circle-circle intersection against object balls
  const combinedR = BALL_RADIUS * 2;
  const combinedRSq = combinedR * combinedR;

  for (let i = 1; i < balls.length; i++) {
    const target = balls[i];
    if (target.pocketed) continue;

    const ocx = target.x - cue.x;
    const ocy = target.y - cue.y;
    const proj = ocx * dx + ocy * dy;
    if (proj <= 0) continue;

    const perpSq = ocx * ocx + ocy * ocy - proj * proj;
    if (perpSq >= combinedRSq) continue;

    const thc = Math.sqrt(combinedRSq - perpSq);
    const t = proj - thc;
    if (t > 0 && t < minT) {
      minT = t;
      hitType = "ball";
      hitBall = target;
    }
  }

  if (!Number.isFinite(minT)) return null;

  const ghostX = cue.x + dx * minT;
  const ghostY = cue.y + dy * minT;

  let targetDir = null;
  let cueDeflectDir = null;

  if (hitType === "ball" && hitBall) {
    const tx = hitBall.x - ghostX;
    const ty = hitBall.y - ghostY;
    const tLen = Math.hypot(tx, ty) || 1;
    const nx = tx / tLen;
    const ny = ty / tLen;
    targetDir = {
      x: hitBall.x,
      y: hitBall.y,
      dx: nx,
      dy: ny,
    };

    // Post-impact cue ball deflection (tangent component perpendicular to impact normal)
    const dot = dx * nx + dy * ny;
    const tanX = dx - dot * nx;
    const tanY = dy - dot * ny;
    const tanLen = Math.hypot(tanX, tanY);
    if (tanLen > 0.08) {
      cueDeflectDir = {
        x: ghostX,
        y: ghostY,
        dx: tanX / tanLen,
        dy: tanY / tanLen,
        strength: Math.min(1, tanLen),
      };
    }
  } else if (hitType === "cushion" && hitCushionAxis) {
    cueDeflectDir = {
      x: ghostX,
      y: ghostY,
      dx: hitCushionAxis === "x" ? -dx : dx,
      dy: hitCushionAxis === "y" ? -dy : dy,
      strength: 0.75,
    };
  }

  return {
    startX: cue.x,
    startY: cue.y,
    ghostX,
    ghostY,
    hitType,
    targetDir,
    cueDeflectDir,
  };
}
