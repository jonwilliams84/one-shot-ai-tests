// driver.js – a simple but competitive autonomous racing driver.
//
// The simulator (sim.js) calls `createDriver(track)` once at the start of a
// run. The returned function `drive(state)` is then invoked 60 times per
// second. It must return an object `{steer, throttle}` where both values are
// in the inclusive range [-1, 1].
//
// The implementation below follows a classic racing‑line approach:
//   • It stores a pre‑computed table of segment directions and left‑hand
//     normals for fast look‑ups.
//   • At each step it looks ahead a fixed distance on the centre line,
//     offsets the target point a few metres toward the inside of the upcoming
//     turn and steers towards that point.
//   • Speed is limited by the tyre‑grip formula `v² * curvature ≤ GRIP`
//     (the same physics used in sim.js). The driver computes a desired speed
//     from the estimated curvature and applies a proportional controller to
//     generate the throttle value.
//   • A tiny collision‑avoidance check reduces throttle when another car is
//     directly ahead within a few metres – this helps in multi‑car races.
//
// The code is deliberately written without external libraries, using only
// standard JavaScript. All heavy math is performed with built‑in `Math`
// functions and the pre‑computed tables make the per‑frame work O(1).

export const team = {
  name: "NeonRacer",
  colour: "#ff0066",
};

/**
 * Create a driver for a specific track.
 *
 * @param {{name:string,length:number,points:Array<Array<number>>}} track
 * @returns {(state:any) => {steer:number, throttle:number}}
 */
export function createDriver(track) {
  // ---------- Pre‑computation ------------------------------------------------
  const points = track.points; // array of [x, y]
  const n = points.length;

  // For every segment `i` (point i -> point i+1) store the unit direction vector
  // and the left‑hand unit normal (positive offset = left of centre line).
  const segDir = new Array(n);
  const segNormal = new Array(n);
  for (let i = 0; i < n; ++i) {
    const a = points[i];
    const b = points[(i + 1) % n];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy);
    // Guard against zero length (should never happen on a proper track).
    const ux = dx / (len || 1);
    const uy = dy / (len || 1);
    segDir[i] = [ux, uy];
    // Left normal – points to the inside of a left turn.
    segNormal[i] = [-uy, ux];
  }

  // ---------- Tuning parameters --------------------------------------------
  const LOOKAHEAD_DISTANCE = 20; // metres ahead to aim at (tunable)
  const OFFSET_AMOUNT = 2; // metres toward the inside of a turn
  const STEER_GAIN = 2.5; // radians → steer input scaling
  const THROTTLE_GAIN = 0.05; // speed‑error → throttle scaling
  const MIN_CURVATURE = 1e-4; // avoid division by zero
  const MAX_ALLOWED_SPEED = 150; // generous upper bound (m/s)
  const GRIP = 22; // same as sim.js GRIP constant (tyre grip limit)

  // Helper – linear interpolation of a point on the track given a fractional
  // index `pos` where each integer step corresponds to ~2 m (the track data).
  const interpAt = (pos) => {
    const iBase = Math.floor(pos);
    const f = pos - iBase;
    // Ensure indices are wrapped correctly even if `iBase` is negative.
    const i = ((iBase % n) + n) % n;
    const iNext = (i + 1) % n;
    const a = points[i];
    const b = points[iNext];
    // Defensive check – if something went wrong, log the values and fall back
    // to the centre line point at index `i` (this prevents a crash while still
    // giving the simulation a chance to continue).
    if (!a || !b) {
      console.error('interpAt out‑of‑range:', { pos, iBase, i, iNext, n });
      const safeIdx = Math.max(0, Math.min(n - 1, i));
      const safePoint = points[safeIdx];
      return [safePoint[0], safePoint[1]];
    }
    const x = a[0] + (b[0] - a[0]) * f;
    const y = a[1] + (b[1] - a[1]) * f;
    return [x, y];
  };

  // Helper – wrap an index to the track length.
  const wrapIdx = (i) => ((i % n) + n) % n;

  /**
   * The per‑frame driver function.
   * @param {any} state – the view object from sim.js (plus others list).
   */
  function drive(state) {
    // ----- Position along the centre line -----------------------------------
    const pos = state.at; // fractional index (points are 2 m apart)

    // ----- Look‑ahead target ------------------------------------------------
    const stepsAhead = LOOKAHEAD_DISTANCE / 2; // 2 m per point
    const targetPos = pos + stepsAhead;
    const [centerX, centerY] = interpAt(targetPos);

    // ----- Estimate curvature around the current location -------------------
    // Use three consecutive points to obtain an angle change.
    const i0 = wrapIdx(Math.floor(pos));
    const i1 = wrapIdx(i0 + 1);
    const i2 = wrapIdx(i0 + 2);
    const v1x = points[i1][0] - points[i0][0];
    const v1y = points[i1][1] - points[i0][1];
    const v2x = points[i2][0] - points[i1][0];
    const v2y = points[i2][1] - points[i1][1];
    const cross = v1x * v2y - v1y * v2x; // sign = turn direction
    const dot = v1x * v2x + v1y * v2y;
    const angle = Math.atan2(cross, dot); // signed turn angle over 2 m
    const curvature = Math.abs(angle) / 2; // 1/metre, rough estimate

    // ----- Determine inside offset for the racing line ----------------------
    const turnSign = Math.sign(cross);
    const offset = turnSign * OFFSET_AMOUNT; // positive = left side
    // Normal at the target segment (used to shift the aim point).
    const targetSegIdx = wrapIdx(Math.floor(targetPos));
    const normal = segNormal[targetSegIdx];
    const targetX = centerX + normal[0] * offset;
    const targetY = centerY + normal[1] * offset;

    // ----- Steering ----------------------------------------------------------
    const dx = targetX - state.x;
    const dy = targetY - state.y;
    let desiredHeading = Math.atan2(dy, dx);
    // Compute smallest signed angle difference.
    let headingError = desiredHeading - state.heading;
    headingError = ((headingError + Math.PI) % (2 * Math.PI)) - Math.PI;
    // Proportional control – clamp to the allowed range.
    let steer = headingError * STEER_GAIN;
    if (steer > 1) steer = 1;
    else if (steer < -1) steer = -1;

    // ----- Speed control ----------------------------------------------------
    // Desired speed from tyre‑grip limit: v² * curvature ≤ GRIP.
    const desiredSpeed = Math.sqrt(GRIP / Math.max(curvature, MIN_CURVATURE));
    const targetSpeed = Math.min(desiredSpeed, MAX_ALLOWED_SPEED);
    const speedError = targetSpeed - state.speed;
    let throttle = speedError * THROTTLE_GAIN;
    if (throttle > 1) throttle = 1;
    else if (throttle < -1) throttle = -1;

    // ----- Simple collision avoidance ---------------------------------------
    // If another car is directly ahead within a short distance, gently
    // reduce throttle to avoid a push.
    if (Array.isArray(state.others) && state.others.length) {
      const aheadThreshold = 6; // metres in front of us
      const lateralThreshold = 3; // metres to the side
      for (const other of state.others) {
        const relX = other.x - state.x;
        const relY = other.y - state.y;
        // Project onto our forward direction.
        const forward = Math.cos(state.heading) * relX + Math.sin(state.heading) * relY;
        const lateral = -Math.sin(state.heading) * relX + Math.cos(state.heading) * relY;
        if (forward > 0 && forward < aheadThreshold && Math.abs(lateral) < lateralThreshold) {
          // Someone is too close in front – apply a modest brake.
          throttle = Math.min(throttle, -0.3);
          // Optionally steer away a little if the car is on our left/right.
          steer -= Math.sign(lateral) * 0.1; // bias away from the car
        }
      }
      // Clamp after possible adjustment.
      if (steer > 1) steer = 1;
      else if (steer < -1) steer = -1;
    }

    return { steer, throttle };
  }

  return drive;
}
