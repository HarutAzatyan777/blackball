import {
  TABLE_W,
  TABLE_H,
  BALL_RADIUS,
  POCKETS,
  computeAimGuide,
} from "./billiardsPhysics";

export const RAIL_SIZE = 44;
export const FULL_W = TABLE_W + RAIL_SIZE * 2;
export const FULL_H = TABLE_H + RAIL_SIZE * 2;

/**
 * Converts client pointer coordinates to logical table coordinates (0..TABLE_W, 0..TABLE_H).
 * In portrait mode, the table is rotated 90deg counter-clockwise so the cue ball sits at the bottom
 * and the rack sits at the top.
 */
export function clientToTableCoords(clientX, clientY, rect, portrait) {
  const relX = (clientX - rect.left) / rect.width;
  const relY = (clientY - rect.top) / rect.height;

  if (!portrait) {
    const fullX = relX * FULL_W;
    const fullY = relY * FULL_H;
    return {
      x: fullX - RAIL_SIZE,
      y: fullY - RAIL_SIZE,
    };
  }

  // Portrait: canvas width = FULL_H, canvas height = FULL_W
  // Transform used during render: translate(0, FULL_W) then rotate(-PI/2)
  // Inverse: tableFullX = FULL_W - canvasY, tableFullY = canvasX
  const canvasX = relX * FULL_H;
  const canvasY = relY * FULL_W;
  const fullX = FULL_W - canvasY;
  const fullY = canvasX;
  return {
    x: fullX - RAIL_SIZE,
    y: fullY - RAIL_SIZE,
  };
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawTable(ctx) {
  // 1. Outer dark walnut wooden frame
  const woodGrad = ctx.createLinearGradient(0, 0, FULL_W, FULL_H);
  woodGrad.addColorStop(0, "#2d1d14");
  woodGrad.addColorStop(0.3, "#3c261a");
  woodGrad.addColorStop(0.55, "#23150e");
  woodGrad.addColorStop(0.8, "#382318");
  woodGrad.addColorStop(1, "#1c110b");

  drawRoundedRect(ctx, 0, 0, FULL_W, FULL_H, 24);
  ctx.fillStyle = woodGrad;
  ctx.fill();

  // Subtle metallic outer rim highlight
  ctx.strokeStyle = "rgba(255, 232, 198, 0.14)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Inner rail bevel
  drawRoundedRect(
    ctx,
    RAIL_SIZE - 8,
    RAIL_SIZE - 8,
    TABLE_W + 16,
    TABLE_H + 16,
    10
  );
  ctx.fillStyle = "#0b2e21";
  ctx.fill();

  // 2. Emerald baize felt surface
  ctx.save();
  ctx.translate(RAIL_SIZE, RAIL_SIZE);

  const feltGrad = ctx.createRadialGradient(
    TABLE_W * 0.5,
    TABLE_H * 0.5,
    40,
    TABLE_W * 0.5,
    TABLE_H * 0.5,
    TABLE_W * 0.62
  );
  feltGrad.addColorStop(0, "#156347");
  feltGrad.addColorStop(0.58, "#0f4c36");
  feltGrad.addColorStop(1, "#0a3324");

  ctx.fillStyle = feltGrad;
  ctx.fillRect(0, 0, TABLE_W, TABLE_H);

  // Subtle cushion shadow around felt edges
  const topShadow = ctx.createLinearGradient(0, 0, 0, 18);
  topShadow.addColorStop(0, "rgba(0, 0, 0, 0.45)");
  topShadow.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = topShadow;
  ctx.fillRect(0, 0, TABLE_W, 18);

  const bottomShadow = ctx.createLinearGradient(0, TABLE_H, 0, TABLE_H - 18);
  bottomShadow.addColorStop(0, "rgba(0, 0, 0, 0.45)");
  bottomShadow.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = bottomShadow;
  ctx.fillRect(0, TABLE_H - 18, TABLE_W, 18);

  const leftShadow = ctx.createLinearGradient(0, 0, 18, 0);
  leftShadow.addColorStop(0, "rgba(0, 0, 0, 0.45)");
  leftShadow.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = leftShadow;
  ctx.fillRect(0, 0, 18, TABLE_H);

  const rightShadow = ctx.createLinearGradient(TABLE_W, 0, TABLE_W - 18, 0);
  rightShadow.addColorStop(0, "rgba(0, 0, 0, 0.45)");
  rightShadow.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = rightShadow;
  ctx.fillRect(TABLE_W - 18, 0, 18, TABLE_H);

  // Baulk / head string line
  ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(250, 0);
  ctx.lineTo(250, TABLE_H);
  ctx.stroke();

  // Head spot & foot spot
  ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
  ctx.beginPath();
  ctx.arc(250, TABLE_H / 2, 3.5, 0, Math.PI * 2);
  ctx.arc(715, TABLE_H / 2, 3.5, 0, Math.PI * 2);
  ctx.fill();

  // Subtle etched Black Ball watermark in center
  ctx.save();
  ctx.fillStyle = "rgba(255, 255, 255, 0.045)";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = '600 28px "Inter", sans-serif';
  ctx.fillText("BLACK BALL", TABLE_W / 2, TABLE_H / 2 - 6);
  ctx.font = '500 11px "Inter", sans-serif';
  ctx.fillText("POOL BILLIARD BAR", TABLE_W / 2, TABLE_H / 2 + 16);
  ctx.restore();

  // 3. Six recessed pockets
  POCKETS.forEach((p) => {
    // Pocket rim casting
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r + 5, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(18, 12, 8, 0.85)";
    ctx.fill();

    // Deep pocket hole
    const pocketGrad = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, p.r);
    pocketGrad.addColorStop(0, "#020303");
    pocketGrad.addColorStop(0.75, "#070909");
    pocketGrad.addColorStop(1, "#181d1b");
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fillStyle = pocketGrad;
    ctx.fill();
  });

  ctx.restore();

  // 4. Rail diamond sights (subtle ivory/brass inlays)
  ctx.fillStyle = "rgba(232, 212, 174, 0.55)";
  const hSights = [0.125, 0.25, 0.375, 0.625, 0.75, 0.875];
  hSights.forEach((f) => {
    const sx = RAIL_SIZE + TABLE_W * f;
    drawDiamond(ctx, sx, RAIL_SIZE * 0.45, 4);
    drawDiamond(ctx, sx, FULL_H - RAIL_SIZE * 0.45, 4);
  });
  const vSights = [0.25, 0.5, 0.75];
  vSights.forEach((f) => {
    const sy = RAIL_SIZE + TABLE_H * f;
    drawDiamond(ctx, RAIL_SIZE * 0.45, sy, 4);
    drawDiamond(ctx, FULL_W - RAIL_SIZE * 0.45, sy, 4);
  });
}

function drawDiamond(ctx, x, y, r) {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r * 0.75, y);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - r * 0.75, y);
  ctx.closePath();
  ctx.fill();
}

function drawNumberPatch(ctx, x, y, r, id, pole, up) {
  if (pole.z <= 0.1) return;

  const patchX = x + pole.x * r * 0.86;
  const patchY = y + pole.y * r * 0.86;
  const radialAngle = Math.atan2(pole.y, pole.x);
  const foreshorten = Math.max(0.16, pole.z);

  ctx.save();
  ctx.translate(patchX, patchY);
  // Squash along radial direction for genuine 3D spherical foreshortening
  ctx.rotate(radialAngle);
  ctx.scale(foreshorten, 1);
  ctx.rotate(-radialAngle);

  if (id === 0) {
    // Subtle pro-cup cue ball spot so rolling is naturally perceptible
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.14, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(175, 42, 42, ${0.28 * Math.min(1, pole.z * 1.4)})`;
    ctx.fill();
  } else {
    // White number disc
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.44, 0, Math.PI * 2);
    ctx.fillStyle = "#f7f5f0";
    ctx.fill();

    // Rotate numeral in ball-local coordinates so it rolls with the ball
    const textAngle = Math.atan2(up.y, up.x) + Math.PI / 2;
    ctx.rotate(textAngle);
    ctx.fillStyle = "#0e1010";
    ctx.font = '700 9.5px "Inter", system-ui, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(id), 0, 0.5);
  }

  ctx.restore();
}

function drawBall(ctx, ball) {
  if (ball.pocketed) return;

  const { x, y, vx = 0, vy = 0, id, color, stripe } = ball;
  const pole = ball.pole || { x: 0, y: 0, z: 1 };
  const up = ball.up || { x: 0, y: -1, z: 0 };
  const r = BALL_RADIUS;

  // Dynamic contact shadow relative to overhead center lamp + subtle motion shift
  const lightDx = (x - TABLE_W * 0.5) / (TABLE_W * 0.5);
  const lightDy = (y - TABLE_H * 0.5) / (TABLE_H * 0.5);
  const shadowOffX = 2.4 + lightDx * 2.8 - Math.max(-1.2, Math.min(1.2, vx * 0.001));
  const shadowOffY = 3.2 + lightDy * 2.2 - Math.max(-1.2, Math.min(1.2, vy * 0.001));

  ctx.save();
  ctx.beginPath();
  ctx.arc(x + shadowOffX, y + shadowOffY, r * 1.03, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0, 0, 0, 0.44)";
  ctx.fill();
  ctx.restore();

  // Clip to sphere
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();

  // Base fill
  ctx.fillStyle = stripe ? "#f5f3ee" : color;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);

  // Tumbling equatorial stripe band for 9-15 driven by 3D orientation
  if (stripe) {
    const bandAngle = Math.atan2(up.y, up.x);
    const bandShift = (pole.x * up.x + pole.y * up.y) * r * 0.35;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(bandAngle);
    ctx.fillStyle = color;
    ctx.fillRect(-r - 2, -r * 0.54 + bandShift, (r + 2) * 2, r * 1.08);
    ctx.restore();
  }

  // Render front & antipodal patches (authentic tournament balls have opposite patches)
  drawNumberPatch(ctx, x, y, r, id, pole, up);
  drawNumberPatch(
    ctx,
    x,
    y,
    r,
    id,
    { x: -pole.x, y: -pole.y, z: -pole.z },
    { x: up.x, y: up.y, z: up.z }
  );

  // Subtle moving sheen cue on cue ball so rolling is felt even when spot is near edge
  if (id === 0) {
    const sheenX = x + pole.x * r * 0.35;
    const sheenY = y + pole.y * r * 0.35;
    const sheenGrad = ctx.createRadialGradient(sheenX, sheenY, 1, sheenX, sheenY, r * 0.6);
    sheenGrad.addColorStop(0, "rgba(255, 255, 255, 0.14)");
    sheenGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = sheenGrad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // 3D sphere shading overlay anchored to overhead table lighting
  const specX = x - r * (0.3 + lightDx * 0.12);
  const specY = y - r * (0.32 + lightDy * 0.1);
  const shadeGrad = ctx.createRadialGradient(specX, specY, r * 0.08, x, y, r * 1.15);
  shadeGrad.addColorStop(0, "rgba(255, 255, 255, 0.28)");
  shadeGrad.addColorStop(0.45, "rgba(255, 255, 255, 0)");
  shadeGrad.addColorStop(0.82, "rgba(0, 0, 0, 0.28)");
  shadeGrad.addColorStop(1, "rgba(0, 0, 0, 0.56)");

  ctx.fillStyle = shadeGrad;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);

  // Crisp glossy specular highlight with subtle rotation micro-shift
  ctx.beginPath();
  ctx.ellipse(
    specX + pole.x * 0.6,
    specY + pole.y * 0.6,
    r * 0.24,
    r * 0.14,
    -Math.PI / 4,
    0,
    Math.PI * 2
  );
  ctx.fillStyle = id === 0 ? "rgba(255, 255, 255, 0.86)" : "rgba(255, 255, 255, 0.5)";
  ctx.fill();

  ctx.restore();
}

function drawAimAndCue(ctx, balls, aimAngle, powerRatio, isCharging, strikeProgress) {
  const cue = balls[0];
  if (!cue || cue.pocketed) return;

  const isStriking = strikeProgress > 0;

  // 1. Dotted trajectory guide (hidden once cue begins forward strike)
  if (!isStriking) {
    const guide = computeAimGuide(balls, aimAngle);
    if (guide) {
      ctx.save();
      ctx.setLineDash([6, 7]);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.62)";
      ctx.lineWidth = 1.75;
      ctx.beginPath();
      ctx.moveTo(guide.startX, guide.startY);
      ctx.lineTo(guide.ghostX, guide.ghostY);
      ctx.stroke();

      // Ghost ball indicator at predicted contact point
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(guide.ghostX, guide.ghostY, BALL_RADIUS, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(74, 210, 157, 0.62)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Secondary indicator: contacted object ball direction
      if (guide.targetDir) {
        ctx.beginPath();
        ctx.moveTo(guide.targetDir.x, guide.targetDir.y);
        ctx.lineTo(
          guide.targetDir.x + guide.targetDir.dx * 64,
          guide.targetDir.y + guide.targetDir.dy * 64
        );
        ctx.strokeStyle = "rgba(74, 210, 157, 0.8)";
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Secondary indicator: post-impact cue ball deflection / cushion bounce
      if (guide.cueDeflectDir) {
        const len = 34 + guide.cueDeflectDir.strength * 28;
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        ctx.moveTo(guide.cueDeflectDir.x, guide.cueDeflectDir.y);
        ctx.lineTo(
          guide.cueDeflectDir.x + guide.cueDeflectDir.dx * len,
          guide.cueDeflectDir.y + guide.cueDeflectDir.dy * len
        );
        ctx.strokeStyle = "rgba(255, 255, 255, 0.42)";
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // 2. Subtle power ring around cue ball when charging
  if (isCharging && powerRatio > 0.02 && !isStriking) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(
      cue.x,
      cue.y,
      BALL_RADIUS + 8,
      -Math.PI / 2,
      -Math.PI / 2 + Math.PI * 2 * powerRatio
    );
    ctx.strokeStyle =
      powerRatio > 0.78
        ? "rgba(229, 91, 75, 0.88)"
        : powerRatio > 0.48
        ? "rgba(229, 184, 76, 0.88)"
        : "rgba(74, 210, 157, 0.88)";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  }

  // 3. Cue stick positioned behind cue ball (animates forward to BALL_RADIUS on strike)
  const restPullback = 24 + powerRatio * 108;
  const pullback = isStriking
    ? restPullback - (restPullback - BALL_RADIUS) * strikeProgress
    : restPullback;
  const cueLength = 250;

  ctx.save();
  ctx.translate(cue.x, cue.y);
  ctx.rotate(aimAngle);

  // Cue shadow
  ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
  ctx.beginPath();
  ctx.moveTo(-pullback, 5);
  ctx.lineTo(-pullback - cueLength, 9);
  ctx.lineTo(-pullback - cueLength, 15);
  ctx.lineTo(-pullback, 9);
  ctx.closePath();
  ctx.fill();

  // Tapered cue shaft
  const shaftGrad = ctx.createLinearGradient(-pullback - cueLength, 0, -pullback, 0);
  shaftGrad.addColorStop(0, "#1d130d");
  shaftGrad.addColorStop(0.38, "#3e271a");
  shaftGrad.addColorStop(0.7, "#c1976b");
  shaftGrad.addColorStop(0.95, "#ecd8b6");
  shaftGrad.addColorStop(1, "#f7efe0");

  ctx.beginPath();
  ctx.moveTo(-pullback, -2.6);
  ctx.lineTo(-pullback - cueLength, -5.8);
  ctx.lineTo(-pullback - cueLength, 5.8);
  ctx.lineTo(-pullback, 2.6);
  ctx.closePath();
  ctx.fillStyle = shaftGrad;
  ctx.fill();

  // Brass joint ring
  ctx.fillStyle = "#d4a853";
  ctx.fillRect(-pullback - cueLength * 0.48, -4.3, 5, 8.6);

  // Ivory ferrule
  ctx.fillStyle = "#f4f1ea";
  ctx.fillRect(-pullback - 8, -2.7, 8, 5.4);

  // Chalked leather tip
  ctx.fillStyle = "#2d6a87";
  ctx.beginPath();
  ctx.arc(-pullback, 0, 2.6, -Math.PI / 2, Math.PI / 2);
  ctx.fill();

  ctx.restore();
}

export function renderBilliardsScene(ctx, state) {
  const {
    balls,
    aimAngle,
    powerRatio,
    isCharging,
    strikeProgress = 0,
    canShoot,
    portrait,
  } = state;

  const logicalW = portrait ? FULL_H : FULL_W;
  const logicalH = portrait ? FULL_W : FULL_H;

  ctx.clearRect(0, 0, logicalW, logicalH);

  ctx.save();
  if (portrait) {
    ctx.translate(0, FULL_W);
    ctx.rotate(-Math.PI / 2);
  }

  drawTable(ctx);

  // Render balls and aiming inside felt coordinates
  ctx.save();
  ctx.translate(RAIL_SIZE, RAIL_SIZE);

  for (let i = 0; i < balls.length; i++) {
    drawBall(ctx, balls[i], portrait);
  }

  if (canShoot || strikeProgress > 0) {
    drawAimAndCue(ctx, balls, aimAngle, powerRatio, isCharging, strikeProgress);
  }

  ctx.restore();
  ctx.restore();
}
