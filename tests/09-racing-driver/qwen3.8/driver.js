// driver.js — "Late Braking Lovers"
//
// Strategy
// --------
// createDriver() has a generous budget, so all the cleverness happens there:
//   1. The centre line is resampled every 0.5 m and its curvature is estimated.
//   2. Corners are detected; for every corner a wide-in-wide racing line is
//      searched (the apex offset that minimises the corner's time under the
//      sim's shared tyre-grip model). The search is a handful of cheap window
//      evaluations per candidate.
//   3. The maximum speed profile on the final line is computed with a braking
//      backwards pass and an accelerating forwards pass, sharing the 22 m/s^2
//      grip budget between cornering and longitudinal, iterated to steady state.
// drive() (60 Hz, must be < 1 ms) then:
//   * finds its position on the precomputed line (local window search),
//   * steers with pure pursuit to a point ahead on the line (+ feed-forward
//     of the line curvature),
//   * targets the minimum of the speed profile over the braking-distance
//     window ahead, full throttle below it, proportional braking above it,
//   * applies simple race rules for the other cars (gap, overtake side,
//     light blocking, hard avoidance),
//   * recovers to the road if on grass.

const GRIP = 21.2;        // grip budget kept for the line (sim gives 22)
const ENGINE = 12, POWER = 420, BRAKE = 20, DRAG = 0.0022;
const MAXC = 0.18;        // car max curvature at full steer
const MAXC_OK = 0.166;    // max curvature asked of the racing line
const DS = 0.5;           // fine sample spacing (m)
const VMAX = 57.5;        // power-limited top speed
const clamp = (v, a, b) => (Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : 0);

export const team = { name: 'Late Braking Lovers', colour: '#ff4d6d' };

export function createDriver(track) {
  const P = track.points;
  const n0 = P.length;
  const n = n0 * 4;

  // ---------- 1. fine resampling of the centre line ----------
  const X0 = new Float64Array(n), Y0 = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const t = i * 0.25, k = (t | 0) % n0, f = t - (t | 0);
    X0[i] = P[k][0] + (P[(k + 1) % n0][0] - P[k][0]) * f;
    Y0[i] = P[k][1] + (P[(k + 1) % n0][1] - P[k][1]) * f;
  }
  // curvature from triples of points, then smoothed
  const K0 = new Float64Array(n);
  {
    const w = 10, RAW = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const a = (i - w + n) % n, c = (i + w) % n;
      const abx = X0[i] - X0[a], aby = Y0[i] - Y0[a];
      const bcx = X0[c] - X0[i], bcy = Y0[c] - Y0[i];
      const acx = X0[c] - X0[a], acy = Y0[c] - Y0[a];
      const d = Math.hypot(abx, aby) * Math.hypot(bcx, bcy) * Math.hypot(acx, acy);
      RAW[i] = d < 1e-9 ? 0 : 2 * (abx * bcy - aby * bcx) / d;
    }
    for (let i = 0; i < n; i++) {
      let s = 0;
      for (let k = -10; k <= 10; k++) s += RAW[(i + k + n) % n];
      K0[i] = s / 21;
    }
  }
  // rotate the arrays so index 0 sits on the quietest stretch (no corner
  // straddling the wrap-around)
  let s0 = 0, wmax = 1e9;
  for (let i = 0; i < n; i++) {
    let m = 0;
    for (let k = -120; k <= 120; k++) {
      const a = Math.abs(K0[(i + k + n) % n]);
      if (a > m) m = a;
    }
    if (m < wmax) { wmax = m; s0 = i; }
  }
  const X = new Float64Array(n), Y = new Float64Array(n), K = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const j = (i + s0) % n;
    X[i] = X0[j]; Y[i] = Y0[j]; K[i] = K0[j];
  }
  const TX = new Float64Array(n), TY = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const a = (i - 2 + n) % n, b = (i + 2) % n;
    const dx = X[b] - X[a], dy = Y[b] - Y[a], L = Math.hypot(dx, dy) || 1;
    TX[i] = dx / L; TY[i] = dy / L;
  }

  // ---------- 2. the racing line ----------
  const o = new Float64Array(n);           // line offset from centre (m, +left)
  let QX = null, QY = null, KQ = null;     // line points and their curvature

  function buildPath() {
    QX = new Float64Array(n); QY = new Float64Array(n); KQ = new Float64Array(n);
    for (let i = 0; i < n; i++) { QX[i] = X[i] - TY[i] * o[i]; QY[i] = Y[i] + TX[i] * o[i]; }
    const w = 6;
    for (let i = 0; i < n; i++) {
      const a = (i - w + n) % n, c = (i + w) % n;
      const abx = QX[i] - QX[a], aby = QY[i] - QY[a];
      const bcx = QX[c] - QX[i], bcy = QY[c] - QY[i];
      const acx = QX[c] - QX[a], acy = QY[c] - QY[a];
      const d = Math.hypot(abx, aby) * Math.hypot(bcx, bcy) * Math.hypot(acx, acy);
      KQ[i] = d < 1e-9 ? 0 : 2 * (abx * bcy - aby * bcx) / d;
    }
  }

  // ---------- 3. speed profile on a path (needs KQ) ----------
  function profile() {
    const v = new Float64Array(n);
    for (let i = 0; i < n; i++) v[i] = Math.min(VMAX, Math.sqrt(GRIP / Math.max(Math.abs(KQ[i]), 1e-4)));
    for (let it = 0; it < 5; it++) {
      // backwards: cannot be faster than braking allows
      for (let i = n - 1; i >= 0; i--) {
        const j = (i + 1) % n;
        const kk = Math.abs(KQ[i]);
        const vc = Math.min(VMAX, Math.sqrt(GRIP / Math.max(kk, 1e-4)));
        const vi = Math.min(v[i], vc);
        const lat = vi * vi * kk;
        const ab = (lat >= GRIP ? 0 : Math.min(BRAKE, Math.sqrt(GRIP * GRIP - lat * lat))) + DRAG * vi * vi;
        v[i] = Math.min(vc, Math.sqrt(v[j] * v[j] + 2 * ab * DS));
      }
      // forwards: cannot be faster than the engine allows
      for (let i = 0; i < n; i++) {
        const j = (i - 1 + n) % n;
        const kk = Math.abs(KQ[i]);
        const vc = Math.min(VMAX, Math.sqrt(GRIP / Math.max(kk, 1e-4)));
        const vi = Math.min(v[i], vc);
        let ae = Math.min(ENGINE, POWER / Math.max(v[j], 1)) - DRAG * v[j] * v[j];
        const lat = vi * vi * kk;
        const gs = lat >= GRIP ? 0 : Math.sqrt(GRIP * GRIP - lat * lat);
        if (ae > gs) ae = gs;
        if (ae < 0) ae = 0;
        v[i] = Math.min(v[i], vc, Math.sqrt(v[j] * v[j] + 2 * ae * DS));
      }
    }
    return v;
  }

  // ---------- 4. corners ----------
  const kthr = 1 / 55;
  const corners = [];
  {
    let i = 0;
    while (i < n) {
      if (Math.abs(K[i]) <= kthr) { i++; continue; }
      const sigma = Math.sign(K[i]);
      let j = i + 1;
      while (j < n) {
        if (Math.sign(K[j]) !== sigma) break;
        if (Math.abs(K[j]) < kthr * 0.5) {
          let k2 = j, found = false;
          for (; k2 < j + 50 && k2 < n; k2++)
            if (Math.sign(K[k2]) === sigma && Math.abs(K[k2]) > kthr) { found = true; break; }
          if (!found) break;
          j = k2; continue;
        }
        j++;
      }
      const i0 = i, i1 = j - 1, lc = i1 - i0 + 1;
      if (lc >= 5) {
        let ia = i0;
        for (let k = i0; k <= i1; k++) if (Math.abs(K[k]) > Math.abs(K[ia])) ia = k;
        let th = 0;
        for (let k = i0; k <= i1; k++) th += K[k] * DS;
        if (Math.abs(th) >= 0.12) corners.push({ i0, i1, ia, sigma, R: 1 / Math.abs(K[ia]) });
      }
      i = j;
    }
  }
  // window sizes: B1 = entry/exit blend past the corner, B2 = ramp back to centre
  for (const c of corners) {
    const lc = c.i1 - c.i0 + 1;
    c.B1 = Math.max(8, Math.min(40, Math.round(0.35 * lc)));
    c.B2 = Math.max(12, Math.min(80, Math.round(0.8 * lc)));
  }
  // bound the overlap between neighbour windows (the line is assembled as a
  // sum of contributions, so overlap is legal; large overlap just makes the
  // isolated window evaluations less accurate)
  for (let i = 0; i + 1 < corners.length; i++) {
    const a = corners[i], b = corners[i + 1];
    for (let pass = 0; pass < 300; pass++) {
      const end = a.i1 + a.B1 + a.B2, start = b.i0 - b.B1 - b.B2;
      if (end <= start - 1 + 20) break;
      if (a.B2 <= 4 && b.B2 <= 4) break;
      if (a.B2 > 4) a.B2--;
      if (b.B2 > 4) b.B2--;
    }
  }
  // the entry/exit edge amplitude scales with the ramp room actually left
  for (const c of corners) c.ampOut = 6 * clamp(c.B2 / 12, 0, 1);

  let VBASE = null;
  const ixw = (A0, p, nn) => { let r = (A0 + p) % nn; return r < 0 ? r + nn : r; };

  // the corner's window offsets for a candidate apex offset (aApex = -1: baseline)
  function cornerOffsets(c, aApex) {
    const A0 = c.i0 - c.B2 - c.B1, A4 = c.i1 + c.B2 + c.B1;
    const W = A4 - A0 + 1;
    const off = new Float64Array(W);
    if (aApex >= 0) {
      const s = c.sigma, A1 = c.i0 - c.B1, A2 = c.ia, A3 = c.i1 + c.B1;
      const anch = [[A0, 0], [A1, -c.ampOut * s], [A2, aApex * s], [A3, -c.ampOut * s], [A4, 0]];
      for (let t = 0; t < 4; t++) {
        const p0 = anch[t][0], v0 = anch[t][1], p1 = anch[t + 1][0], v1 = anch[t + 1][1];
        for (let p = p0; p < p1; p++) {
          const u = (p - p0) / (p1 - p0);
          off[p - A0] = v0 + (v1 - v0) * (1 - Math.cos(Math.PI * u)) * 0.5;
        }
      }
      off[W - 1] = 0;
    }
    return { A0, W, off };
  }

  // time of the corner window for a candidate apex offset
  function cornerTime(c, aApex) {
    const A0 = c.i0 - c.B2 - c.B1, A1 = c.i0 - c.B1, A2 = c.ia, A3 = c.i1 + c.B1, A4 = c.i1 + c.B2 + c.B1;
    if (!(A0 < A1 && A1 < A2 && A2 < A3 && A3 < A4)) return Infinity;
    const { W, off } = cornerOffsets(c, aApex);
    const qx = new Float64Array(W), qy = new Float64Array(W), qk = new Float64Array(W);
    for (let p = 0; p < W; p++) {
      const i = ixw(A0, p, n);
      qx[p] = X[i] - TY[i] * off[p];
      qy[p] = Y[i] + TX[i] * off[p];
    }
    let maxk = 0;
    const w = 6;
    for (let p = 0; p < W; p++) {
      const a = (p - w + W) % W, c2 = (p + w) % W;
      const abx = qx[p] - qx[a], aby = qy[p] - qy[a];
      const bcx = qx[c2] - qx[p], bcy = qy[c2] - qy[p];
      const acx = qx[c2] - qx[a], acy = qy[c2] - qy[a];
      const d = Math.hypot(abx, aby) * Math.hypot(bcx, bcy) * Math.hypot(acx, acy);
      const k = d < 1e-9 ? 0 : 2 * (abx * bcy - aby * bcx) / d;
      qk[p] = k;
      const ak = Math.abs(k);
      if (ak > maxk) maxk = ak;
    }
    if (maxk > MAXC_OK + 0.012) { c.maxkSeen = Math.max(c.maxkSeen || 0, maxk); return Infinity; }  // not drivable
    const v = new Float64Array(W);
    v[0] = VBASE[ixw(A0, 0, n)]; v[W - 1] = VBASE[ixw(A0, W - 1, n)];
    for (let it = 0; it < 3; it++) {
      for (let p = W - 2; p >= 0; p--) {
        const kk = Math.abs(qk[p]);
        const vc = Math.min(VMAX, Math.sqrt(GRIP / Math.max(kk, 1e-4)));
        const vi = Math.min(v[p], vc);
        const lat = vi * vi * kk;
        const ab = (lat >= GRIP ? 0 : Math.min(BRAKE, Math.sqrt(GRIP * GRIP - lat * lat))) + DRAG * vi * vi;
        v[p] = Math.min(vc, Math.sqrt(v[p + 1] * v[p + 1] + 2 * ab * DS));
      }
      for (let p = 1; p < W; p++) {
        const kk = Math.abs(qk[p]);
        const vc = Math.min(VMAX, Math.sqrt(GRIP / Math.max(kk, 1e-4)));
        const vi = Math.min(v[p], vc);
        let ae = Math.min(ENGINE, POWER / Math.max(v[p - 1], 1)) - DRAG * v[p - 1] * v[p - 1];
        const lat = vi * vi * kk;
        const gs = lat >= GRIP ? 0 : Math.sqrt(GRIP * GRIP - lat * lat);
        if (ae > gs) ae = gs;
        if (ae < 0) ae = 0;
        v[p] = Math.min(v[p], vc, Math.sqrt(v[p - 1] * v[p - 1] + 2 * ae * DS));
      }
    }
    let t = 0;
    for (let p = 0; p < W; p++) t += DS / Math.max(v[p], 2);
    return t;
  }

  function searchCorners() {
    for (const c of corners) {
      const A0 = c.i0 - c.B2 - c.B1, A1 = c.i0 - c.B1, A2 = c.ia, A3 = c.i1 + c.B1, A4 = c.i1 + c.B2 + c.B1;
      if (!(A0 < A1 && A1 < A2 && A2 < A3 && A3 < A4)) { c.chose = -1; continue; }
      const aps = [0, 2, 4, 6];
      const tight = c.R - 5.6;
      if (tight > 0.4 && tight < 5.9) aps.push(tight);
      if (tight > 0.4 && tight < 5.9) aps.push(clamp(tight * 0.6, 0.4, 5.9));
      const uniq = [];
      for (const a of aps) if (!uniq.some(b => Math.abs(a - b) < 0.35)) uniq.push(a);
      let best = Infinity, bestA = -1;
      const dbgTimes = [];
      for (const a of uniq) {
        const t = cornerTime(c, a);
        dbgTimes.push([a, Number(t.toFixed(2))]);
        if (t < best) { best = t; bestA = a; }
      }
      const tBase = cornerTime(c, -1);
      dbgTimes.push([-1, Number(tBase.toFixed(2))]);
      if (tBase < best) bestA = -1;
      c.dbgTimes = dbgTimes;
      c.chose = bestA;
      const { W, off } = cornerOffsets(c, bestA);
      c.winA0 = A0; c.winW = W; c.winOff = off;  // kept for assembly (summed)
    }
  }

  // assemble the line: sum of the chosen per-corner contributions, capped
  function assembleLine() {
    o.fill(0);
    for (const c of corners) {
      if (c.chose < 0 || !c.winOff) continue;
      for (let p = 0; p < c.winW; p++) o[ixw(c.winA0, p, n)] += c.winOff[p];
    }
    for (let i = 0; i < n; i++) o[i] = 5.85 * Math.tanh(o[i] / 5.85);
  }

  // push the line to the inside wherever it curves tighter than the car can follow
  function fixFeasibility() {
    for (let pass = 0; pass < 60; pass++) {
      let worst = 0, wi = -1;
      for (let i = 0; i < n; i++) {
        const kk = Math.abs(KQ[i]);
        if (kk > MAXC_OK && kk > worst) { worst = kk; wi = i; }
      }
      if (wi < 0) break;
      const dir = Math.sign(KQ[wi]);
      for (let k = -6; k <= 6; k++) {
        const i = (wi + k + n) % n;
        o[i] = clamp(o[i] + dir * 0.4 * (1 - Math.abs(k) / 7), -5.9, 5.9);
      }
      buildPath();
    }
  }

  // ---------- 5. build: line, then profile, iterate ----------
  buildPath();
  VBASE = profile();
  searchCorners();
  assembleLine();
  buildPath();
  VBASE = profile();
  searchCorners();
  assembleLine();
  fixFeasibility();
  buildPath();
  const VPROF = profile();
  for (let i = 0; i < n; i++) VPROF[i] *= 0.99;

  // ---------- 6. the real-time driver ----------
  function drive(state) {
    try {
      let hint = (Math.round(state.at * 4) - s0) % n; // state.at lives in the unrotated grid
      if (hint < 0) hint += n;
      let bi = hint, bd = Infinity;
      for (let k = -30; k <= 30; k++) {
        const i = (hint + k + n) % n;
        const dx = QX[i] - state.x, dy = QY[i] - state.y;
        const d = dx * dx + dy * dy;
        if (d < bd) { bd = d; bi = i; }
      }
      const idx = bi;
      const v = state.speed, h = state.heading;
      const fx = Math.cos(h), fy = Math.sin(h);

      // speed target: the minimum of the profile over the braking window ahead
      let vt = VPROF[idx];
      const N = Math.round((v * v / 38 + 6) / DS);
      for (let k = 1; k <= N; k++) {
        const vv = VPROF[(idx + k) % n];
        if (vv < vt) vt = vv;
      }

      let latBias = 0, hardBrake = false;
      const others = state.others;
      if (others && others.length) {
        for (let m = 0; m < others.length; m++) {
          const oth = others[m];
          let ds = oth.at - state.at;
          if (ds > n0 / 2) ds -= n0; else if (ds < -n0 / 2) ds += n0;
          ds *= 2;
          const dpos = Math.hypot(oth.x - state.x, oth.y - state.y);
          const doff = oth.offset - state.offset;
          if (ds > 0 && ds < 50) {
            if (dpos < 9) {
              hardBrake = true;
              latBias += (doff >= 0 ? -1 : 1) * 4;
            } else if (Math.abs(doff) < 3.4) {
              if (oth.speed < v - 1.5) {
                const side = doff > 0.6 ? -1 : doff < -0.6 ? 1 : (state.offset >= 0 ? -1 : 1);
                latBias += side * 3.5 * clamp((32 - ds) / 20, 0, 1);
                vt = Math.min(vt, oth.speed + Math.max(0, ds - 8) * 0.3);
                if (ds < 14) vt = Math.min(vt, Math.max(8, oth.speed + (ds - 8) * 0.35));
              } else {
                vt = Math.min(vt, oth.speed + Math.max(0, ds - 6) * 0.4);
              }
            }
          } else if (ds < 0 && ds > -35 && dpos < 30 && Math.abs(doff) < 4.5) {
            latBias += clamp(doff, -2, 2) * 0.45;
          }
        }
      }
      // keep the (possibly biased) target on the road
      const L = clamp(9 + 0.45 * v, 12, 32);
      const ti = (idx + Math.round(L / DS)) % n;
      let tx, ty;
      if (state.grass) {
        const ci = (idx + 6) % n;
        tx = X[ci]; ty = Y[ci];
        vt = Math.min(vt, 12);
      } else {
        tx = QX[ti]; ty = QY[ti];
        const offT = o[ti] + latBias;
        if (offT > 5.6) latBias = 5.6 - o[ti];
        if (offT < -5.6) latBias = -5.6 - o[ti];
        tx += latBias * -fy; ty += latBias * fx;
      }

      const dx = tx - state.x, dy = ty - state.y;
      const fwd = dx * fx + dy * fy;
      const lat = -dx * fy + dy * fx;
      const kc = Math.abs(lat) < 0.15 ? 0 : 2 * lat / (fwd * fwd + lat * lat);
      let steer = clamp((0.5 * kc + 0.5 * KQ[idx]) / MAXC, -1, 1);

      let th;
      if (state.grass) th = -1;
      else if (hardBrake) th = -1;
      else {
        const err = vt - v;
        th = err >= -0.3 ? 1 : -clamp(-err * 0.5, 0, 1);
      }

      // keep the combined demand inside the grip budget (grass: let the sim
      // handle its 7 m/s^2 — full brake and full lock together is best there)
      if (!state.grass) {
        const lon = th < 0 ? -th * BRAKE : th * Math.min(ENGINE, POWER / Math.max(v, 1));
        const latA = v * v * MAXC * Math.abs(steer);
        const hyp = Math.hypot(lon, latA);
        if (hyp > GRIP) { const s = GRIP / hyp; th *= s; steer *= s; }
      }

      if (!Number.isFinite(steer)) steer = 0;
      if (!Number.isFinite(th)) th = 0;
      return { steer: clamp(steer, -1, 1), throttle: clamp(th, -1, 1) };
    } catch (e) {
      return { steer: 0, throttle: -1 };
    }
  }
  return drive;
}
