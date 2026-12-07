import {
  TABLE_W,
  TABLE_H,
  BALL_RADIUS,
  POCKETS,
  FIXED_DT,
  createInitialBalls,
  createBall,
  areBallsMoving,
  applyShot,
  respawnCueBall,
  stepPhysics,
  computeAimGuide,
} from "./billiardsPhysics";

describe("billiardsPhysics", () => {
  test("creates 16 non-overlapping balls (cue ball + 15 object balls)", () => {
    const balls = createInitialBalls();
    expect(balls).toHaveLength(16);
    expect(balls[0].id).toBe(0);

    for (let i = 0; i < balls.length; i++) {
      for (let j = i + 1; j < balls.length; j++) {
        const dist = Math.hypot(balls[i].x - balls[j].x, balls[i].y - balls[j].y);
        expect(dist).toBeGreaterThanOrEqual(BALL_RADIUS * 2 - 0.01);
      }
    }
  });

  test("transfers momentum on head-on ball-to-ball collision without overlap", () => {
    const cue = createBall(0, 200, 250);
    const target = createBall(1, 260, 250);
    const balls = [cue, target];

    applyShot(balls, 0, 0.7);
    let collided = false;
    for (let i = 0; i < 60; i++) {
      stepPhysics(balls, FIXED_DT, {
        onBallCollision: () => {
          collided = true;
        },
      });
    }

    expect(collided).toBe(true);
    expect(target.vx).toBeGreaterThan(100);
    const dist = Math.hypot(target.x - cue.x, target.y - cue.y);
    expect(dist).toBeGreaterThanOrEqual(BALL_RADIUS * 2 - 0.1);
  });

  test("rebounds off cushions and decelerates to a complete stop", () => {
    const cue = createBall(0, 100, 250);
    cue.vx = -600;
    const balls = [cue];

    let cushionHit = false;
    for (let i = 0; i < 800; i++) {
      stepPhysics(balls, FIXED_DT, {
        onCushionHit: () => {
          cushionHit = true;
        },
      });
      if (!areBallsMoving(balls)) break;
    }

    expect(cushionHit).toBe(true);
    expect(cue.x).toBeGreaterThanOrEqual(BALL_RADIUS);
    expect(cue.x).toBeLessThanOrEqual(TABLE_W - BALL_RADIUS);
    expect(areBallsMoving(balls)).toBe(false);
  });

  test("detects pocketed balls accurately", () => {
    const topRight = POCKETS.find((p) => p.id === "tr");
    const ball = createBall(8, topRight.x - 45, topRight.y + 45);
    ball.vx = 500;
    ball.vy = -500;
    const balls = [createBall(0, 250, 250), ball];

    let pocketedBall = null;
    for (let i = 0; i < 60; i++) {
      stepPhysics(balls, FIXED_DT, {
        onPocket: (b) => {
          pocketedBall = b;
        },
      });
      if (ball.pocketed) break;
    }

    expect(ball.pocketed).toBe(true);
    expect(pocketedBall?.id).toBe(8);
  });

  test("respawns cue ball safely without overlapping an occupying ball", () => {
    const cue = createBall(0, 250, TABLE_H / 2);
    cue.pocketed = true;
    const blocker = createBall(3, 250, TABLE_H / 2);
    const balls = [cue, blocker];

    respawnCueBall(balls);

    expect(cue.pocketed).toBe(false);
    const dist = Math.hypot(cue.x - blocker.x, cue.y - blocker.y);
    expect(dist).toBeGreaterThanOrEqual(BALL_RADIUS * 2);
  });

  test("computes aim guide intersecting an object ball", () => {
    const balls = [createBall(0, 200, 250), createBall(1, 500, 250)];
    const guide = computeAimGuide(balls, 0);

    expect(guide).not.toBeNull();
    expect(guide.hitType).toBe("ball");
    expect(guide.ghostX).toBeCloseTo(500 - BALL_RADIUS * 2, 1);
    expect(guide.targetDir.dx).toBeCloseTo(1, 2);
  });

  test("computes secondary cue deflection on a cut shot and cushion bounce", () => {
    // Cut shot: offset target ball vertically by one radius
    const cutBalls = [createBall(0, 200, 250), createBall(1, 450, 250 + BALL_RADIUS)];
    const cutGuide = computeAimGuide(cutBalls, 0);
    expect(cutGuide.hitType).toBe("ball");
    expect(cutGuide.targetDir).not.toBeNull();
    expect(cutGuide.cueDeflectDir).not.toBeNull();
    // Target direction and cue deflection should be perpendicular (dot product ~ 0)
    const dot =
      cutGuide.targetDir.dx * cutGuide.cueDeflectDir.dx +
      cutGuide.targetDir.dy * cutGuide.cueDeflectDir.dy;
    expect(Math.abs(dot)).toBeLessThan(0.05);

    // Cushion bounce: aim diagonally toward top rail
    const railBalls = [createBall(0, 300, 200)];
    const railGuide = computeAimGuide(railBalls, -Math.PI / 4);
    expect(railGuide.hitType).toBe("cushion");
    expect(railGuide.cueDeflectDir).not.toBeNull();
    expect(railGuide.cueDeflectDir.dy).toBeGreaterThan(0);
  });

  test("blends from initial slide into pure rolling with numerically stable 3D orientation", () => {
    const cue = createBall(0, 150, 250);
    const balls = [cue];
    applyShot(balls, 0, 0.65);

    // Immediately after shot, cue starts in brief sliding phase (< pure roll)
    const pureRollInitial = cue.vx / BALL_RADIUS;
    expect(cue.angularVelX).toBeLessThan(pureRollInitial * 0.5);

    // Step forward ~0.25s: angular velocity should converge close to pure roll
    for (let i = 0; i < 30; i++) {
      stepPhysics(balls, FIXED_DT);
    }

    const pureRollNow = cue.vx / BALL_RADIUS;
    expect(cue.angularVelX).toBeGreaterThan(pureRollNow * 0.85);
    expect(cue.rotation).toBeGreaterThan(0);

    // Verify 3D pole and up vectors remain unit-length and orthogonal
    const poleLen = Math.hypot(cue.pole.x, cue.pole.y, cue.pole.z);
    const upLen = Math.hypot(cue.up.x, cue.up.y, cue.up.z);
    const dot =
      cue.pole.x * cue.up.x + cue.pole.y * cue.up.y + cue.pole.z * cue.up.z;
    expect(poleLen).toBeCloseTo(1, 4);
    expect(upLen).toBeCloseTo(1, 4);
    expect(Math.abs(dot)).toBeLessThan(0.001);
  });
});
