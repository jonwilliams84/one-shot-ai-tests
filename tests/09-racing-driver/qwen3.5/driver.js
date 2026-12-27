// Fast racing driver - "Apex Predator"
export const team = { name: "Apex Predator", colour: "#FF4500" };

const GRIP = 22;
const GRIP_GRASS = 7;
const ENGINE = 12;
const POWER = 420;
const BRAKE = 20;
const DRAG = 0.0022;
const GRASS_DRAG = 0.5;
const MAX_CURVE = 0.18;
const STEER_RATE = 6;
const HALF_WIDTH = 6;

export function createDriver(track) {
  const points = track.points;
  const n = points.length;

  // Precompute track data
  const px = new Float64Array(n);
  const py = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    px[i] = points[i][0];
    py[i] = points[i][1];
  }

  // Precompute headings
  const headings = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const ni = (i + 1) % n;
    headings[i] = Math.atan2(py[ni] - py[i], px[ni] - px[i]);
  }

  // Precompute curvature
  const curvature = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const pi = (i - 1 + n) % n;
    const ni = (i + 1) % n;
    let delta = headings[ni] - headings[pi];
    while (delta > Math.PI) delta -= 2 * Math.PI;
    while (delta < -Math.PI) delta += 2 * Math.PI;
    curvature[i] = delta;
  }

  // Racing line - small offset to stay on track
  const racingOffset = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const curv = curvature[i];
    const absCurv = Math.abs(curv);
    const offset = Math.min(1.8, absCurv * 43);
    racingOffset[i] = -Math.sign(curv) * offset;
  }

  // Max speed - aggressive
  const maxSpeed = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const absCurv = Math.abs(curvature[i]);
    maxSpeed[i] = Math.max(22, 39 - absCurv * 170);
  }

  // Smooth speeds backwards
  for (let iter = 0; iter < 15; iter++) {
    for (let i = 0; i < n; i++) {
      const prev = (i - 1 + n) % n;
      maxSpeed[i] = Math.min(maxSpeed[i], maxSpeed[prev] + 1.38);
    }
  }

  function normAngle(a) {
    while (a > Math.PI) a -= 2 * Math.PI;
    while (a < -Math.PI) a += 2 * Math.PI;
    return a;
  }

  return function drive(state) {
    const { x, y, heading, speed, at, offset: curOffset, grass, others } = state;

    // Current position
    let curAt = at;
    if (curAt < 0) curAt += n;
    if (curAt >= n) curAt -= n;
    const curIdx = Math.floor(curAt) % n;

    // Look ahead
    const lookDist = Math.min(43, 21.5 + speed * 0.59);
    const lookIdx = (curIdx + Math.floor(lookDist / 2)) % n;
    const look2Idx = (curIdx + Math.floor(lookDist * 1.95 / 2)) % n;

    // Target point on racing line
    const h = headings[lookIdx];
    const off = racingOffset[lookIdx];
    const targetX = px[lookIdx] - Math.sin(h) * off;
    const targetY = py[lookIdx] + Math.cos(h) * off;

    // Angle to target
    const dx = targetX - x;
    const dy = targetY - y;
    const dist = Math.hypot(dx, dy);
    const targetAngle = Math.atan2(dy, dx);
    const angleError = normAngle(targetAngle - heading);

    // Speed limits
    const spdHere = maxSpeed[curIdx];
    const spdAhead = maxSpeed[lookIdx];
    const spdFurther = maxSpeed[look2Idx];
    let targetSpeed = Math.min(spdHere, spdAhead, spdFurther + 2);

    if (grass) targetSpeed = Math.min(targetSpeed, 10.5);

    // Throttle control
    let throttle = 1;

    // Brake if too fast
    if (speed > targetSpeed + 0.1) {
      const decel = BRAKE * 0.95;
      const brakeDist = (speed * speed - targetSpeed * targetSpeed) / (2 * decel);
      if (dist < brakeDist + 1.5 || speed > targetSpeed + 0.6) {
        throttle = -Math.min(1, (speed - targetSpeed) / 2.8);
      }
    }

    // Grass handling
    if (grass) {
      if (speed > 12.5) throttle = -0.62;
      else if (speed > 7.5) throttle = -0.28;
      else throttle = 0.42;
    }

    // Steering
    const curvAhead = curvature[lookIdx];
    const absCurv = Math.abs(curvAhead);
    const feedforward = -Math.sign(curvAhead) * Math.min(0.75, absCurv * 3.4);
    let steer = angleError * 1.65 + feedforward;
    steer *= Math.max(0.56, 1 - speed / 48);

    // Other cars
    if (others && others.length > 0) {
      for (const other of others) {
        const odx = other.x - x;
        const ody = other.y - y;
        const odist = Math.hypot(odx, ody);
        if (odist < 13) {
          const oAngle = Math.atan2(ody, odx);
          const relAngle = normAngle(oAngle - heading);
          if (relAngle > -0.85 && relAngle < 0.85) {
            if (odist < 8) {
              steer += -Math.sign(relAngle) * Math.min(0.65, (8 - odist) / 5);
              throttle = Math.min(throttle, 0.25);
            }
            if (odist < 4.5) throttle = Math.min(throttle, -0.45);
          }
        }
      }
    }

    return {
      steer: Math.max(-1, Math.min(1, steer)),
      throttle: Math.max(-1, Math.min(1, throttle))
    };
  };
}
