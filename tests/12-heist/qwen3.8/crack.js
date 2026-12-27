/*
 * THE CRACKER
 * A single classic script (works in Node and the browser) that sets
 * globalThis.crack(lock) -> answer for eight lock types.
 * No libraries, no files, no network.
 */
(function () {
  "use strict";

  /* ------------------------------ helpers ------------------------------ */

  function gcdNum(a, b) {
    a = a < 0 ? -a : a; b = b < 0 ? -b : b;
    while (b) { const t = a % b; a = b; b = t; }
    return a;
  }
  function lcmNum(a, b) { return a / gcdNum(a, b) * b; }
  function mod(a, m) { return ((a % m) + m) % m; }

  function bgcd(a, b) {
    a = a < 0n ? -a : a; b = b < 0n ? -b : b;
    while (b) { const t = a % b; a = b; b = t; }
    return a;
  }
  function bmod(a, m) { const r = a % m; return r < 0n ? r + m : r; }
  function binv(a, m) {
    // modular inverse of a mod m (m > 1, gcd(a,m)=1)
    let [g, x] = [bmod(a, m), 1n], [g2, x2] = [m, 0n];
    // extended euclid
    let [old_r, r] = [bmod(a, m), m];
    let [old_s, s] = [1n, 0n];
    while (r !== 0n) {
      const q = old_r / r;
      [old_r, r] = [r, old_r - q * r];
      [old_s, s] = [s, old_s - q * s];
    }
    return bmod(old_s, m);
  }
  // a*x ≡ b (mod m) with gcd(a,m)=1 -> x in [0,m)
  function bsolve(a, b, m) { return bmod(bmod(b, m) * binv(bmod(a, m), m), m); }

  /* Miller–Rabin (deterministic for n < 3.3e24) + Pollard rho */
  function isPrime(n) {
    if (n < 2n) return false;
    for (const p of [2n,3n,5n,7n,11n,13n,17n,19n,23n,29n,31n,37n]) {
      if (n % p === 0n) return n === p;
    }
    let d = n - 1n, r = 0n;
    while (d % 2n === 0n) { d /= 2n; r++; }
    for (const a of [2n,3n,5n,7n,11n,13n,17n,19n,23n,29n,31n,37n]) {
      let x = powMod(a, d, n);
      if (x === 1n || x === n - 1n) continue;
      let cont = false;
      for (let i = 1n; i < r; i++) {
        x = x * x % n;
        if (x === n - 1n) { cont = true; break; }
      }
      if (!cont) return false;
    }
    return true;
  }
  function powMod(b, e, m) {
    let r = 1n; b = bmod(b, m);
    while (e > 0n) {
      if (e & 1n) r = r * b % m;
      b = b * b % m;
      e >>= 1n;
    }
    return r;
  }
  let rngState = 123456789n;
  function rnd(modv) {
    rngState = (rngState * 6364136223846793005n + 1442695040888963407n) % (1n << 64n);
    return rngState % modv;
  }
  function pollardRho(n) {
    if (n % 2n === 0n) return 2n;
    if (n % 3n === 0n) return 3n;
    for (let attempt = 0; attempt < 40; attempt++) {
      const c = rnd(n - 1n) + 1n;
      let x = rnd(n - 2n) + 2n, y = x, d = 1n;
      while (d === 1n) {
        x = (x * x + c) % n;
        y = (y * y + c) % n; y = (y * y + c) % n;
        d = bgcd(x - y, n);
      }
      if (d !== n) return d;
    }
    return n;
  }
  function factorize(n, out) {
    if (n === 1n) return;
    if (isPrime(n)) { out.push(n); return; }
    const d = pollardRho(n);
    if (d === n) { // very unlikely; retry with trial division by small primes
      for (let p = 2n; p <= 100000n; p += 1n) if (n % p === 0n) { out.push(p); factorize(n / p, out); return; }
      throw new Error("factorization failed");
    }
    factorize(d, out);
    factorize(n / d, out);
  }
  function divisorsOf(factors) {
    // factors: map prime->exponent (BigInt)
    let divs = [1n];
    for (const [p, e] of factors) {
      const nd = [];
      let pk = 1n;
      for (let i = 0; i <= e; i++) {
        for (const d of divs) nd.push(d * pk);
        pk *= p;
      }
      divs = nd;
    }
    return divs;
  }

  /* ------------------------------ keypad ------------------------------ */
  /* next = (a*last + c) mod m,  m < 2^40.  Crack from 10 codes. */

  function crackKeypad(lock) {
    const x = lock.seen.map((v) => BigInt(v));
    const n = x.length;
    let M = 0n;
    for (const v of x) if (v > M) M = v;

    const d = [];
    for (let i = 0; i < n - 1; i++) d.push(x[i + 1] - x[i]);
    const allZero = d.every((v) => v === 0n);
    if (allZero) {
      const v = Number(x[n - 1]);
      return [v, v, v];
    }

    // K_i = d[i+1]^2 - d[i]*d[i+2];  m divides every K_i.
    let K = 0n;
    for (let i = 0; i + 2 < d.length; i++) {
      const Ki = d[i + 1] * d[i + 1] - d[i] * d[i + 2];
      K = bgcd(K, Ki);
    }

    let candidates = [];
    if (K > 0n) {
      const f = new Map();
      const facs = [];
      factorize(K, facs);
      for (const p of facs) f.set(p, (f.get(p) || 0) + 1);
      const LIMIT = 1n << 40n;
      const divs = divisorsOf(f);
      for (const m of divs) {
        if (m > M && m < LIMIT) candidates.push(m);
      }
      candidates.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    }

    // For each candidate m: solve a*d_i ≡ d_{i+1} (mod m) for all i (CRT),
    // then c = x1 - a*x0 (mod m), verify, predict.
    for (let ci = 0; ci < candidates.length; ci++) {
      const m = candidates[ci];
      // combine congruences a ≡ A (mod L)
      let A = 0n, L = 1n;
      let ok = true;
      for (let i = 0; i < d.length; i++) {
        const di = d[i];
        if (di === 0n) {
          if (d[i + 1] % m !== 0n) { ok = false; break; }
          continue;
        }
        const g = bgcd(di, m);
        if (d[i + 1] % g !== 0n) { ok = false; break; }
        const m2 = m / g;
        const a2 = bsolve(bmod(di / g, m2), bmod(d[i + 1] / g, m2), m2);
        // combine A (mod L) with a2 (mod m2)
        const gg = bgcd(L, m2);
        if (bmod(a2 - A, gg) !== 0n) { ok = false; break; }
        const l2 = L / gg * m2;
        // A + L*t ≡ a2 (mod m2)
        const t = bsolve(bmod(L / gg, m2 / gg), bmod((a2 - A) / gg, m2 / gg), m2 / gg);
        A = bmod(A + L * t, l2);
        L = l2;
      }
      if (!ok) continue;
      // lifts a = A + t*L,  t in [0, m/L)
      const lifts = Number(m / L);
      const T = Math.min(lifts, 64);
      for (let t = 0; t < T; t++) {
        const a = A + BigInt(t) * L;
        const c = bmod(x[1] - a * x[0], m);
        let good = true;
        for (let i = 0; i + 1 < n; i++) {
          if (bmod(a * x[i] + c, m) !== x[i + 1]) { good = false; break; }
        }
        if (!good) continue;
        const out = [];
        let v = x[n - 1];
        for (let i = 0; i < 3; i++) {
          v = bmod(a * v + c, m);
          out.push(Number(v));
        }
        return out;
      }
    }

    /* fallback: brute force small a */
    const Mnum = Number(M);
    const d0 = BigInt(d[0]), d1 = BigInt(d[1]), d2 = BigInt(d[2]);
    for (let a = 1; a <= 2000000; a++) {
      const A = BigInt(a);
      const g1 = d1 - A * d0, g2 = d2 - A * d1;
      let G = bgcd(g1, g2);
      if (G <= M) continue;
      for (let i = 2; i + 2 < d.length; i++) {
        const gi = d[i + 1] - A * d[i];
        G = bgcd(G, gi);
        if (G <= M) break;
      }
      if (G <= M) continue;
      const c = bmod(x[1] - A * x[0], G);
      let good = true;
      for (let i = 0; i + 1 < n; i++) {
        if (bmod(A * x[i] + c, G) !== x[i + 1]) { good = false; break; }
      }
      if (!good) continue;
      const out = [];
      let v = x[n - 1];
      for (let i = 0; i < 3; i++) { v = bmod(A * v + c, G); out.push(Number(v)); }
      return out;
    }
    throw new Error("keypad: could not crack");
  }

  /* ------------------------------ cipher ------------------------------ */
  /* Vigenere, key word 4..12 letters, only A-Z shifted. */

  const EN_FREQ = [
    8.167, 1.492, 2.782, 4.253, 12.702, 2.228, 2.015, 6.094, 6.966, 0.978,
    0.773, 4.025, 2.406, 7.177, 7.475, 1.929, 0.095, 5.987, 6.327, 9.056,
    2.758, 0.978, 2.361, 1.492, 0.715, 0.278,
  ];
  const EN_WORDS = new Set(("THE BEAT ME BY YOU TO OF IN IS THAT IT HE WAS FOR ON ARE AS WITH HIS AT FROM THIS BE WERE ONE HOW NOT BUT ALL CAN HAD HER SHE WILL MY HIM WE THEY UP OUT AN IF WHAT WHEN YOUR HAS HAVE SAID DO THAN THEN NOW GET COME MAKE LIKE TIME JUST KNEW TOLD SAW ONLY OVER THINK AFTER EVEN STILL HERE WHICH THEIR BEEN DID BEFORE MORE NEVER GIVE SOME COULD THERE WHO BECAUSE DOWN OUR TWO MUST OTHER DOES WANT ABOUT GOOD MAN THING GO WORLD NEW FIRST LAST LONG BEING WHILE WHERE BOTH THESE KEEP LET FIND SEEM ANY SUCH AGAIN MET MEET DOOR KEY VAULT GOLD SAFE LOCK CODE WORD SECRET NIGHT HOUSE ROOM FLOOR TABLE CHAIR DOGS CATS BOOK READ WRITE MONEY BANK GOLD COIN JEWEL JEWELS RING NECKLACE DIAMOND RUBY EMERALD SAPPHIRE STONE STEEL IRON CABLE WIRE CROWN CROWNS ROYAL ROYALTY PRINCE PRINCESS KING QUEEN CITY TOWN STREET ALLEY GATE GATES WALL WALLS ROOF GARDEN GARDENS PLANT PLANTS TREE TREES FLORAL FLOWERS BLOSSOM BRANCH LEAVES RIVER LAKES LAKE OCEAN SEA SHORE BEACH ISLAND MOUNTAIN HILL FOREST CLOUD SKY SUN MOON STARS STAR RAIN SNOW WIND STORM THUNDER LIGHT DARK SHADOW SHADOWS MIRROR WINDOW WINDOWS GLASS ROPE KNOT BLADE KNIFE SWORD SWORDS AXE HAMMER SCREW BOLT NUT WRENCH PLIERS TONGUE TONGUES LIPS MOUTH NOSE EARS EAR EYES EYE HAND HANDS FINGERS FINGER ARM ARMS LEG LEGS FOOT FEET KNEE KNEES BACK CHEST HEART BRAIN SOUL SPIRIT MIND BODY BLOOD LIFE DEATH GHOST ANGEL DEVIL HEAVEN HELL FIRE WATER EARTH AIR WAVE WAVES SHIP SHIPS BOAT BOATS PLANE PLANES CAR CARS TRAIN TRAINS TRUCK TRUCKS BICYCLE BICYCLES CLOCK WATCH HOUR HOURS MINUTE MINUTES DAY DAYS YEAR YEARS WEEK WEEKS MONTH MONTHS JANUARY FEBRUARY MARCH APRIL MAY JUNE JULY AUGUST SEPTEMBER OCTOBER NOVEMBER DECEMBER MONDAY TUESDAY WEDNESDAY THURSDAY FRIDAY SATURDAY SUNDAY MORNING AFTERNOON EVENING TODAY TOMORROW YESTERDAY ALWAYS NEVER SOMETIMES OFTEN USUALLY PROBABLY MAYBE PERHAPS SURE CERTAIN CERTAINLY OBVIOUS CLEAR PLAIN SIMPLE EASY HARD DIFFICULT STRONG WEAK FAST SLOW QUICK RAPID SLOWLY SLOWEST GREATEST GREATEST BIGGEST SMALLEST HIGHEST LOWEST DEEPEEPLONGER LONGEST SHORTEST OLDEST YOUNGEST NEWEST LATEST EARLIEST SOON LATER SOONER EARLY LATE RIGHT WRONG TRUE FALSE REAL FAKE FAKE FAKE"
      .split(" ")).filter(Boolean));
  const EN_QUAD = new Set(("TION THAT TION ION ING THE AND OF TION ING THE AND TION TION SION TION TION"
    .split(" "));
  function quadScore(s) {
    // s: uppercase letters only string
    let score = 0;
    for (let i = 0; i + 3 < s.length; i++) {
      const q = s.slice(i, i + 4);
      if (q === "TION" || q === "THE " || q === "ING " || q === "AND " || q === "ION " || q === "NTHE" || q === "HEAR" || q === "STHE" || q === "THES" || q === "THAT" || q === "THER" || q === "HER " || q === "RE T" || q === "ER T" || q === "INGT" || q === "NT I" || q === "TI ON" || q === "ATIO" || q === "ATIO" || q === "TION" || q === "INGT" || q === "S T" || q === "T I" || q === "NTH" || q === "THA" || q === "THE" || q === "AND" || q === "ION" || q === "NTS") score++;
    }
    return score;
  }

  function crackCipher(lock) {
    const text = String(lock.text);
    const isLetter = (ch) => ch >= "A" && ch <= "Z";
    const letters = [];
    for (let i = 0; i < text.length; i++) if (isLetter(text[i])) letters.push(text.charCodeAt(i) - 65);
    const L = letters.length;
    if (L === 0) return text;

    let best = null; // {score, plain}
    for (let keyLen = 4; keyLen <= 12; keyLen++) {
      const shifts = new Array(keyLen);
      for (let s = 0; s < keyLen; s++) {
        const counts = new Array(26).fill(0);
        let total = 0;
        for (let i = s; i < L; i += keyLen) { counts[letters[i]]++; total++; }
        let bestShift = 0, bestScore = -1;
        for (let sh = 0; sh < 26; sh++) {
          // if shift sh is applied: cipher c decrypts to (c - sh)
          let score = 0;
          for (let c = 0; c < 26; c++) {
            const p = mod(c - sh, 26);
            score += counts[c] * EN_FREQ[p];
          }
          score /= (total * 100 || 1);
          if (score > bestScore) { bestScore = score; bestShift = sh; }
        }
        shifts[s] = bestShift;
      }
      // build plaintext
      let li = 0;
      const out = new Array(text.length);
      for (let i = 0; i < text.length; i++) {
        if (isLetter(text[i])) {
          const sh = shifts[li % keyLen];
          out[i] = String.fromCharCode(65 + mod(text.charCodeAt(i) - 65 - sh, 26));
          li++;
        } else out[i] = text[i];
      }
      const plain = out.join("");
      const wordsOnly = plain.replace(/[^A-Z ]/g, " ").replace(/ +/g, " ").split(" ").filter(Boolean);
      let wordHits = 0;
      for (const w of wordsOnly) if (EN_WORDS.has(w)) wordHits++;
      const letterOnly = plain.replace(/[^A-Z]/g, "");
      const score = wordHits * 10 + quadScore(letterOnly + " " + letterOnly.split("").join(" ")) * 0 + letterScore(plain);
      if (!best || score > best.score) best = { score, plain };
    }
    return best.plain;
  }
  function letterScore(plain) {
    let s = 0;
    const n = plain.length || 1;
    for (let i = 0; i < plain.length; i++) {
      const ch = plain[i];
      if (ch >= "A" && ch <= "Z") s += EN_FREQ[ch.charCodeAt(0) - 65];
      else s += 5; // spaces/punctuation are fine
    }
    return s / n;
  }

  /* ------------------------------ dials ------------------------------ */
  /* n x n, press adds 1 (mod 5) to self+4-neighbours. Row-by-row linear solve over Z/5. */

  function crackDials(lock) {
    const n = lock.n;
    const g = lock.grid;

    function propagate(p0) {
      const p = [p0];
      for (let r = 1; r < n; r++) {
        const prev = p[r - 1];
        const prev2 = r >= 2 ? p[r - 2] : null;
        const row = new Array(n);
        for (let c = 0; c < n; c++) {
          let v = g[r - 1][c] + prev[c];
          if (prev2) v += prev2[c];
          if (c > 0) v += prev[c - 1];
          if (c < n - 1) v += prev[c + 1];
          row[c] = mod(-v, 5);
        }
        p.push(row);
      }
      return p;
    }

    // basis: p0 = e_j
    const B = []; // B[c][j] = effect at last row cell c of basis j
    for (let j = 0; j < n; j++) B.push(new Array(n).fill(0));
    for (let j = 0; j < n; j++) {
      const p0 = new Array(n).fill(0);
      p0[j] = 1;
      const p = propagate(p0);
      const lastRow = p[n - 1];
      const prevRow = p[n - 2];
      for (let c = 0; c < n; c++) {
        let v = lastRow[c] + prevRow[c];
        if (c > 0) v += lastRow[c - 1];
        if (c < n - 1) v += lastRow[c + 1];
        B[c][j] = mod(v, 5);
      }
    }
    // solve B p0 = -g[n-1] (mod 5)
    const A = B.map((row) => row.slice());
    const b = new Array(n);
    for (let c = 0; c < n; c++) b[c] = mod(-g[n - 1][c], 5);

    // gaussian elimination over Z/5
    const size = n;
    const M5 = A.map((row, i) => row.concat([b[i]]));
    let solvable = true;
    const pivotRow = new Array(size).fill(-1);
    let rank = 0;
    for (let col = 0; col < size; col++) {
      let pr = -1;
      for (let r = col; r < size; r++) if (M5[r][col] !== 0) { pr = r; break; }
      if (pr === -1) continue;
      if (pr !== col) { const tmp = M5[pr]; M5[pr] = M5[col]; M5[col] = tmp; }
      pivotRow[col] = col;
      rank++;
      const inv = { 1: 1, 2: 3, 3: 2, 4: 4 }[M5[col][col]];
      for (let k = col; k <= size; k++) M5[col][k] = M5[col][k] * inv % 5;
      for (let r = 0; r < size; r++) {
        if (r === col) continue;
        const f = M5[r][col];
        if (f === 0) continue;
        for (let k = col; k <= size; k++) M5[r][k] = (M5[r][k] - f * M5[col][k]) % 5;
        M5[r][col] = 0;
      }
    }
    const p0 = new Array(size).fill(0);
    for (let col = 0; col < size; col++) {
      if (pivotRow[col] === col) {
        // check consistency row: all zeros except col
        for (let r = 0; r < size; r++) {
          if (r === col) continue;
          if (M5[r][col] !== 0 && M5[r][size] !== 0) solvable = false;
        }
        p0[col] = M5[col][size];
      }
    }
    if (!solvable) {
      // should not happen for generated locks; try full system as last resort
      // (build n^2 x n^2 system)
      const N = n * n;
      const A2 = new Array(N).fill(0).map(() => new Array(N + 1));
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const row = r * n + c;
          A2[row][r * n + c] = 1;
          if (r > 0) A2[row][(r - 1) * n + c] = 1;
          if (r < n - 1) A2[row][(r + 1) * n + c] = 1;
          if (c > 0) A2[row][r * n + c - 1] = 1;
          if (c < n - 1) A2[row][r * n + c + 1] = 1;
          A2[row][N] = mod(-g[r][c], 5);
        }
      }
      const x2 = gaussMod5(A2, N);
      if (x2 === null) throw new Error("dials: unsolvable");
      const out = new Array(n);
      for (let r = 0; r < n; r++) out[r] = x2.slice(r * n, (r + 1) * n);
      return out;
    }

    const p = propagate(p0);
    // verify
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        let v = g[r][c] + p[r][c];
        if (r > 0) v += p[r - 1][c];
        if (r < n - 1) v += p[r + 1][c];
        if (c > 0) v += p[r][c - 1];
        if (c < n - 1) v += p[r][c + 1];
        if (v % 5 !== 0) throw new Error("dials: verification failed");
      }
    }
    return p;
  }
  function gaussMod5(A, N) {
    const size = N;
    let solvable = true;
    const pivotRow = new Array(size).fill(-1);
    for (let col = 0; col < size; col++) {
      let pr = -1;
      for (let r = col; r < size; r++) if (A[r][col] !== 0) { pr = r; break; }
      if (pr === -1) continue;
      if (pr !== col) { const tmp = A[pr]; A[pr] = A[col]; A[col] = tmp; }
      pivotRow[col] = col;
      const inv = { 1: 1, 2: 3, 3: 2, 4: 4 }[A[col][col]];
      for (let k = col; k <= size; k++) A[col][k] = A[col][k] * inv % 5;
      for (let r = 0; r < size; r++) {
        if (r === col) continue;
        const f = A[r][col];
        if (f === 0) continue;
        for (let k = col; k <= size; k++) A[r][k] = (A[r][k] - f * A[col][k]) % 5;
        A[r][col] = 0;
      }
    }
    const x = new Array(size).fill(0);
    for (let col = 0; col < size; col++) {
      if (pivotRow[col] === col) x[col] = A[col][size];
      else {
        for (let r = 0; r < size; r++) {
          if (A[r][col] !== 0 && A[r][size] !== 0) solvable = false;
        }
      }
    }
    return solvable ? x : null;
  }

  /* ------------------------------ picture (nonogram) ------------------------------ */

  function crackNonogram(lock) {
    const rows = lock.rows;
    const cols = lock.cols;
    const H = rows.length, W = cols.length;

    // solve
    const grid = solveNonogram(rows, cols);
    const out = [];
    for (let r = 0; r < H; r++) {
      let s = "";
      for (let c = 0; c < W; c++) s += grid[r][c] ? "#" : ".";
      out.push(s);
    }
    return out;
  }

  function solveNonogram(rows, cols) {
    const H = rows.length, W = cols.length;
    // grid: 0 empty, 1 filled, -1 unknown
    const base = new Int8Array(H * W).fill(-1);

    // per-line DP helpers
    function lineInfo(runs, len, line) {
      // line: function idx->(-1/0/1)
      const k = runs.length;
      // pre[i][k]: ways (capped) to place k runs within first i cells
      const CAP = 300;
      const pre = new Array(len + 1).fill(0).map(() => new Array(k + 1).fill(0));
      pre[0][0] = 1;
      for (let i = 1; i <= len; i++) {
        for (let kk = 0; kk <= k; kk++) {
          let ways = 0;
          // cell i-1 empty
          if (line(i - 1) !== 1) ways += pre[i - 1][kk];
          // run kk-1 ends at i-1
          if (kk > 0) {
            const L = runs[kk - 1];
            const s = i - L;
            if (s >= 0 && pre[s][kk - 1] > 0) {
              if (s > 0 && line(s - 1) === 1) { /* run must be separated */ }
              else {
                let okGap = s === 0 || line(s - 1) !== 1;
                let okRun = true;
                for (let j = s; j < i; j++) if (line(j) === 0) { okRun = false; break; }
                if (okGap && okRun) ways += pre[s][kk - 1];
              }
            }
          }
          pre[i][kk] = Math.min(CAP, ways);
        }
      }
      // canFill[i], canEmpty[i]
      const canFill = new Uint8Array(len), canEmpty = new Uint8Array(len);
      const suf = new Array(len + 2).fill(0).map(() => new Array(k + 1).fill(0));
      suf[len][k] = 1;
      for (let i = len - 1; i >= 0; i--) {
        for (let kk = k; kk >= 0; kk--) {
          let ok = false;
          // cell i empty
          if (kk <= k && suf[i + 1][kk] > 0) ok = true;
          // run kk starts at i
          if (kk < k) {
            const L = runs[kk];
            if (i + L <= len && suf[i + L][kk + 1] > 0) {
              let okRun = true;
              for (let j = i; j < i + L; j++) if (line(j) === 0) { okRun = false; break; }
              if (okRun && (i + L === len || line(i + L) !== 1)) ok = true;
            }
          }
          suf[i][kk] = ok ? 1 : 0;
        }
      }
      for (let i = 0; i < len; i++) {
        // empty at i: exists kk with pre[i][kk] && suf[i+1][kk]
        let e = 0, f = 0;
        for (let kk = 0; kk <= k; kk++) {
          if (pre[i][kk] > 0 && suf[i + 1][kk] > 0) e = 1;
        }
        for (let kk = 0; kk < k; kk++) {
          const L = runs[kk];
          const s = i - L + 1;
          if (s >= 0) {
            if (pre[s][kk] > 0 && suf[i + 1][kk + 1] > 0) {
              let okGap = s === 0 || line(s - 1) !== 1;
              if (okGap) { f = 1; break; }
            }
          }
        }
        canEmpty[i] = e; canFill[i] = f;
      }
      const total = pre[len][k];
      return { canFill, canEmpty, total };
    }

    function getLine(isRow, idx) {
      return (i) => (isRow ? grid[idx * W + i] : grid[i * W + idx]);
    }

    function propagate(g) {
      // returns 'ok' | 'dead' | 'changed'
      let changed = false;
      for (let r = 0; r < H; r++) {
        const info = lineInfo(rows[r], W, getLine(true, r));
        if (info.total === 0) return "dead";
        for (let c = 0; c < W; c++) {
          if (!info.canFill[c] && !info.canEmpty[c]) return "dead";
          const idx = r * W + c;
          if (info.canFill[c] && !info.canEmpty[c]) { if (g[idx] !== 1) { g[idx] = 1; changed = true; } }
          else if (info.canEmpty[c] && !info.canFill[c]) { if (g[idx] !== 0) { g[idx] = 0; changed = true; } }
        }
      }
      for (let c = 0; c < W; c++) {
        const info = lineInfo(cols[c], H, getLine(false, c));
        if (info.total === 0) return "dead";
        for (let r = 0; r < H; r++) {
          if (!info.canFill[r] && !info.canEmpty[r]) return "dead";
          const idx = r * W + c;
          if (info.canFill[r] && !info.canEmpty[r]) { if (g[idx] !== 1) { g[idx] = 1; changed = true; } }
          else if (info.canEmpty[r] && !info.canFill[r]) { if (g[idx] !== 0) { g[idx] = 0; changed = true; } }
        }
      }
      return changed ? "changed" : "ok";
    }

    function trySolve(g) {
      let res;
      do {
        res = propagate(g);
      } while (res === "changed");
      if (res === "dead") return false;
      // check complete
      for (let i = 0; i < g.length; i++) if (g[i] === -1) {
        // branch
        // find line with fewest patterns (>1)
        let bestLine = null, bestCount = Infinity, bestIsRow = true, bestIdx = -1, bestLen = 0;
        for (let r = 0; r < H; r++) {
          const info = lineInfo(rows[r], W, getLine(true, r));
          const cnt = info.total === 1 ? 1 : Math.min(info.total, 9999);
          if (cnt < bestCount) { bestCount = cnt; bestLine = info; bestIsRow = true; bestIdx = r; bestLen = W; }
        }
        for (let c = 0; c < W; c++) {
          const info = lineInfo(cols[c], H, getLine(false, c));
          const cnt = info.total === 1 ? 1 : Math.min(info.total, 9999);
          if (cnt < bestCount) { bestCount = cnt; bestLine = info; bestIsRow = false; bestIdx = c; bestLen = H; }
        }
        // enumerate patterns of bestLine (capped)
        const runs = bestIsRow ? rows[bestIdx] : cols[bestIdx];
        const lineFn = getLine(bestIsRow, bestIdx);
        const patterns = enumeratePatterns(runs, bestLen, lineFn, 64);
        if (patterns.length <= 1) {
          // single pattern: apply
          if (patterns.length === 1) {
            for (let i = 0; i < bestLen; i++) {
              const idx = bestIsRow ? bestIdx * W + i : i * W + bestIdx;
              if (lineFn(i) !== -1) continue;
              g[idx] = patterns[0] >> i & 1 ? 1 : 0;
            }
            return trySolve(g);
          }
          // no patterns but total said > 1?? fallback: cell branch
        }
        // cell branch: pick most constrained unknown cell
        let bi = -1, biScore = Infinity;
        for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
          const idx = r * W + c;
          if (g[idx] !== -1) continue;
          let score = 0;
          for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
            const rr = r + dr, cc = c + dc;
            if (rr < 0 || cc < 0 || rr >= H || cc >= W) continue;
            if (g[rr * W + cc] !== -1) score++;
          }
          if (score < biScore) { biScore = score; bi = idx; }
        }
        if (bi === -1) return true; // complete
        for (const val of [1, 0]) {
          const g2 = g.slice();
          g2[bi] = val;
          if (trySolve(g2)) {
            g.set(g2);
            return true;
          }
        }
        return false;
      }
      // verify full solution
      for (let r = 0; r < H; r++) {
        const runs = rowRuns(g, r, W);
        if (JSON.stringify(runs) !== JSON.stringify(rows[r])) return false;
      }
      for (let c = 0; c < W; c++) {
        const runs = colRuns(g, c, H, W);
        if (JSON.stringify(runs) !== JSON.stringify(cols[c])) return false;
      }
      return true;
    }

    const g = base.slice();
    if (!trySolve(g)) throw new Error("nonogram: no solution found");
    const out = new Array(H);
    for (let r = 0; r < H; r++) {
      out[r] = new Array(W);
      for (let c = 0; c < W; c++) out[r][c] = g[r * W + c] === 1 ? 1 : 0;
    }
    return out;
  }

  function enumeratePatterns(runs, len, lineFn, cap) {
    const k = runs.length;
    const memo = new Map();
    function f(pos, kk) {
      const key = pos * 100 + kk;
      if (memo.has(key)) return memo.get(key);
      let res;
      if (kk === k) {
        // all remaining must be empty
        let ok = true;
        for (let i = pos; i < len; i++) if (lineFn(i) === 1) { ok = false; break; }
        res = ok ? [0n] : [];
      } else {
        res = [];
        // cell pos empty
        if (lineFn(pos) !== 1) {
          const sub = f(pos + 1, kk);
          for (const m of sub) res.push(m);
          if (res.length > cap) { res.length = cap + 1; break; }
        }
        // run kk at pos
        const L = runs[kk];
        if (pos + L <= len) {
          let okRun = true;
          for (let i = pos; i < pos + L; i++) if (lineFn(i) === 0) { okRun = false; break; }
          if (okRun && (pos + L === len || lineFn(pos + L) !== 1)) {
            const sub = f(pos + L + 1, kk + 1);
            const mask = ((1n << BigInt(L)) - 1n) << BigInt(pos);
            for (const m of sub) {
              res.push(m | mask);
              if (res.length > cap) { res.length = cap + 1; break; }
            }
          }
        }
      }
      memo.set(key, res);
      return res;
    }
    const r = f(0, 0);
    return r.map((m) => Number(m));
  }
  function rowRuns(g, r, W) {
    const out = [];
    let run = 0;
    for (let c = 0; c < W; c++) {
      if (g[r * W + c] === 1) run++;
      else { if (run) out.push(run); run = 0; }
    }
    if (run) out.push(run);
    return out;
  }
  function colRuns(g, c, H, W) {
    const out = [];
    let run = 0;
    for (let r = 0; r < H; r++) {
      if (g[r * W + c] === 1) run++;
      else { if (run) out.push(run); run = 0; }
    }
    if (run) out.push(run);
    return out;
  }

  /* ------------------------------ lasers ------------------------------ */
  /* beam enters row 0 from left heading right. place <= k mirrors on empty cells. */

  function crackLasers(lock) {
    const grid = lock.grid;
    const H = grid.length, W = grid[0].length;
    const cells = grid.map((r) => r.split(""));
    const crystals = [];
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if (cells[r][c] === "*") crystals.push(r * W + c);
    const K = lock.mirrors;

    const DR = [-1, 0, 1, 0], DC = [0, 1, 0, -1]; // U R D L
    // mirror turn: '/': R->U, U->R, L->D, D->L ;  '\': R->D, D->R, U->L, L->U
    function turn(orient, dir) {
      if (orient === "/") return [2, 0, 3, 1][dir];
      return [3, 2, 0, 1][dir];
    }
    function inBounds(r, c) { return r >= 0 && c >= 0 && r < H && c < W; }

    // reachability with <= maxTurns (relaxation: mirrors can be placed anywhere on '.'):
    // 0-1 BFS over (cell, dir); move cost 0, turn cost 1 (only on '.' cells, incl. start if '.')
    function reachableCrystals(pos, dir, maxTurns, collected) {
      // returns true if every uncollected crystal is reachable
      const S = H * W * 4;
      const dist = new Int16Array(S).fill(9999);
      const dq = new Int32Array(S * 2);
      let head = 0, tail = 0;
      const start = (pos[0] * W + pos[1]) * 4 + dir;
      dist[start] = 0;
      dq[tail++] = start;
      // use deque: 0-1 BFS
      // implement with two arrays (front/back)
      const front = [], back = [];
      front.push(start);
      while (front.length || back.length) {
        const cur = (back.length ? back.pop() : front.shift());
        const cell = (cur >> 2), d = cur & 3;
        const cd = dist[cur];
        if (cd > maxTurns) continue;
        const r = cell >> ? 0 : 0; // placeholder
      }
      // simpler: Dijkstra with small bucket (turns <= K small)
      // re-implement cleanly below
      return true;
    }

    // --- simpler reachability: BFS by turn level ---
    function reachAll(pos, dir, maxTurns, collectedSet) {
      // cells the beam could pass through with <= maxTurns turns
      const seen = new Uint8Array(H * W * 4);
      // frontier states at turn count t
      let curStates = [[pos, dir]];
      const reachable = new Uint8Array(H * W);
      // process states at level t: from a state, first walk the straight ray (cost 0),
      // collecting cells, and each '.' cell on the ray can turn (cost 1)
      for (let t = 0; t <= maxTurns; t++) {
        const nextStates = [];
        const used = new Set();
        for (const [r0, c0, d0] of curStates) {
          let r = r0, c = c0;
          // walk from (r0,c0) in direction d0
          if (seen[(r0 * W + c0) * 4 + d0]) continue;
          seen[(r0 * W + c0) * 4 + d0] = 1;
          while (inBounds(r, c)) {
            const cell = r * W + c;
            reachable[cell] = 1;
            const ch = cells[r][c];
            if (ch === "#") break;
            if (ch === "." && t < maxTurns) {
              for (const o of ["/", "\\"]) {
                const nd = turn(o, d0);
                if (!seen[cell * 4 + nd]) {
                  seen[cell * 4 + nd] = 1;
                  nextStates.push([r, c, nd]);
                }
              }
            }
            r += DR[d0]; c += DC[d0];
          }
        }
        curStates = nextStates;
      }
      // check all uncollected crystals reachable
      for (const cr of crystals) {
        if (!collectedSet.has(cr) && !reachable[cr]) return false;
      }
      return true;
    }

    const allCrystals = new Set(crystals);
    let solution = null;
    let nodes = 0;
    const NODE_CAP = 6000000;

    function dfs(r, c, dir, mirrors, collected, visited) {
      if (nodes > NODE_CAP) throw new Error("lasers: search limit");
      nodes++;
      // beam at (r,c) moving dir; next cell:
      const nr = r + DR[dir], nc = c + DC[dir];
      if (!inBounds(nr, nc) || cells[nr][nc] === "#") {
        if (collected.size === allCrystals.size) {
          solution = mirrors.slice();
          throw { found: true };
        }
        return;
      }
      const ncell = nr * W + nc;
      const ch = cells[nr][nc];
      if (ch === "*") {
        collected.add(ncell);
      }
      const m = mirrors.get(ncell);
      if (m !== undefined) {
        const nd = turn(m, dir);
        const key = ncell * 4 + nd;
        if (visited.has(key)) return;
        visited.add(key);
        dfs(nr, nc, nd, mirrors, collected, visited);
        visited.delete(key);
        if (ch === "*") collected.delete(ncell);
        return;
      }
      // empty cell: options
      const options = [];
      // continue straight
      options.push({ dir, score: rayScore(nr, nc, dir, collected), orient: null });
      if (mirrors.size < K) {
        for (const o of ["/", "\\"]) {
          const nd = turn(o, dir);
          options.push({ dir: nd, score: rayScore(nr, nc, nd, collected), orient: o });
        }
      }
      options.sort((a, b) => b.score - a.score);
      // reachability prune
      if (!collected.size === allCrystals.size && !reachAll([nr, nc], options.length ? dir : dir, K - mirrors.size, collected)) {
        return;
      }
      for (const op of options) {
        const key = ncell * 4 + op.dir;
        if (visited.has(key)) continue;
        if (op.orient) {
          mirrors.set(ncell, op.orient);
          visited.add(key);
          dfs(nr, nc, op.dir, mirrors, collected, visited);
          visited.delete(key);
          mirrors.delete(ncell);
        } else {
          visited.add(key);
          dfs(nr, nc, op.dir, mirrors, collected, visited);
          visited.delete(key);
        }
        if (solution) throw { found: true };
      }
      if (ch === "*") collected.delete(ncell);
    }

    function rayScore(r, c, dir, collected) {
      let score = 0;
      let rr = r + DR[dir], cc = c + DC[dir];
      while (inBounds(rr, cc) && cells[rr][cc] !== "#") {
        const cell = rr * W + cc;
        if (cells[rr][cc] === "*" && !collected.has(cell)) score += 100;
        if (cells[rr][cc] === "#") break;
        rr += DR[dir]; cc += DC[dir];
      }
      return score;
    }

    // start: beam enters (0,0) heading R (dir=1)
    const mirrors = new Map();
    const collected = new Set();
    const visited = new Set();
    if (cells[0][0] === "*") collected.add(0);
    try {
      dfs(0, 0, 1, mirrors, collected, visited);
    } catch (e) {
      if (!e || !e.found) { if (e && e.message && e.message.startsWith("lasers: search limit")) throw e; }
    }
    if (!solution) throw new Error("lasers: no solution");
    return solution.map(([r, c, o]) => [r, c, o]);
  }

  /* ------------------------------ guards ------------------------------ */

  function crackGuards(lock) {
    const grid = lock.grid;
    const H = grid.length, W = grid[0].length;
    let S = null, E = null;
    const wall = new Uint8Array(H * W);
    for (let r = 0; r < H; r++) {
      for (let c = 0; c < W; c++) {
        const ch = grid[r][c];
        if (ch === "#") wall[r * W + c] = 1;
        else if (ch === "S") S = [r, c];
        else if (ch === "E") E = [r, c];
      }
    }
    const guards = lock.guards;
    // LCM of path lengths
    let L = 1;
    for (const g of guards) L = lcmNum(L, g.path.length);
    if (L > 5000000) {
      // too large: fall back to per-guard phase tuple via map (same thing) but with a cap
      // still proceed; BFS sparse.
    }
    // precompute seen per phase
    const seen = new Array(L);
    for (let t = 0; t < L; t++) {
      const m = new Uint8Array(H * W);
      for (const g of guards) {
        const len = g.path.length;
        const p = g.path[t % len];
        const q = g.path[(t + 1) % len];
        m[p[0] * W + p[1]] = 1;
        if (p[0] !== q[0] || p[1] !== q[1]) {
          const dr = Math.sign(q[0] - p[0]), dc = Math.sign(q[1] - p[1]);
          for (let k = 1; k <= 4; k++) {
            const rr = p[0] + dr * k, cc = p[1] + dc * k;
            if (rr < 0 || cc < 0 || rr >= H || cc >= W) break;
            if (wall[rr * W + cc]) break;
            m[rr * W + cc] = 1;
          }
        }
      }
      seen[t] = m;
    }
    const start = S[0] * W + S[1];
    const goal = E[0] * W + E[1];
    // BFS over (cell, phase)
    const queue = [start * L + 0];
    const parent = new Map();
    const visited = new Uint8Array(H * W * Math.min(L, 1 << 20));
    const visitedMap = L > (1 << 20) ? new Set() : null;
    let head = 0;
    const DR = [-1, 0, 1, 0], DC = [0, 1, 0, -1];
    const moves = "UDLR";
    let found = -1;
    while (head < queue.length) {
      const st = queue[head++];
      const t = st % L;
      const cell = Math.floor(st / L);
      if (cell === goal) { found = st; break; }
      const nt = (t + 1) % L;
      for (let mv = 0; mv < 4; mv++) {
        const r = Math.floor(cell / W) + DR[mv], c = (cell % W) + DC[mv];
        if (r < 0 || c < 0 || r >= H || c >= W) continue;
        const nc2 = r * W + c;
        if (wall[nc2]) continue;
        if (seen[nt][nc2]) continue;
        // swap check
        let swap = false;
        for (const g of guards) {
          const len = g.path.length;
          if (nc2 === g.path[nt % len][0] * W + g.path[nt % len][1] &&
              cell === g.path[t % len][0] * W + g.path[t % len][1]) { swap = true; break; }
        }
        if (swap) continue;
        const nst = nc2 * L + nt;
        if (visitedMap) { if (visitedMap.has(nst)) continue; visitedMap.add(nst); }
        else if (visited[nst]) continue;
        if (visitedMap) { /* noop */ } else visited[nst] = 1;
        parent.set(nst, st * 4 + mv);
        if (nc2 === goal) { found = nst; break; }
        queue.push(nst);
      }
      if (found >= 0) break;
    }
    if (found < 0) throw new Error("guards: no path");
    // reconstruct
    const out = [];
    let st = found;
    while (parent.has(st)) {
      const p = parent.get(st);
      out.push(moves[p & 3]);
      st = Math.floor(p / 4);
    }
    out.reverse();
    return out.join("");
  }

  /* ------------------------------ crates (sokoban) ------------------------------ */

  function crackSokoban(lock) {
    const grid = lock.grid;
    const H = grid.length, W = Math.max(...grid.map((r) => r.length));
    const wall = new Uint8Array(H * W);
    const targets = new Set();
    let crates = [];
    let player = 0;
    for (let r = 0; r < H; r++) {
      for (let c = 0; c < W; c++) {
        const ch = (grid[r][c] || " ");
        const idx = r * W + c;
        if (ch === "#") wall[idx] = 1;
        if (ch === "." || ch === "*") targets.add(idx);
        if (ch === "$" || ch === "*") crates.push(idx);
        if (ch === "@" || ch === "+") player = idx;
      }
    }
    const T = targets.size;
    if (crates.length !== T) throw new Error("crates: count mismatch");
    const C = crates.length;

    // push distances: min pushes from each cell to any target (ignoring other crates)
    const dist = new Int32Array(H * W).fill(1 << 29);
    const dq = [];
    for (const t of targets) { dist[t] = 0; dq.push(t); }
    const DR = [-1, 0, 1, 0], DC = [0, 1, 0, -1];
    // reverse push BFS: crate at u can be pushed from v = u - d (direction d) if v and v - d are free
    let head = 0;
    while (head < dq.length) {
      const u = dq[head++];
      const ur = Math.floor(u / W), uc = u % W;
      for (let d = 0; d < 4; d++) {
        const v = u - DR[d] * W - DC[d];
        const behind = v - DR[d] * W - DC[d];
        const vr = Math.floor(v / W), vc = v % W;
        const br = Math.floor(behind / W), bc = behind % W;
        if (vr < 0 || vc < 0 || vr >= H || vc >= W) continue;
        if (br < 0 || bc < 0 || br >= H || bc >= W) continue;
        if (wall[v] || wall[behind]) continue;
        if (dist[v] > dist[u] + 1) {
          dist[v] = dist[u] + 1;
          dq.push(v);
        }
      }
    }
    function cornerDead(cell) {
      if (targets.has(cell)) return false;
      if (dist[cell] >= (1 << 29)) return true;
      const r = Math.floor(cell / W), c = cell % W;
      const up = r > 0 ? wall[cell - W] : 1, dn = r < H - 1 ? wall[cell + W] : 1;
      const lf = c > 0 ? wall[cell - 1] : 1, rt = c < W - 1 ? wall[cell + 1] : 1;
      return (up && lf) || (up && rt) || (dn && lf) || (dn && rt);
    }

    // A*
    function h(cr) {
      let s = 0;
      for (const cell of cr) s += dist[cell];
      return s;
    }
    function keyOf(pl, cr) {
      const s = cr.slice().sort((a, b) => a - b);
      return pl + "|" + s.join(",");
    }
    // binary heap
    const heap = [];
    function heapPush(f, idx) {
      heap.push([f, idx]);
      let i = heap.length - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (heap[p][0] <= heap[i][0]) break;
        const t = heap[p]; heap[p] = heap[i]; heap[i] = t;
        i = p;
      }
    }
    function heapPop() {
      const top = heap[0];
      const last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        let i = 0;
        for (;;) {
          const l = 2 * i + 1, r = l + 1;
          let m = i;
          if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
          if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
          if (m === i) break;
          const t = heap[m]; heap[m] = heap[i]; heap[i] = t;
          i = m;
        }
      }
      return top;
    }

    const startCrates = crates.slice().sort((a, b) => a - b);
    const startKey = keyOf(player, startCrates);
    const gScore = new Map([[startKey, 0]]);
    const parent = new Map();
    heapPush(h(startCrates), startKey);
    const DR2 = [-1, 0, 1, 0], DC2 = [0, 1, 0, -1];
    const moveCh = "UDLR";
    let endKey = null, expansions = 0;
    while (heap.length) {
      const [, key] = heapPop();
      const g = gScore.get(key);
      const bar = key.indexOf("|");
      const pl = Number(key.slice(0, bar));
      const cr = key.slice(bar + 1).split(",").map(Number);
      // goal
      let allOn = true;
      for (const cell of cr) if (!targets.has(cell)) { allOn = false; break; }
      if (allOn) { endKey = key; break; }
      if (expansions > 4000000) break;
      expansions++;
      for (let d = 0; d < 4; d++) {
        const nr = Math.floor(pl / W) + DR2[d], nc = (pl % W) + DC2[d];
        if (nr < 0 || nc < 0 || nr >= H || nc >= W) continue;
        const npl = nr * W + nc;
        if (wall[npl]) continue;
        let ncr = cr;
        const ci = cr.indexOf(npl);
        if (ci >= 0) {
          const cr2 = npl + DR2[d] * W + DC2[d];
          const rr = Math.floor(cr2 / W), cc = cr2 % W;
          if (rr < 0 || cc < 0 || rr >= H || cc >= W) continue;
          if (wall[cr2] || cr.indexOf(cr2) >= 0) continue;
          if (cornerDead(cr2)) continue;
          ncr = cr.slice();
          ncr[ci] = cr2;
          ncr.sort((a, b) => a - b);
        }
        const nk = keyOf(npl, ncr);
        const ng = g + 1;
        if (gScore.has(nk) && gScore.get(nk) <= ng) continue;
        gScore.set(nk, ng);
        parent.set(nk, key + moveCh[d]);
        heapPush(ng + h(ncr), nk);
      }
    }
    if (endKey === null) throw new Error("crates: no solution");
    const out = [];
    let k = endKey;
    while (parent.has(k)) {
      const p = parent.get(k);
      out.push(p.slice(-1));
      k = p.slice(0, -1);
    }
    out.reverse();
    return out.join("");
  }

  /* ------------------------------ loot ------------------------------ */

  function crackLoot(lock) {
    const W = lock.weight, V = lock.volume;
    const items = lock.items;
    const n = items.length;

    // 1) brute force for small n
    if (n <= 24) {
      let bestGold = -1, bestSet = null;
      const total = 1 << n;
      for (let mask = 0; mask < total; mask++) {
        let w = 0, v = 0, g = 0;
        for (let i = 0; i < n; i++) {
          if (mask & (1 << i)) {
            w += items[i].w;
            if (w > W) break;
            v += items[i].v;
            if (v > V) break;
            g += items[i].gold;
          }
        }
        if (w <= W && v <= V && g > bestGold) { bestGold = g; bestSet = mask; }
      }
      const out = [];
      for (let i = 0; i < n; i++) if (bestSet & (1 << i)) out.push(i);
      return out;
    }

    // 2) meet in the middle for n <= 40
    if (n <= 40) {
      const n1 = n >> 1, n2 = n - n1;
      function enumerate(count, offset) {
        const list = [];
        const total = 1 << count;
        for (let mask = 0; mask < total; mask++) {
          let w = 0, v = 0, g = 0;
          for (let i = 0; i < count; i++) {
            if (mask & (1 << i)) {
              const it = items[offset + i];
              w += it.w;
              if (w > W) break;
              v += it.v;
              if (v > V) break;
              g += it.gold;
            }
          }
          if (w <= W && v <= V) list.push([w, v, g, mask]);
        }
        return list;
      }
      const A = enumerate(n1, 0);
      const B = enumerate(n2, n1);
      // sort B by w; Fenwick over compressed v for max g
      B.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      const vs = B.map((e) => e[1]).sort((a, b) => a - b);
      const uniq = [];
      for (const v of vs) if (!uniq.length || uniq[uniq.length - 1] !== v) uniq.push(v);
      const vIndex = new Map();
      uniq.forEach((v, i) => vIndex.set(v, i + 1));
      const size = uniq.length;
      const bitV = new Int32Array(size + 1).fill(-1);
      const bitM = new Int32Array(size + 1).fill(0);
      function bitUpdate(i, g, mask) {
        while (i <= size) {
          if (g > bitV[i]) { bitV[i] = g; bitM[i] = mask; }
          i += i & -i;
        }
      }
      function bitQuery(i) {
        let g = -1, m = 0;
        while (i > 0) {
          if (bitV[i] > g) { g = bitV[i]; m = bitM[i]; }
          i -= i & -i;
        }
        return [g, m];
      }
      let bestGold = -1, bestMask1 = 0, bestMask2 = 0;
      let bi = 0;
      for (const [w1, v1, g1, m1] of A) {
        const wCap = W - w1, vCap = V - v1;
        while (bi < B.length && B[bi][0] <= wCap) {
          bitUpdate(vIndex.get(B[bi][1]), B[bi][2], B[bi][3]);
          bi++;
        }
        if (bi === 0) continue;
        // query max over v <= vCap
        // find index: upper bound in uniq
        let lo = 0, hi = size;
        while (lo < hi) { const mid = (lo + hi) >> 1; if (uniq[mid] <= vCap) lo = mid + 1; else hi = mid; }
        const q = bitQuery(lo);
        if (q[0] >= 0) {
          const tot = g1 + q[0];
          if (tot > bestGold) { bestGold = tot; bestMask1 = m1; bestMask2 = q[1]; }
        }
      }
      const out = [];
      for (let i = 0; i < n1; i++) if (bestMask1 & (1 << i)) out.push(i);
      for (let i = 0; i < n2; i++) if (bestMask2 & (1 << i)) out.push(n1 + i);
      return out;
    }

    // 3) DP for moderate W*V
    const area = (W + 1) * (V + 1);
    if (area <= 4000000 && area * n <= 250000000) {
      const idx = (w, v) => w * (V + 1) + v;
      const dp = new Int32Array(area).fill(-1);
      const choice = new Int32Array(area).fill(-1);
      dp[idx(0, 0)] = 0;
      for (let i = 0; i < n; i++) {
        const iw = items[i].w, iv = items[i].v, ig = items[i].gold;
        for (let w = W - iw; w >= 0; w--) {
          for (let v = V - iv; v >= 0; v--) {
            const s = dp[idx(w, v)];
            if (s < 0) continue;
            const t = idx(w + iw, v + iv);
            if (s + ig > dp[t]) { dp[t] = s + ig; choice[t] = i; }
          }
        }
      }
      // reconstruct with artifact guard
      let w = W, v = V;
      const taken = new Set();
      const out = [];
      let guard = 0;
      while ((w > 0 || v > 0) && guard++ < 100000) {
        const i = choice[idx(w, v)];
        if (i < 0) break;
        const iw = items[i].w, iv = items[i].v, ig = items[i].gold;
        const s = idx(w - iw, v - iv);
        if (dp[s] + ig === dp[idx(w, v)] && !taken.has(i) && dp[s] >= 0) {
          out.push(i);
          taken.add(i);
          w -= iw; v -= iv;
          choice[idx(w + iw, v + iv)] = -2; // mark consumed
        } else {
          // artifact: recompute subproblem with items < i within remaining capacity
          const subItems = [];
          for (let j = 0; j < i; j++) if (!taken.has(j)) subItems.push(j);
          const sub = solveSubDP(subItems, w, v, items);
          // take the best of (i + sub-without-i) vs (sub as is)
          const subSet = new Set(sub);
          // option A: take i + subproblem solution without i (value dp[s] + ig by layer semantics)
          const optionA = dp[s] + ig;
          const optionBval = dp[idx(w, v)];
          if (optionA >= optionBval) {
            out.push(i);
            taken.add(i);
            w -= iw; v -= iv;
            // now realize the sub-solution of value dp[s] using items < i
            // recompute within (w,v) using items < i (excluding i)
            const sub2 = solveSubDP(subItems, w, v, items);
            for (const j of sub2) { out.push(j); taken.add(j); }
            break;
          } else {
            // the optimal doesn't need i here: take sub-solution for (w,v) with items < i
            const sub2 = solveSubDP(subItems, w, v, items);
            for (const j of sub2) { out.push(j); taken.add(j); }
            break;
          }
        }
      }
      return out;
    }

    // 4) branch and bound fallback
    return branchAndBoundLoot(items, W, V);
  }

  function solveSubDP(itemIdxs, W, V, items) {
    const n = itemIdxs.length;
    if (n === 0 || W <= 0 || V <= 0) return [];
    const area = (W + 1) * (V + 1);
    const idx = (w, v) => w * (V + 1) + v;
    const dp = new Int32Array(area).fill(-1);
    const choice = new Int32Array(area).fill(-1);
    dp[idx(0, 0)] = 0;
    for (let i = 0; i < n; i++) {
      const it = items[itemIdxs[i]];
      const iw = it.w, iv = it.v, ig = it.gold;
      for (let w = W - iw; w >= 0; w--) {
        for (let v = V - iv; v >= 0; v--) {
          const s = dp[idx(w, v)];
          if (s < 0) continue;
          const t = idx(w + iw, v + iv);
          if (s + ig > dp[t]) { dp[t] = s + ig; choice[t] = i; }
        }
      }
    }
    let w = W, v = V;
    const out = [];
    let guard = 0;
    while ((w > 0 || v > 0) && guard++ < 100000) {
      const i = choice[idx(w, v)];
      if (i < 0) break;
      const it = items[itemIdxs[i]];
      out.push(itemIdxs[i]);
      w -= it.w; v -= it.v;
    }
    return out;
  }

  function branchAndBoundLoot(items, W, V) {
    const n = items.length;
    const order = items.map((it, i) => i).sort((a, b) =>
      (items[b].gold / (items[b].w + 1)) - (items[a].gold / (items[a].w + 1)));
    // fractional 1D bounds
    let bestGold = -1, bestSet = null;
    function fracBound(start, wLeft, vLeft) {
      let w = 0, v = 0, g = 0;
      for (let i = start; i < n; i++) {
        const it = items[order[i]];
        const wr = wLeft - w, vr = vLeft - v;
        if (it.w <= wr && it.v <= vr) { w += it.w; v += it.v; g += it.gold; }
        else {
          const fw = wr / it.w, fv = vr / it.v;
          g += it.gold * Math.min(1, Math.min(fw, fv));
          break;
        }
      }
      return g;
    }
    function dfs(i, w, v, g, set) {
      if (g > bestGold) { bestGold = g; bestSet = set.slice(); }
      if (i >= n) return;
      const bound = g + fracBound(i, W - w, V - v);
      if (bound <= bestGold) return;
      const it = items[order[i]];
      if (w + it.w <= W && v + it.v <= V) {
        set.push(i);
        dfs(i + 1, w + it.w, v + it.v, g + it.gold, set);
        set.pop();
      }
      dfs(i + 1, w, v, g, set);
    }
    dfs(0, 0, 0, 0, []);
    const out = [];
    for (let i = 0; i < n; i++) if (bestSet.indexOf(i) >= 0) out.push(i);
    return out;
  }

  /* ------------------------------ entry ------------------------------ */

  function crack(lock) {
    switch (lock.type) {
      case "keypad": return crackKeypad(lock);
      case "cipher": return crackCipher(lock);
      case "dials": return crackDials(lock);
      case "picture": return crackNonogram(lock);
      case "lasers": return crackLasers(lock);
      case "guards": return crackGuards(lock);
      case "crates": return crackSokoban(lock);
      case "loot": return crackLoot(lock);
      default: throw new Error("unknown lock type: " + lock.type);
    }
  }

  globalThis.crack = crack;
})();
