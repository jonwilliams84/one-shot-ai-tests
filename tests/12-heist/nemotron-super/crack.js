/* The Heist - crack.js
 *
 * Classic script (not a module). Sets globalThis.crack, a function that
 * takes one lock object and returns the answer that opens it.
 * Pure JavaScript, no libraries, no network. Works in Node and browsers.
 */
(function () {
  "use strict";

  /* ---------------- small number helpers ---------------- */
  function gcdNum(a, b) {
    a = Math.abs(a);
    b = Math.abs(b);
    while (b) {
      var t = a % b;
      a = b;
      b = t;
    }
    return a;
  }

  function gcdBig(a, b) {
    a = a < 0 ? -a : a;
    b = b < 0 ? -b : b;
    while (b !== 0n) {
      var t = a % b;
      a = b;
      b = t;
    }
    return a;
  }

  function modBig(x, m) {
    return ((x % m) + m) % m;
  }

  function modInvBig(a, m) {
    a = modBig(a, m);
    if (gcdBig(a, m) !== 1n) return null;
    var old_r = a,
      r = m,
      old_s = 1n,
      s = 0n;
    while (r !== 0n) {
      var q = old_r / r;
      var tr = r;
      r = old_r - q * r;
      old_r = tr;
      var ts = s;
      s = old_s - q * s;
      old_s = ts;
    }
    return modBig(old_s, m);
  }

  /* ---------------- 1. keypad (LCG) ---------------- */
  function solveKeypad(seen) {
    var n = seen.length;
    var s = seen.map(function (x) {
      return BigInt(x);
    });
    var d = [];
    for (var i = 0; i + 1 < n; i++) d.push(s[i + 1] - s[i]);

    var g = 0n;
    for (var i = 0; i + 2 < d.length; i++) {
      var val = d[i + 2] * d[i] - d[i + 1] * d[i + 1];
      g = gcdBig(g, val < 0 ? -val : val);
    }
    if (g === 0n) g = 1n;

    // enumerate positive divisors of g (candidate moduli m)
    var divs = [];
    for (var i = 1n; i * i <= g; i++) {
      if (g % i === 0n) {
        divs.push(i);
        if (i !== g / i) divs.push(g / i);
      }
    }
    var limit = BigInt(2) << BigInt(39); // 2^40
    var cands = [];
    for (var di = 0; di < divs.length; di++) {
      var m = divs[di];
      if (m > 0n && m < limit) cands.push(m);
    }
    // try larger moduli first (true m is usually g itself)
    cands.sort(function (a, b) {
      return a < b ? 1 : a > b ? -1 : 0;
    });

    for (var ci = 0; ci < cands.length; ci++) {
      var m = cands[ci];
      // find a from a * d[i] == d[i+1] (mod m)
      var a = null;
      for (var i = 0; i + 1 < d.length; i++) {
        if (gcdBig(d[i], m) === 1n) {
          a = modBig(d[i + 1] * modInvBig(d[i], m), m);
          break;
        }
      }
      if (a === null) {
        // degenerate: try all solutions of a*d[0] == d[1]
        var d0 = modBig(d[0], m),
          d1 = modBig(d[1], m);
        var gg = gcdBig(d0, m);
        if (d1 % gg !== 0n) continue;
        var mod = m / gg;
        var inv = modInvBig(d0 / gg, mod);
        if (inv === null) continue;
        var a0 = modBig((d1 / gg) * inv, mod);
        var ggNum = Number(gg);
        var tried = false;
        for (var t = 0; t < ggNum; t++) {
          var at = modBig(a0 + BigInt(t) * mod, m);
          var c = modBig(s[1] - at * s[0], m);
          var ok = true;
          for (var i2 = 0; i2 + 1 < n; i2++) {
            if (modBig(at * s[i2] + c, m) !== s[i2 + 1]) {
              ok = false;
              break;
            }
          }
          if (ok) {
            a = at;
            tried = true;
            break;
          }
        }
        if (!tried) continue;
      }

      var c = modBig(s[1] - a * s[0], m);
      var ok = true;
      for (var i = 0; i + 1 < n; i++) {
        if (modBig(a * s[i] + c, m) !== s[i + 1]) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;

      var last = s[n - 1];
      var out = [];
      for (var q = 0; q < 3; q++) {
        last = modBig(a * last + c, m);
        out.push(Number(last));
      }
      return out;
    }

    // fallback (should not happen with valid locks)
    return [seen[n - 1], seen[n - 1], seen[n - 1]];
  }

  /* ---------------- 2. cipher (Vigenere) ---------------- */
  var ENG_FREQ = [
    8.167, 1.492, 2.782, 4.253, 12.702, 2.228, 2.015, 6.094, 6.966, 0.153,
    0.772, 4.025, 2.406, 6.749, 7.507, 1.929, 0.095, 5.987, 6.327, 9.056,
    2.758, 0.978, 2.360, 0.150, 1.974, 0.074,
  ];

  function chiSquare(freq, n) {
    var score = 0;
    for (var i = 0; i < 26; i++) {
      var obs = freq[i];
      var exp = (n * ENG_FREQ[i]) / 100.0;
      if (exp > 0) score += ((obs - exp) * (obs - exp)) / exp;
    }
    return score;
  }

  function solveCipher(text) {
    var letters = [];
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (ch >= "A" && ch <= "Z") letters.push(ch);
    }
    var L = letters.length;

    function icOfStreamFreq(freq, m) {
      if (m < 2) return 0;
      var sum = 0;
      for (var f = 0; f < 26; f++) sum += freq[f] * (freq[f] - 1);
      return sum / (m * (m - 1));
    }
    function icOfString(str) {
      var freq = new Array(26).fill(0);
      var m = 0;
      for (var i = 0; i < str.length; i++) {
        var ch = str[i];
        if (ch >= "A" && ch <= "Z") { freq[ch.charCodeAt(0) - 65]++; m++; }
      }
      return icOfStreamFreq(freq, m);
    }
    function decryptWith(shifts, kl) {
      var out = "";
      var ki = 0;
      for (var i = 0; i < text.length; i++) {
        var ch = text[i];
        if (ch >= "A" && ch <= "Z") {
          var sh = shifts[ki % kl];
          ki++;
          out += String.fromCharCode((ch.charCodeAt(0) - 65 - sh + 26) % 26 + 65);
        } else {
          out += ch;
        }
      }
      return out;
    }
    function bestShiftsFor(kl) {
      var shifts = [];
      for (var j = 0; j < kl; j++) {
        var freq = new Array(26).fill(0);
        var m = 0;
        for (var p = j; p < L; p += kl) {
          freq[letters[p].charCodeAt(0) - 65]++;
          m++;
        }
        var bestShift = 0;
        var bestScore = Infinity;
        if (m > 0) {
          for (var s = 0; s < 26; s++) {
            var dfreq = new Array(26).fill(0);
            for (var f = 0; f < 26; f++) {
              dfreq[(f - s + 26) % 26] = freq[f];
            }
            var sc = chiSquare(dfreq, m);
            if (sc < bestScore) {
              bestScore = sc;
              bestShift = s;
            }
          }
        }
        shifts[j] = bestShift;
      }
      return shifts;
    }

    // IC per candidate key length (cipher text)
    var icByKl = [];
    for (var kl = 4; kl <= 12; kl++) {
      var sum = 0, cnt = 0;
      for (var j = 0; j < kl; j++) {
        var freq = new Array(26).fill(0);
        var m = 0;
        for (var p = j; p < L; p += kl) {
          freq[letters[p].charCodeAt(0) - 65]++;
          m++;
        }
        sum += icOfStreamFreq(freq, m);
        cnt++;
      }
      icByKl[kl] = cnt ? sum / cnt : 0;
    }

    // candidate key lengths: small ones with clearly English-like IC
    var maxIC = 0;
    for (var kl = 4; kl <= 12; kl++) if (icByKl[kl] > maxIC) maxIC = icByKl[kl];
    var threshold = Math.max(0.05, 0.6 * maxIC);
    var candidates = [];
    for (var kl = 4; kl <= 12; kl++) if (icByKl[kl] >= threshold) candidates.push(kl);
    if (candidates.length === 0) {
      var best = 4;
      for (var kl = 4; kl <= 12; kl++) if (icByKl[kl] > icByKl[best]) best = kl;
      candidates.push(best);
    }

    // Try candidates smallest first; accept first whose plaintext looks like English
    var fallback = null;
    for (var ci = 0; ci < candidates.length; ci++) {
      var kl = candidates[ci];
      var shifts = bestShiftsFor(kl);
      var out = decryptWith(shifts, kl);
      var pic = icOfString(out);
      if (pic >= 0.05) return out;
      if (fallback === null) fallback = out;
    }
    return fallback !== null ? fallback : decryptWith(bestShiftsFor(4), 4);
  }

  /* ---------------- 3. dials (Lights Out mod 5) ---------------- */
  function solveDials(n, grid) {
    var MOD = 5;
    var N = n * n;
    // equation per cell: sum of presses[self+neighbors] = (-grid) mod 5
    // Build augmented matrix rows N, cols N+1, as flat Int32Array
    var cols = N + 1;
    var mat = new Int32Array(N * cols);
    for (var r = 0; r < n; r++) {
      for (var cc = 0; cc < n; cc++) {
        var row = r * n + cc;
        var target = (-grid[r][cc]) % MOD;
        if (target < 0) target += MOD;
        mat[row * cols + N] = target;
        var cells = [
          [r, cc],
          [r - 1, cc],
          [r + 1, cc],
          [r, cc - 1],
          [r, cc + 1],
        ];
        for (var ci = 0; ci < cells.length; ci++) {
          var cr = cells[ci][0],
            c2 = cells[ci][1];
          if (cr >= 0 && cr < n && c2 >= 0 && c2 < n) {
            mat[row * cols + cr * n + c2] =
              (mat[row * cols + cr * n + c2] + 1) % MOD;
          }
        }
      }
    }

    // gaussian elimination over GF(5)
    var pivotCol = new Array(N).fill(-1);
    var prow = 0;
    for (var pc = 0; pc < N && prow < N; pc++) {
      // find row with nonzero in column pc
      var found = -1;
      for (var r = prow; r < N; r++) {
        if (mat[r * cols + pc] % MOD !== 0) {
          found = r;
          break;
        }
      }
      if (found === -1) continue;
      // swap rows prow and found
      if (found !== prow) {
        for (var c = 0; c < cols; c++) {
          var t = mat[prow * cols + c];
          mat[prow * cols + c] = mat[found * cols + c];
          mat[found * cols + c] = t;
        }
      }
      // normalize pivot row
      var pv = mat[prow * cols + pc];
      var inv = 1;
      for (var t = 1; t < MOD; t++) {
        if ((pv * t) % MOD === 1) { inv = t; break; }
      }
      for (var c = 0; c < cols; c++) {
        mat[prow * cols + c] = (mat[prow * cols + c] * inv) % MOD;
      }
      // eliminate other rows
      for (var r = 0; r < N; r++) {
        if (r === prow) continue;
        var factor = mat[r * cols + pc];
        if (factor % MOD !== 0) {
          for (var c = 0; c < cols; c++) {
            mat[r * cols + c] = (mat[r * cols + c] - factor * mat[prow * cols + c]) % MOD;
            if (mat[r * cols + c] < 0) mat[r * cols + c] += MOD;
          }
        }
      }
      pivotCol[prow] = pc;
      prow++;
    }

    var sol = new Array(N).fill(0);
    for (var r = 0; r < N; r++) {
      var pc = pivotCol[r];
      if (pc !== -1) sol[pc] = mat[r * cols + N] % MOD;
    }
    // free variables stay 0

    var out = [];
    for (var r = 0; r < n; r++) {
      var row = [];
      for (var cc = 0; cc < n; cc++) row.push(sol[r * n + cc]);
      out.push(row);
    }
    return out;
  }

  /* ---------------- 4. picture (nonogram) ---------------- */
  function genPatterns(clue, width) {
    var res = [];
    var arr = new Array(width);
    function rec(pos, runIdx, k) {
      if (pos === width) {
        if (
          (runIdx === clue.length && k === 0) ||
          (runIdx === clue.length - 1 && k === clue[runIdx])
        ) {
          res.push(arr.join(""));
        }
        return;
      }
      // try '.'
      if (cellDot(runIdx, k, clue)) {
        arr[pos] = ".";
        rec(pos + 1, k === 0 ? runIdx : runIdx + 1, 0);
      }
      // try '#'
      if (runIdx < clue.length && k + 1 <= clue[runIdx]) {
        arr[pos] = "#";
        rec(pos + 1, runIdx, k + 1);
      }
    }
    function cellDot(runIdx, k, clue) {
      if (k === 0) return true;
      return runIdx < clue.length && k === clue[runIdx];
    }
    rec(0, 0, 0);
    return res;
  }

  function colViable(col, clue) {
    // col: array of 'h'('.')/'f'('#')/'u'(unknown), top to bottom
    var h = col.length;
    var states = { "0,0": true };
    for (var pos = 0; pos < h; pos++) {
      var cell = col[pos];
      var isDot = cell === "." || cell === "u";
      var isFill = cell === "#" || cell === "u";
      var next = {};
      for (var st in states) {
        var parts = st.split(",");
        var ri = +parts[0];
        var k = +parts[1];
        if (isDot) {
          if (k === 0) {
            next[ri + ",0"] = true;
          } else if (ri < clue.length && k === clue[ri]) {
            next[(ri + 1) + ",0"] = true;
          }
        }
        if (isFill) {
          if (ri < clue.length && k + 1 <= clue[ri]) {
            next[ri + "," + (k + 1)] = true;
          }
        }
      }
      states = next;
      var any = false;
      for (var k in states) { any = true; break; }
      if (!any) return false;
    }
    for (var st in states) {
      var parts = st.split(",");
      var ri = +parts[0];
      var k = +parts[1];
      if (ri === clue.length && k === 0) return true;
      if (ri === clue.length - 1 && k === clue[ri]) return true;
    }
    return false;
  }

  function solvePicture(rows, cols) {
    var h = rows.length,
      w = cols.length;
    var rowCands = [];
    for (var r = 0; r < h; r++) rowCands.push(genPatterns(rows[r], w));

    var assigned = [];
    for (var r = 0; r < h; r++) assigned.push(null); // null = unassigned
    var nodeCount = 0;
    var maxNodes = 500000;

    function rec() {
      nodeCount++;
      if (nodeCount > maxNodes) return null;
      // find unassigned row with fewest viable candidates
      var bestRow = -1;
      var bestCands = null;
      var bestCount = Infinity;
      for (var r = 0; r < h; r++) {
        if (assigned[r] !== null) continue;
        var viable = [];
        for (var ci = 0; ci < rowCands[r].length; ci++) {
          var pat = rowCands[r][ci];
          // check column viability if we place pat at row r
          var ok = true;
          for (var c = 0; c < w; c++) {
            // build col view: assigned cells + this row's cell
            // we only need cells in assigned rows plus (r,c)=pat[c]
            // check via colViable on a sparse column
            if (!colPatViable(c, r, pat[c])) {
              ok = false;
              break;
            }
          }
          if (ok) viable.push(pat);
        }
        if (viable.length === 0) return null; // dead end
        if (viable.length < bestCount) {
          bestCount = viable.length;
          bestRow = r;
          bestCands = viable;
          if (bestCount === 1) break;
        }
      }
      if (bestRow === -1) {
        // all assigned -> solution
        return assigned.slice();
      }
      for (var vi = 0; vi < bestCands.length; vi++) {
        assigned[bestRow] = bestCands[vi];
        var res = rec();
        if (res) return res;
        assigned[bestRow] = null;
      }
      return null;
    }

    function colPatViable(c, rowIdx, ch) {
      // build column c: cells for assigned rows (their char at c), plus (rowIdx,c)=ch, others unknown
      var col = [];
      for (var rr = 0; rr < h; rr++) {
        if (assigned[rr] === null) {
          if (rr === rowIdx) col.push(ch);
          else col.push("u");
        } else {
          col.push(assigned[rr][c]);
        }
      }
      return colViable(col, cols[c]);
    }

    var result = rec();
    if (!result) return [];
    return result;
  }

  /* ---------------- 5. lasers ---------------- */
  function reflectDir(dir, mirror) {
    // dir [dr,dc]; mirror '/' or '\\'
    var dr = dir[0],
      dc = dir[1];
    if (mirror === "/") return [-dc, -dr];
    return [dc, dr];
  }

  function solveLasers(grid, k) {
    var h = grid.length,
      w = grid[0].length;
    // crystal positions
    var crystals = [];
    var crystalIndex = {};
    for (var r = 0; r < h; r++) {
      for (var c = 0; c < w; c++) {
        if (grid[r][c] === "*") {
          crystalIndex[r + "," + c] = crystals.length;
          crystals.push([r, c]);
        }
      }
    }
    var totalCrystals = crystals.length;
    if (totalCrystals === 0) return [];

    var allVisitedMask = (1 << totalCrystals) - 1;

    var dirs = {
      right: [0, 1],
      down: [1, 0],
      left: [0, -1],
      up: [-1, 0],
    };

    var mirrorGrid = [];
    for (var r = 0; r < h; r++) mirrorGrid.push(new Array(w).fill(null));

    var nodeCount = 0;
    var maxNodes = 300000;
    var failed = new Set();

    function step(r, c, dir, mirrorsLeft, visitedMask, placements) {
      nodeCount++;
      if (nodeCount > maxNodes) return null;
      if (visitedMask === allVisitedMask) return placements.slice();

      var key =
        r +
        "," +
        c +
        "," +
        dir[0] +
        "," +
        dir[1] +
        "," +
        mirrorsLeft +
        "|" +
        placements
          .slice()
          .sort(function (a, b) {
            return a[0] - b[0] || a[1] - b[1];
          })
          .join(";") +
        "|" +
        visitedMask;
      if (failed.has(key)) return null;

      var nr = r + dir[0],
        nc = c + dir[1];
      if (nr < 0 || nr >= h || nc < 0 || nc >= w) {
        // beam exits
        if (visitedMask === allVisitedMask) return placements.slice();
        failed.add(key);
        return null;
      }
      var cell = grid[nr][nc];
      var mirror = mirrorGrid[nr][nc];
      var newMask = visitedMask;
      if (cell === "*") {
        var idx = crystalIndex[nr + "," + nc];
        newMask = visitedMask | (1 << idx);
        if (newMask === allVisitedMask) return placements.slice();
      }

      if (cell === "#") {
        failed.add(key);
        return null;
      }
      if (mirror !== null) {
        var nd = reflectDir(dir, mirror);
        var res = step(nr, nc, nd, mirrorsLeft, newMask, placements);
        if (res) return res;
        failed.add(key);
        return null;
      }

      // cell is '.' empty
      // option 1: no mirror, continue straight
      var res = step(nr, nc, dir, mirrorsLeft, newMask, placements);
      if (res) return res;

      // option 2: place '/'
      if (mirrorsLeft > 0) {
        mirrorGrid[nr][nc] = "/";
        var nd = reflectDir(dir, "/");
        var np = placements.slice();
        np.push([nr, nc, "/"]);
        res = step(nr, nc, nd, mirrorsLeft - 1, newMask, np);
        mirrorGrid[nr][nc] = null;
        if (res) return res;
      }

      // option 3: place '\\'
      if (mirrorsLeft > 0) {
        mirrorGrid[nr][nc] = "\\";
        var nd2 = reflectDir(dir, "\\");
        var np2 = placements.slice();
        np2.push([nr, nc, "\\"]);
        res = step(nr, nc, nd2, mirrorsLeft - 1, newMask, np2);
        mirrorGrid[nr][nc] = null;
        if (res) return res;
      }

      failed.add(key);
      return null;
    }

    // beam enters left edge of row 0 heading right -> start at (0,-1) heading right
    return step(0, -1, [0, 1], k, 0, []) || [];
  }

  /* ---------------- 6. guards ---------------- */
  function lcm(a, b) {
    return (a / gcdNum(a, b)) * b;
  }

  function solveGuards(grid, guards) {
    var h = grid.length,
      w = grid[0].length;
    var start = null,
      exit = null;
    for (var r = 0; r < h; r++) {
      for (var c = 0; c < w; c++) {
        var ch = grid[r][c];
        if (ch === "S") start = [r, c];
        if (ch === "E") exit = [r, c];
      }
    }
    if (!start || !exit) return "";

    var pathLens = guards.map(function (g) {
      return g.path.length;
    });
    var L = 1;
    for (var i = 0; i < pathLens.length; i++) L = lcm(L, pathLens[i]);

    // precompute seen[tmod][r][c]
    var seen = [];
    for (var t = 0; t < L; t++) {
      var gridSeen = [];
      for (var r = 0; r < h; r++) gridSeen.push(new Uint8Array(w));
      for (var gi = 0; gi < guards.length; gi++) {
        var path = guards[gi].path;
        var plen = path.length;
        var p = path[t % plen];
        var np = path[(t + 1) % plen];
        var dr = np[0] - p[0];
        var dc = np[1] - p[1];
        // mark own square
        gridSeen[p[0]][p[1]] = 1;
        if (dr !== 0 || dc !== 0) {
          // walk up to 4 squares ahead
          var cr = p[0] + dr;
          var cc = p[1] + dc;
          for (var step = 0; step < 4; step++) {
            if (cr < 0 || cr >= h || cc < 0 || cc >= w) break;
            if (grid[cr][cc] === "#") break;
            gridSeen[cr][cc] = 1;
            cr += dr;
            cc += dc;
          }
        }
      }
      seen.push(gridSeen);
    }

    // guard position at tick t
    function guardPos(gi, t) {
      var path = guards[gi].path;
      return path[t % path.length];
    }

    // BFS over (r, c, tmod)
    var startKey = start[0] + "," + start[1] + ",0";
    if (seen[0][start[0]][start[1]]) return ""; // start already seen

    var queue = [{ r: start[0], c: start[1], tmod: 0, path: "" }];
    var visited = new Set();
    visited.add(startKey);

    var moves = [
      ["U", -1, 0],
      ["D", 1, 0],
      ["L", 0, -1],
      ["R", 0, 1],
      ["W", 0, 0],
    ];

    while (queue.length) {
      var cur = queue.shift();
      if (cur.r === exit[0] && cur.c === exit[1]) return cur.path;
      var nextT = (cur.tmod + 1) % L;
      var seenNext = seen[nextT];
      for (var mi = 0; mi < moves.length; mi++) {
        var name = moves[mi][0];
        var dr = moves[mi][1];
        var dc = moves[mi][2];
        var nr = cur.r + dr;
        var nc = cur.c + dc;
        if (nr < 0 || nr >= h || nc < 0 || nc >= w) continue;
        var cell = grid[nr][nc];
        if (cell === "#") continue;
        // swap check
        var swapped = false;
        for (var gi = 0; gi < guards.length; gi++) {
          var gA = guardPos(gi, cur.tmod);
          var gB = guardPos(gi, nextT);
          if (cur.r === gB[0] && cur.c === gB[1] && nr === gA[0] && nc === gA[1]) {
            swapped = true;
            break;
          }
        }
        if (swapped) continue;
        if (seenNext[nr][nc]) continue;
        var nk = nr + "," + nc + "," + nextT;
        if (visited.has(nk)) continue;
        visited.add(nk);
        queue.push({ r: nr, c: nc, tmod: nextT, path: cur.path + name });
      }
    }
    return ""; // no solution found
  }

  /* ---------------- 7. crates (Sokoban) ---------------- */
  function solveCrates(grid) {
    var h = grid.length,
      w = grid[0].length;
    var startP = null;
    var crates = [];
    var targets = [];
    var cellType = []; // base floor/wall/target without player/crate
    for (var r = 0; r < h; r++) {
      var row = [];
      for (var c = 0; c < w; c++) {
        var ch = grid[r][c];
        if (ch === "@") {
          startP = [r, c];
          row.push(" ");
        } else if (ch === "+") {
          startP = [r, c];
          row.push(".");
        } else if (ch === "$") {
          crates.push([r, c]);
          row.push(" ");
        } else if (ch === "*") {
          crates.push([r, c]);
          row.push(".");
        } else if (ch === ".") {
          targets.push([r, c]);
          row.push(".");
        } else if (ch === "#") {
          row.push("#");
        } else {
          row.push(" ");
        }
      }
      cellType.push(row);
    }
    if (!startP) return "";

    var targetSet = {};
    for (var i = 0; i < targets.length; i++) targetSet[targets[i][0] + "," + targets[i][1]] = true;

    function cratesKey(cs) {
      var arr = cs.slice().sort(function (a, b) {
        return a[0] - b[0] || a[1] - b[1];
      });
      var s = "";
      for (var i = 0; i < arr.length; i++) s += arr[i][0] + "," + arr[i][1] + ";";
      return s;
    }
    function allOnTarget(cs) {
      for (var i = 0; i < cs.length; i++)
        if (!targetSet[cs[i][0] + "," + cs[i][1]]) return false;
      return true;
    }
    function heuristic(cs) {
      // sum of min manhattan distance from each crate to any target (not on target)
      var sum = 0;
      for (var i = 0; i < cs.length; i++) {
        if (targetSet[cs[i][0] + "," + cs[i][1]]) continue;
        var best = Infinity;
        for (var j = 0; j < targets.length; j++) {
          var dist =
            Math.abs(cs[i][0] - targets[j][0]) +
            Math.abs(cs[i][1] - targets[j][1]);
          if (dist < best) best = dist;
        }
        sum += best;
      }
      return sum;
    }
    function crateInDeadlock(cs, cr, cc) {
      if (targetSet[cr + "," + cc]) return false;
      var up = cellType[cr - 1] && cellType[cr - 1][cc];
      var down = cellType[cr + 1] && cellType[cr + 1][cc];
      var left = cellType[cr][cc - 1];
      var right = cellType[cr][cc + 1];
      var upWall = up === "#";
      var downWall = down === "#";
      var leftWall = left === "#";
      var rightWall = right === "#";
      // corner deadlock
      if ((upWall && leftWall) || (upWall && rightWall) || (downWall && leftWall) || (downWall && rightWall))
        return true;
      return false;
    }

    var moves = [
      ["U", -1, 0],
      ["D", 1, 0],
      ["L", 0, -1],
      ["R", 0, 1],
    ];

    // A*
    var openList = [];
    function push(state) {
      openList.push(state);
    }
    function pop() {
      // pop min f
      var bestIdx = 0;
      for (var i = 1; i < openList.length; i++) {
        if (openList[i].f < openList[bestIdx].f) bestIdx = i;
      }
      return openList.splice(bestIdx, 1)[0];
    }

    var startCrates = crates.slice();
    var startState = {
      pr: startP[0],
      pc: startP[1],
      crates: startCrates,
      g: 0,
      h: heuristic(startCrates),
      path: "",
    };
    startState.f = startState.g + startState.h;
    push(startState);
    var closed = new Set();

    var nodeLimit = 300000;
    var nodes = 0;
    while (openList.length) {
      nodes++;
      if (nodes > nodeLimit) break;
      var cur = pop();
      if (allOnTarget(cur.crates)) return cur.path;
      var key = cur.pr + "," + cur.pc + "#" + cratesKey(cur.crates);
      if (closed.has(key)) continue;
      closed.add(key);

      for (var mi = 0; mi < moves.length; mi++) {
        var name = moves[mi][0];
        var dr = moves[mi][1];
        var dc = moves[mi][2];
        var nr = cur.pr + dr;
        var nc = cur.pc + dc;
        if (nr < 0 || nr >= h || nc < 0 || nc >= w) continue;
        var here = cellType[nr][nc];
        if (here === "#") continue;
        // is there a crate at (nr,nc)?
        var crateIdx = -1;
        for (var ci = 0; ci < cur.crates.length; ci++) {
          if (cur.crates[ci][0] === nr && cur.crates[ci][1] === nc) {
            crateIdx = ci;
            break;
          }
        }
        var ncrates = cur.crates;
        var npr = nr,
          npc = nc;
        if (crateIdx >= 0) {
          // push
          var br = nr + dr;
          var bc = nc + dc;
          if (br < 0 || br >= h || bc < 0 || bc >= w) continue;
          var beyond = cellType[br][bc];
          if (beyond === "#") continue;
          var crateBeyond = false;
          for (var ci2 = 0; ci2 < cur.crates.length; ci2++) {
            if (ci2 !== crateIdx && cur.crates[ci2][0] === br && cur.crates[ci2][1] === bc) {
              crateBeyond = true;
              break;
            }
          }
          if (crateBeyond) continue;
          ncrates = cur.crates.slice();
          ncrates[crateIdx] = [br, bc];
          if (crateInDeadlock(ncrates, br, bc)) continue;
        }
        var nkey = npr + "," + npc + "#" + cratesKey(ncrates);
        if (closed.has(nkey)) continue;
        var g = cur.g + 1;
        var hh = heuristic(ncrates);
        push({ pr: npr, pc: npc, crates: ncrates, g: g, h: hh, f: g + hh, path: cur.path + name });
      }
    }
    return "";
  }

  /* ---------------- 8. loot (2D knapsack) ---------------- */
  function solveLoot(W, V, items) {
    var n = items.length;
    // choose DP if W*V reasonable, else meet-in-the-middle
    var cells = (W + 1) * (V + 1);
    if (cells <= 4000000 && n <= 200) {
      return solveLootDP(W, V, items);
    }
    return solveLootMITM(W, V, items);
  }

  function solveLootDP(W, V, items) {
    var n = items.length;
    var cols = V + 1;
    // dp[w][v] = max gold; parent[w][v] = item index that last improved it, or -1
    var dp = new Int32Array((W + 1) * cols);
    var parent = new Int16Array((W + 1) * cols);
    for (var i = 0; i < parent.length; i++) parent[i] = -1;
    for (var it = 0; it < n; it++) {
      var wi = items[it].w;
      var vi = items[it].v;
      var gi = items[it].gold;
      for (var ww = W; ww >= wi; ww--) {
        var base = ww * cols;
        var basePrev = (ww - wi) * cols;
        for (var vv = V; vv >= vi; vv--) {
          var cand = dp[basePrev + (vv - vi)] + gi;
          if (cand > dp[base + vv]) {
            dp[base + vv] = cand;
            parent[base + vv] = it;
          }
        }
      }
    }
    // find best state
    var bestW = 0,
      bestV = 0,
      bestGold = -1;
    for (var ww = 0; ww <= W; ww++) {
      var base = ww * cols;
      for (var vv = 0; vv <= V; vv++) {
        if (dp[base + vv] > bestGold) {
          bestGold = dp[base + vv];
          bestW = ww;
          bestV = vv;
        }
      }
    }
    // reconstruct
    var chosen = [];
    var ww = bestW,
      vv = bestV;
    while (true) {
      var it = parent[ww * cols + vv];
      if (it === -1) break;
      chosen.push(it);
      ww -= items[it].w;
      vv -= items[it].v;
    }
    chosen.sort(function (a, b) {
      return a - b;
    });
    return chosen;
  }

  function solveLootMITM(W, V, items) {
    var n = items.length;
    var half = n >> 1;
    var A = items.slice(0, half);
    var B = items.slice(half);

    function enumerate(sub) {
      var m = sub.length;
      var out = [];
      for (var mask = 0; mask < 1 << m; mask++) {
        var w = 0,
          v = 0,
          g = 0;
        for (var i = 0; i < m; i++) {
          if (mask & (1 << i)) {
            w += sub[i].w;
            v += sub[i].v;
            g += sub[i].gold;
          }
        }
        if (w <= W && v <= V) out.push({ w: w, v: v, g: g, mask: mask });
      }
      return out;
    }

    var SA = enumerate(A);
    var SB = enumerate(B);

    // prune SB to Pareto-optimal: for given (w,v) keep max g; remove dominated
    // sort by w asc, then v asc, then g desc
    SB.sort(function (a, b) {
      if (a.w !== b.w) return a.w - b.w;
      if (a.v !== b.v) return a.v - b.v;
      return b.g - a.g;
    });
    // build Pareto frontier: as w increases, v must strictly decrease and g strictly increase
    var frontier = [];
    var minV = Infinity;
    var maxG = -1;
    // We want: no other point has w'<=w, v'<=v, g'>=g (dominated).
    // Sort by w asc. Track best (max g) for v<=current? 2D. Simpler: keep points where
    // as we sweep w ascending, a point is kept only if its g is greater than max g seen
    // among points with v <= its v... complex. Do O(|SB|^2) prune if small.
    var pareto = [];
    for (var i = 0; i < SB.length; i++) {
      var dominated = false;
      for (var j = 0; j < SB.length; j++) {
        if (i === j) continue;
        if (
          SB[j].w <= SB[i].w &&
          SB[j].v <= SB[i].v &&
          SB[j].g >= SB[i].g &&
          (SB[j].w < SB[i].w || SB[j].v < SB[i].v || SB[j].g > SB[i].g || j < i)
        ) {
          dominated = true;
          break;
        }
      }
      if (!dominated) pareto.push(SB[i]);
    }
    // sort pareto by w asc for sweeping
    pareto.sort(function (a, b) {
      return a.w - b.w;
    });

    // coordinate compress v of pareto
    var vvals = [];
    for (var i = 0; i < pareto.length; i++) vvals.push(pareto[i].v);
    vvals.sort(function (a, b) {
      return a - b;
    });
    // unique
    var uniqV = [];
    for (var i = 0; i < vvals.length; i++) if (i === 0 || vvals[i] !== vvals[i - 1]) uniqV.push(vvals[i]);
    var vIndex = {};
    for (var i = 0; i < uniqV.length; i++) vIndex[uniqV[i]] = i;

    // Fenwick for prefix max over v (we query v <= Vrem)
    // We'll process queries offline sorted by remaining W.
    var queries = [];
    for (var ai = 0; ai < SA.length; ai++) {
      var remW = W - SA[ai].w;
      var remV = V - SA[ai].v;
      if (remW < 0 || remV < 0) continue;
      queries.push({ remW: remW, remV: remV, ai: ai });
    }
    queries.sort(function (a, b) {
      return a.remW - b.remW;
    });

    var bitSize = uniqV.length;
    var bit = new Array(bitSize + 1).fill(-1);
    // also store which pareto index achieves the max
    var bitIdx = new Array(bitSize + 1).fill(-1);
    function bitUpdate(pos, val, idx) {
      for (var i = pos + 1; i <= bitSize; i += i & -i) {
        if (val > bit[i]) {
          bit[i] = val;
          bitIdx[i] = idx;
        }
      }
    }
    function bitQuery(pos) {
      // max over [0..pos]
      var best = -1;
      var bestIdx = -1;
      for (var i = pos + 1; i > 0; i -= i & -i) {
        if (bit[i] > best) {
          best = bit[i];
          bestIdx = bitIdx[i];
        }
      }
      return { g: best, idx: bestIdx };
    }

    var bestTotal = -1;
    var bestAMask = 0;
    var bestBIdx = -1;
    var pi = 0;
    for (var qi = 0; qi < queries.length; qi++) {
      var q = queries[qi];
      while (pi < pareto.length && pareto[pi].w <= q.remW) {
        var p = pareto[pi];
        var pos = vIndex[p.v];
        bitUpdate(pos, p.g, pi);
        pi++;
      }
      // find largest v index with v <= q.remV
      // binary search in uniqV
      var lo = 0,
        hi = uniqV.length - 1,
        vpos = -1;
      while (lo <= hi) {
        var mid = (lo + hi) >> 1;
        if (uniqV[mid] <= q.remV) {
          vpos = mid;
          lo = mid + 1;
        } else {
          hi = mid - 1;
        }
      }
      if (vpos >= 0) {
        var qr = bitQuery(vpos);
        if (qr.idx !== -1) {
          var total = SA[q.ai].g + qr.g;
          if (total > bestTotal) {
            bestTotal = total;
            bestAMask = SA[q.ai].mask;
            bestBIdx = qr.idx;
          }
        }
      }
    }

    var chosen = [];
    if (bestBIdx !== -1) {
      var bMask = pareto[bestBIdx].mask;
      for (var i = 0; i < B.length; i++) {
        if (bMask & (1 << i)) chosen.push(half + i);
      }
    }
    for (var i = 0; i < A.length; i++) {
      if (bestAMask & (1 << i)) chosen.push(i);
    }
    chosen.sort(function (a, b) {
      return a - b;
    });
    return chosen;
  }

  /* ---------------- dispatch ---------------- */
  function crack(lock) {
    var t = lock && lock.type;
    if (t === "keypad") return solveKeypad(lock.seen);
    if (t === "cipher") return solveCipher(lock.text);
    if (t === "dials") return solveDials(lock.n, lock.grid);
    if (t === "picture") return solvePicture(lock.rows, lock.cols);
    if (t === "lasers") return solveLasers(lock.grid, lock.mirrors);
    if (t === "guards") return solveGuards(lock.grid, lock.guards);
    if (t === "crates") return solveCrates(lock.grid);
    if (t === "loot") return solveLoot(lock.weight, lock.volume, lock.items);
    return null;
  }

  globalThis.crack = crack;
})();
