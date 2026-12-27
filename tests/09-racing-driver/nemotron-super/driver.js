// driver.js — self-driving racing car driver
// Pure ES module, no libraries, no clock, no random, no file access.
// Exports: createDriver(track) -> drive(state) -> {steer, throttle}, and team.

export const team = { name: "IronClaw", colour: "#8b0000" };

// Physics constants (must match sim.js).
const MAX_CURVE = 0.18;
const GRIP = 22;
const GRIP_GRASS = 7;
const ENGINE = 12;
const POWER = 420;
const BRAKE = 20;
const DRAG = 0.0022;

export function createDriver(track) {
  const P = track.points;
  const n = P.length;

  // ---- centre-line geometry ---------------------------------------------
  const len = new Float64Array(n);
  const head = new Float64Array(n);
  const nx = new Float64Array(n);
  const ny = new Float64Array(n);
  const cum = new Float64Array(n + 1);
  let total = 0;
  for (let i = 0; i < n; i++) {
    const a = P[i], b = P[(i + 1) % n];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    len[i] = l;
    head[i] = Math.atan2(dy, dx);
    nx[i] = -Math.sin(head[i]); // left normal (offset positive = left)
    ny[i] = Math.cos(head[i]);
    cum[i + 1] = cum[i] + l;
    total += l;
  }
  const metresPerPoint = total / n;

  // ---- racing line: iterative minimum-curvature offset optimisation -----
  // The racing line is the smoothest path that fits inside the 6m-wide road.
  // Cutting corners (larger radius) raises cornering speed and shortens the path.
  const W = 4.2; // stay well inside the 6m edge: margin for tracking error
  const STEP = 0.25;
  const NS = Math.round((2 * W) / STEP) + 1;
  const off = new Float64Array(n);
  const Qx = new Float64Array(n);
  const Qy = new Float64Array(n);
  for (let sweep = 0; sweep < 12; sweep++) {
    const fwd = (sweep % 2 === 0);
    for (let ii = 0; ii < n; ii++) {
      const i = fwd ? ii : n - 1 - ii;
      const im1 = (i - 1 + n) % n;
      const ip1 = (i + 1) % n;
      const o0 = off[im1], o1 = off[ip1];
      const q0x = P[im1][0] + o0 * nx[im1];
      const q0y = P[im1][1] + o0 * ny[im1];
      const q2x = P[ip1][0] + o1 * nx[ip1];
      const q2y = P[ip1][1] + o1 * ny[ip1];
      const px = P[i][0], py = P[i][1];
      const nxi = nx[i], nyi = ny[i];
      let bestC = 1e18, bestO = off[i];
      for (let s = 0; s < NS; s++) {
        const o = -W + s * STEP;
        const q1x = px + o * nxi, q1y = py + o * nyi;
        const v1x = q1x - q0x, v1y = q1y - q0y;
        const v2x = q2x - q1x, v2y = q2y - q1y;
        const d1 = Math.hypot(v1x, v1y), d2 = Math.hypot(v2x, v2y);
        if (d1 < 0.5 || d2 < 0.5) continue;
        const cross = v1x * v2y - v1y * v2x;
        const dot = v1x * v2x + v1y * v2y;
        const ang = Math.atan2(cross, dot);
        const k = ang / ((d1 + d2) * 0.5);
        const d0 = o - o0, d1o = o - o1;
        const cost = k * k + 0.1 * (d0 * d0 + d1o * d1o) + 0.02 * o * o;
        if (cost < bestC) { bestC = cost; bestO = o; }
      }
      off[i] = bestO;
    }
  }
  for (let i = 0; i < n; i++) {
    Qx[i] = P[i][0] + off[i] * nx[i];
    Qy[i] = P[i][1] + off[i] * ny[i];
  }

  // ---- path curvature + segment lengths ---------------------------------
  const kpath = new Float64Array(n);
  const segLen = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const im1 = (i - 1 + n) % n;
    const ip1 = (i + 1) % n;
    const v1x = Qx[i] - Qx[im1], v1y = Qy[i] - Qy[im1];
    const v2x = Qx[ip1] - Qx[i], v2y = Qy[ip1] - Qy[i];
    const d1 = Math.hypot(v1x, v1y), d2 = Math.hypot(v2x, v2y);
    segLen[i] = Math.hypot(Qx[ip1] - Qx[i], Qy[ip1] - Qy[i]);
    const cross = v1x * v2y - v1y * v2x;
    const dot = v1x * v2x + v1y * v2y;
    kpath[i] = Math.atan2(cross, dot) / ((d1 + d2) * 0.5);
  }

  // ---- target speed profile (cornering grip + accel/brake limits) -------
  const vprof = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    // corner at 78% of the grip limit, leaving margin for longitudinal force
    // and for tracking error so the car never runs wide onto the grass
    vprof[i] = Math.sqrt(GRIP * 0.78 / Math.max(Math.abs(kpath[i]), 0.0002));
  }
  const VMAX = 46;
  for (let i = 0; i < n; i++) { if (vprof[i] > VMAX) vprof[i] = VMAX; }

  // backward pass: late braking at the deceleration limit
  const AB = 10; // conservative braking: enter corners slower, more stable
  for (let p = 0; p < 3; p++) {
    for (let i = n - 1; i >= 0; i--) {
      const ip1 = (i + 1) % n;
      const cand = Math.sqrt(vprof[ip1] * vprof[ip1] + 2 * AB * segLen[i]);
      if (cand < vprof[i]) vprof[i] = cand;
    }
  }
  // forward pass: acceleration limit
  const AA = 8; // acceleration limit
  for (let p = 0; p < 3; p++) {
    for (let i = 0; i < n; i++) {
      const ip1 = (i + 1) % n;
      const cand = Math.sqrt(vprof[i] * vprof[i] + 2 * AA * segLen[i]);
      if (cand < vprof[ip1]) vprof[ip1] = cand;
    }
  }

  // smoothed path curvature for steering feed-forward
  const ksm = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let m = -2; m <= 2; m++) s += kpath[(i + m + n) % n];
    ksm[i] = s / 5;
  }
  // centre line, used for grass recovery
  const Px = new Float64Array(n), Py = new Float64Array(n);
  for (let i = 0; i < n; i++) { Px[i] = P[i][0]; Py[i] = P[i][1]; }

  // ---- drive ------------------------------------------------------------
  return function drive(state) {
    const { x, y, heading, speed, at, offset, grass } = state;
    const others = state.others;

    const i0 = at < 0 ? 0 : Math.floor(at);
    const i = ((i0 % n) + n) % n;
    const f = at - i0;

    // look-ahead point on the racing line (pure pursuit)
    let ld = 14 + 0.95 * speed;
    if (ld > 60) ld = 60;
    if (ld < 10) ld = 10;
    let dist = 0, j = i, tf = f;
    let steps = 0;
    while (dist < ld && steps < n + 2) {
      const seg = segLen[j];
      const rem = (1 - tf) * seg;
      if (dist + rem >= ld) { tf += (ld - dist) / seg; break; }
      dist += rem;
      j = (j + 1) % n;
      tf = 0;
      steps++;
    }
    const j1 = (j + 1) % n;
    const tx = Qx[j] + tf * (Qx[j1] - Qx[j]);
    const ty = Qy[j] + tf * (Qy[j1] - Qy[j]);

    let bearing = Math.atan2(ty - y, tx - x);
    let alpha = bearing - heading;
    while (alpha > Math.PI) alpha -= 2 * Math.PI;
    while (alpha < -Math.PI) alpha += 2 * Math.PI;
    const kpp = 2 * Math.sin(alpha) / ld;
    let steer = (kpp + 0.4 * ksm[i]) / MAX_CURVE;
    // gentle cross-track correction: stay on the racing line
    let ct = (off[i] - offset) * 0.15;
    if (ct > 0.4) ct = 0.4;
    if (ct < -0.4) ct = -0.4;
    steer += ct;
    if (steer > 1) steer = 1;
    if (steer < -1) steer = -1;

    // target speed at current position
    const vt = vprof[i] + (vprof[(i + 1) % n] - vprof[i]) * f;

    // grip-aware longitudinal control: share the grip circle between
    // lateral and longitudinal acceleration so the tyres never slide.
    const ay = speed * speed * steer * MAX_CURVE;
    const grip = grass ? GRIP_GRASS : GRIP;
    const budget = Math.sqrt(Math.max(0, grip * grip - ay * ay)) * 0.92;
    const drag = DRAG * speed * speed + (grass ? 0.5 * speed : 0);
    let aReq = 2.8 * (vt - speed);
    let axReq = aReq + drag; // engine accel needed to produce net aReq after drag
    if (axReq > budget) axReq = budget;
    if (axReq < -budget) axReq = -budget;
    const capPos = Math.min(ENGINE, POWER / Math.max(speed, 1));
    let thr = axReq >= 0 ? axReq / capPos : axReq / BRAKE;
    if (thr > 1) thr = 1;
    if (thr < -1) thr = -1;

    if (grass) {
      // get back on the tarmac: aim at the centre line ahead of us,
      // brake until slow enough to turn on the low grip
      const gi = (i + 25) % n;
      const rb = Math.atan2(Py[gi] - y, Px[gi] - x);
      let ra = rb - heading;
      while (ra > Math.PI) ra -= 2 * Math.PI;
      while (ra < -Math.PI) ra += 2 * Math.PI;
      steer = (2 * Math.sin(ra) / 18) / MAX_CURVE;
      if (steer > 1) steer = 1;
      if (steer < -1) steer = -1;
      thr = speed > 8 ? -1 : 0.15;
    }

    // ---- other cars: avoid contact, ease off when blocked ---------------
    if (others) {
      const lap = state.lap;
      for (let oi = 0; oi < others.length; oi++) {
        const o = others[oi];
        if (o.lap !== lap) continue; // different lap: not racing us here
        let dap = o.at - at;
        while (dap < -n / 2) dap += n;
        while (dap > n / 2) dap -= n;
        const distAhead = dap * metresPerPoint;
        const lat = Math.abs(o.offset - offset);
        if (distAhead > 0 && distAhead < 32 && lat < 4.0) {
          const vt2 = Math.min(vt, o.speed * 0.95 + 2);
          if (vt2 < vt) {
            aReq = 2.8 * (vt2 - speed);
            axReq = aReq + drag;
            if (axReq > budget) axReq = budget;
            if (axReq < -budget) axReq = -budget;
            thr = axReq >= 0 ? axReq / capPos : axReq / BRAKE;
            if (thr > 1) thr = 1;
            if (thr < -1) thr = -1;
          }
          if (distAhead < 10 && lat < 3.0) thr = Math.min(thr, -0.6);
        }
      }
    }

    return { steer, throttle: thr };
  };
}
