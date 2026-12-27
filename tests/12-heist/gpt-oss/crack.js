/*
 * crack.js – classic script (not a module) that defines a global function
 * `crack(lock)` which solves any of the eight lock types described in the
 * challenge. The implementation is pure JavaScript, works in Node and in the
 * browser, and does not depend on any external libraries or file I/O.
 */

(function () {
    'use strict';

    // ---------- Helper utilities ------------------------------------------------
    // Greatest common divisor for BigInt values
    function bigintGcd(a, b) {
        a = a < 0n ? -a : a;
        b = b < 0n ? -b : b;
        while (b !== 0n) {
            const t = a % b;
            a = b;
            b = t;
        }
        return a;
    }

    // Extended Euclidean algorithm – returns {g, x, y} such that a*x + b*y = g = gcd(a,b)
    function egcd(a, b) {
        let x0 = 1n,
            y0 = 0n,
            x1 = 0n,
            y1 = 1n;
        while (b !== 0n) {
            const q = a / b;
            const r = a % b;
            const x2 = x0 - q * x1;
            const y2 = y0 - q * y1;
            a = b;
            b = r;
            x0 = x1;
            y0 = y1;
            x1 = x2;
            y1 = y2;
        }
        return { g: a, x: x0, y: y0 };
    }

    // Modular inverse for a (mod m), works with BigInt
    function modInv(a, m) {
        const { g, x } = egcd(((a % m) + m) % m, m);
        if (g !== 1n) {
            // No inverse – return null (should not happen for our use‑cases)
            return null;
        }
        return ((x % m) + m) % m;
    }

    // ---------- 3. Keypad -------------------------------------------------------
    function solveKeypad(seen) {
        // Convert to BigInt for reliable arithmetic (m can be up to 2^40)
        const bigSeen = seen.map((v) => BigInt(v));
        const n = bigSeen.length;
        if (n < 2) {
            return [];
        }
        // Δ_i = x_{i+1} - x_i
        const deltas = [];
        for (let i = 0; i < n - 1; i++) {
            deltas.push(bigSeen[i + 1] - bigSeen[i]);
        }
        // T_i = Δ_{i+1}·Δ_{i-1} - Δ_i² (for i = 1 … len-2)
        const Ts = [];
        for (let i = 1; i < deltas.length - 1; i++) {
            const t = deltas[i + 1] * deltas[i - 1] - deltas[i] * deltas[i];
            Ts.push(t);
        }
        // Compute G = gcd(|T_i|)
        let G = 0n;
        for (const v of Ts) {
            G = bigintGcd(G, v);
        }
        const maxSeen = bigSeen.reduce((a, b) => (a > b ? a : b), 0n);
        let m = 0n; // modulus (0 → unknown)
        if (G !== 0n) {
            // Find the smallest divisor of G that is > maxSeen – that must be the modulus.
            const absG = G < 0n ? -G : G;
            const divisors = [];
            const limit = BigInt(Math.floor(Math.sqrt(Number(absG))));
            for (let d = 1n; d <= limit; d++) {
                if (absG % d === 0n) {
                    divisors.push(d);
                    const other = absG / d;
                    if (other !== d) divisors.push(other);
                }
            }
            divisors.sort((a, b) => (a < b ? -1 : 1));
            for (const d of divisors) {
                if (d > maxSeen) {
                    m = d;
                    break;
                }
            }
            if (m === 0n) {
                // Fallback – use G itself if it is already larger.
                m = absG > maxSeen ? absG : maxSeen + 1n;
            }
        }
        let a, c;
        if (m !== 0n) {
            // Find a pivot Δ such that gcd(Δ, m) == 1 to compute a.
            let found = false;
            for (let i = 0; i < deltas.length - 1 && !found; i++) {
                const dPrev = ((deltas[i] % m) + m) % m;
                if (dPrev !== 0n && bigintGcd(dPrev, m) === 1n) {
                    const dNext = ((deltas[i + 1] % m) + m) % m;
                    const inv = modInv(dPrev, m);
                    if (inv !== null) {
                        a = (dNext * inv) % m;
                        const x0 = ((bigSeen[0] % m) + m) % m;
                        const x1 = ((bigSeen[1] % m) + m) % m;
                        c = (x1 - a * x0) % m;
                        if (c < 0n) c += m;
                        found = true;
                    }
                }
            }
            if (!found) {
                // Degenerate case – fall back to a = 0, c = next value.
                a = 0n;
                c = bigSeen[1];
            }
        } else {
            // No modulus discovered – the generator is linear (a = 1).
            a = 1n;
            c = deltas[0];
        }
        // Generate the next three codes.
        const out = [];
        let cur = bigSeen[bigSeen.length - 1];
        for (let i = 0; i < 3; i++) {
            if (m !== 0n) {
                cur = (a * cur + c) % m;
                if (cur < 0n) cur += m;
            } else {
                cur = a * cur + c; // Linear progression – no wrap.
            }
            out.push(Number(cur));
        }
        return out;
    }

    // ---------- 4. Cipher -------------------------------------------------------
    function solveCipher(text) {
        const englishFreq = [
            0.08167, 0.01492, 0.02782, 0.04253, 0.12702, 0.02228, 0.02015,
            0.06094, 0.06966, 0.00153, 0.00772, 0.04025, 0.02406, 0.06749,
            0.07507, 0.01929, 0.00095, 0.05987, 0.06327, 0.09056, 0.02758,
            0.00978, 0.02360, 0.00150, 0.01974, 0.00074,
        ];

        // Split the ciphertext into groups according to key position.
        function determineShifts(msg, keyLen) {
            const groups = Array.from({ length: keyLen }, () => []);
            let letterIdx = 0;
            for (let ch of msg) {
                if (ch >= 'A' && ch <= 'Z') {
                    groups[letterIdx % keyLen].push(ch.charCodeAt(0) - 65);
                    letterIdx++;
                }
            }
            const shifts = [];
            for (let pos = 0; pos < keyLen; pos++) {
                const freq = new Array(26).fill(0);
                for (const code of groups[pos]) freq[code]++;
                const total = groups[pos].length;
                let bestShift = 0;
                if (total === 0) {
                    shifts[pos] = 0;
                    continue;
                }
                // For very short groups, fall back to assuming the most frequent letter maps to 'E'.
                if (total < 5) {
                    let most = 0;
                    for (let i = 1; i < 26; i++) if (freq[i] > freq[most]) most = i;
                    bestShift = (most - 4 + 26) % 26; // 'E' is 4
                    shifts[pos] = bestShift;
                    continue;
                }
                // Otherwise use chi‑squared.
                let bestChi = Infinity;
                for (let s = 0; s < 26; s++) {
                    let chi = 0;
                    for (let i = 0; i < 26; i++) {
                        const observed = freq[i];
                        const expected = englishFreq[(i - s + 26) % 26] * total;
                        const diff = observed - expected;
                        chi += diff * diff / (expected || 1);
                    }
                    if (chi < bestChi) {
                        bestChi = chi;
                        bestShift = s;
                    }
                }
                shifts[pos] = bestShift;
            }
            return shifts;
        }

        function decodeWithShifts(msg, keyLen, shifts) {
            const chars = msg.split('');
            let idx = 0; // letter index
            for (let i = 0; i < chars.length; i++) {
                const ch = chars[i];
                if (ch >= 'A' && ch <= 'Z') {
                    const shift = shifts[idx % keyLen];
                    const decoded = ((ch.charCodeAt(0) - 65 - shift + 26) % 26) + 65;
                    chars[i] = String.fromCharCode(decoded);
                    idx++;
                }
            }
            return chars.join('');
        }

        const dict = ["THE","AND","TO","OF","HELLO","WORLD","YOU","I","A","IN","IS","IT","FOR","ON","WITH","HE","SHE","BE","AT","AS","THIS","THAT"];
        // Number of letters in the ciphertext (ignoring spaces/punctuation)
        const totalCipherLetters = (text.match(/[A-Z]/g) || []).length;
        let bestScore = -1;
        let bestChi = Infinity;
        let bestPlain = text;
        for (let keyLen = 4; keyLen <= 12; keyLen++) {
            const shifts = determineShifts(text, keyLen);
            const plain = decodeWithShifts(text, keyLen, shifts);
            // Dictionary word score.
            let dictScore = 0;
            const words = plain.match(/\b[A-Z]+\b/g) || [];
            for (const w of words) {
                if (dict.includes(w)) dictScore++;
            }
            // Compute chi‑squared statistic for the whole plaintext.
            const freqAll = new Array(26).fill(0);
            let totalLetters = 0;
            for (let ch of plain) {
                if (ch >= 'A' && ch <= 'Z') {
                    freqAll[ch.charCodeAt(0) - 65]++;
                    totalLetters++;
                }
            }
            if (totalLetters === 0) continue;
            let chi = 0;
            for (let i = 0; i < 26; i++) {
                const observed = freqAll[i];
                const expected = englishFreq[i] * totalLetters;
                const diff = observed - expected;
                chi += diff * diff / (expected || 1);
            }
            if (dictScore > bestScore || (dictScore === bestScore && chi < bestChi)) {
                bestScore = dictScore;
                bestChi = chi;
                bestPlain = plain;
            }
        }
        // If the best plain text contains no dictionary words and the ciphertext is short,
        // fall back to an exhaustive search for key length 4 (the smallest allowed).
        if (bestScore === 0 && totalCipherLetters <= 12) {
            const exhaustiveKeyLen = 4;
            const shifts = Array(exhaustiveKeyLen).fill(0);
            function rec(pos) {
                if (pos === exhaustiveKeyLen) {
                    const plain = decodeWithShifts(text, exhaustiveKeyLen, shifts);
                    // recompute scores
                    let dictScore = 0;
                    const words = plain.match(/\b[A-Z]+\b/g) || [];
                    for (const w of words) {
                        if (dict.includes(w)) dictScore++;
                    }
                    const freqAll = new Array(26).fill(0);
                    let totalLetters2 = 0;
                    for (let ch of plain) {
                        if (ch >= 'A' && ch <= 'Z') {
                            freqAll[ch.charCodeAt(0) - 65]++;
                            totalLetters2++;
                        }
                    }
                    if (totalLetters2 === 0) return;
                    let chi = 0;
                    for (let i = 0; i < 26; i++) {
                        const observed = freqAll[i];
                        const expected = englishFreq[i] * totalLetters2;
                        const diff = observed - expected;
                        chi += diff * diff / (expected || 1);
                    }
                    if (dictScore > bestScore || (dictScore === bestScore && chi < bestChi)) {
                        bestScore = dictScore;
                        bestChi = chi;
                        bestPlain = plain;
                    }
                    return;
                }
                for (let s = 0; s < 26; s++) {
                    shifts[pos] = s;
                    rec(pos + 1);
                }
            }
            rec(0);
        }
        return bestPlain;
    }

    // ---------- 5. Dials --------------------------------------------------------
    function solveDials(n, grid) {
        const N = n * n;
        const mod = 5;
        const inv = [0, 1, 3, 2, 4]; // modular inverses modulo 5
        const index = (r, c) => r * n + c;
        // Build matrix A (NxN) and RHS vector b such that A·x ≡ b (mod 5)
        const A = Array.from({ length: N }, () => Array(N).fill(0));
        const b = Array(N).fill(0);
        const dirs = [
            [0, 0],
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
        ];
        for (let r = 0; r < n; r++) {
            for (let c = 0; c < n; c++) {
                const row = index(r, c);
                b[row] = (mod - (grid[r][c] % mod)) % mod;
                for (const [dr, dc] of dirs) {
                    const rr = r + dr;
                    const cc = c + dc;
                    if (rr >= 0 && rr < n && cc >= 0 && cc < n) {
                        const col = index(rr, cc);
                        A[row][col] = (A[row][col] + 1) % mod;
                    }
                }
            }
        }
        // Gaussian elimination modulo 5
        const M = A.map(row => row.slice());
        const rhs = b.slice();
        let r = 0;
        for (let c = 0; c < N && r < N; c++) {
            // Find pivot row
            let sel = -1;
            for (let i = r; i < N; i++) {
                if (M[i][c] !== 0) {
                    sel = i;
                    break;
                }
            }
            if (sel === -1) continue;
            if (sel !== r) {
                const tmpRow = M[sel];
                M[sel] = M[r];
                M[r] = tmpRow;
                const tmpVal = rhs[sel];
                rhs[sel] = rhs[r];
                rhs[r] = tmpVal;
            }
            const invPivot = inv[M[r][c]];
            if (invPivot !== 1) {
                for (let j = c; j < N; j++) M[r][j] = (M[r][j] * invPivot) % mod;
                rhs[r] = (rhs[r] * invPivot) % mod;
            }
            // Eliminate column c from all other rows
            for (let i = 0; i < N; i++) {
                if (i === r) continue;
                const factor = M[i][c];
                if (factor !== 0) {
                    for (let j = c; j < N; j++) {
                        M[i][j] = (M[i][j] - factor * M[r][j]) % mod;
                        if (M[i][j] < 0) M[i][j] += mod;
                    }
                    rhs[i] = (rhs[i] - factor * rhs[r]) % mod;
                    if (rhs[i] < 0) rhs[i] += mod;
                }
            }
            r++;
        }
        // Extract solution – free variables stay 0.
        const x = Array(N).fill(0);
        // Determine leading column for each processed row.
        let row = 0;
        for (let col = 0; col < N && row < N; col++) {
            if (M[row][col] === 1) {
                x[col] = rhs[row];
                row++;
            }
        }
        const result = Array.from({ length: n }, () => Array(n).fill(0));
        for (let rr = 0; rr < n; rr++) {
            for (let cc = 0; cc < n; cc++) {
                result[rr][cc] = x[index(rr, cc)];
            }
        }
        return result;
    }

    // ---------- 6. Picture (Nonogram) ------------------------------------------
    function generateRowPatterns(clue, length) {
        const res = [];
        if (clue.length === 0) {
            res.push('.'.repeat(length));
            return res;
        }
        function recurse(idxRun, pos, acc) {
            if (idxRun === clue.length) {
                const rest = '.'.repeat(length - pos);
                res.push(acc + rest);
                return;
            }
            const run = clue[idxRun];
            const runsLeft = clue.length - idxRun - 1;
            const sumLeft = clue.slice(idxRun + 1).reduce((a, b) => a + b, 0);
            const maxStart = length - (run + sumLeft + runsLeft);
            for (let start = pos; start <= maxStart; start++) {
                const prefix = '.'.repeat(start - pos);
                const runStr = '#'.repeat(run);
                const sep = idxRun === clue.length - 1 ? '' : '.';
                const add = idxRun === clue.length - 1 ? 0 : 1;
                recurse(idxRun + 1, start + run + add, acc + prefix + runStr + sep);
            }
        }
        recurse(0, 0, '');
        return res;
    }

    function solvePicture(rowClues, colClues) {
        const R = rowClues.length;
        const C = colClues.length;
        const rowPatterns = rowClues.map(clue => generateRowPatterns(clue, C));
        // Order rows by fewest patterns first to improve pruning.
        const order = [...Array(R).keys()].sort((a, b) => rowPatterns[a].length - rowPatterns[b].length);
        const colState = Array.from({ length: C }, () => []);
        const solution = Array(R);

        function columnValid(colIdx) {
            const clue = colClues[colIdx];
            const cells = colState[colIdx];
            const runs = [];
            let i = 0;
            while (i < cells.length) {
                if (cells[i] === '#') {
                    let j = i;
                    while (j < cells.length && cells[j] === '#') j++;
                    runs.push(j - i);
                    i = j;
                } else i++;
            }
            if (runs.length > clue.length) return false;
            for (let r = 0; r < runs.length; r++) {
                const isLastRun = r === runs.length - 1;
                const lastCellHash = cells[cells.length - 1] === '#';
                if (isLastRun && lastCellHash) {
                    if (runs[r] > clue[r]) return false;
                } else {
                    if (runs[r] !== clue[r]) return false;
                }
            }
            if (cells.length === R) {
                if (runs.length !== clue.length) return false;
                for (let r = 0; r < runs.length; r++) if (runs[r] !== clue[r]) return false;
            }
            return true;
        }

        function backtrack(rowIdx) {
            if (rowIdx === R) return true;
            const r = order[rowIdx];
            for (const pat of rowPatterns[r]) {
                for (let c = 0; c < C; c++) colState[c].push(pat[c]);
                let ok = true;
                for (let c = 0; c < C && ok; c++) {
                    if (!columnValid(c)) ok = false;
                }
                if (ok) {
                    solution[r] = pat;
                    if (backtrack(rowIdx + 1)) return true;
                    solution[r] = undefined;
                }
                for (let c = 0; c < C; c++) colState[c].pop();
            }
            return false;
        }
        if (backtrack(0)) {
            return solution;
        }
        return [];
    }

    // ---------- 7. Lasers -------------------------------------------------------
    function solveLasers(grid, maxMirrors) {
        const rows = grid.length;
        const cols = grid[0].length;
        const crystals = [];
        const empty = [];
        const crystalIdx = new Map();
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const ch = grid[r][c];
                if (ch === '*') {
                    const idx = crystals.length;
                    crystals.push([r, c]);
                    crystalIdx.set(r + ',' + c, idx);
                } else if (ch === '.') {
                    empty.push([r, c]);
                }
            }
        }
        const total = crystals.length;
        const allMask = (1n << BigInt(total)) - 1n;

        function simulate(mirrorMap) {
            let r = 0,
                c = -1;
            let dr = 0,
                dc = 1; // heading right
            let visited = 0n;
            while (true) {
                r += dr;
                c += dc;
                if (r < 0 || r >= rows || c < 0 || c >= cols) break; // exit grid
                const cell = grid[r][c];
                if (cell === '#') break; // hit wall
                if (cell === '*') {
                    const idx = crystalIdx.get(r + ',' + c);
                    visited |= 1n << BigInt(idx);
                }
                const key = r + ',' + c;
                if (mirrorMap.has(key)) {
                    const mirror = mirrorMap.get(key);
                    if (mirror === '/') {
                        if (dr === -1 && dc === 0) {
                            dr = 0; dc = 1;
                        } else if (dr === 0 && dc === 1) {
                            dr = -1; dc = 0;
                        } else if (dr === 1 && dc === 0) {
                            dr = 0; dc = -1;
                        } else if (dr === 0 && dc === -1) {
                            dr = 1; dc = 0;
                        }
                    } else {
                        // \\ mirror
                        if (dr === -1 && dc === 0) {
                            dr = 0; dc = -1;
                        } else if (dr === 0 && dc === -1) {
                            dr = -1; dc = 0;
                        } else if (dr === 1 && dc === 0) {
                            dr = 0; dc = 1;
                        } else if (dr === 0 && dc === 1) {
                            dr = 1; dc = 0;
                        }
                    }
                }
            }
            return visited === allMask;
        }

        let solution = null;
        function recurse(posIdx, placed, mirrorMap) {
            if (solution) return;
            if (placed > maxMirrors) return;
            if (posIdx === empty.length) {
                if (simulate(mirrorMap)) {
                    const arr = [];
                    for (const [key, type] of mirrorMap.entries()) {
                        const [rr, cc] = key.split(',').map(Number);
                        arr.push([rr, cc, type]);
                    }
                    arr.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
                    solution = arr;
                }
                return;
            }
            // Skip this square.
            recurse(posIdx + 1, placed, mirrorMap);
            if (solution) return;
            const [rr, cc] = empty[posIdx];
            const key = rr + ',' + cc;
            // Place '/' mirror.
            mirrorMap.set(key, '/');
            recurse(posIdx + 1, placed + 1, mirrorMap);
            if (solution) return;
            // Place '\\' mirror.
            mirrorMap.set(key, '\\');
            recurse(posIdx + 1, placed + 1, mirrorMap);
            // Backtrack.
            mirrorMap.delete(key);
        }
        recurse(0, 0, new Map());
        return solution || [];
    }

    // ---------- 8. Guards -------------------------------------------------------
    function solveGuards(grid, guards) {
        const R = grid.length;
        const C = grid[0].length;
        const wall = '#';
        let start = null;
        let exit = null;
        for (let r = 0; r < R; r++) {
            for (let c = 0; c < C; c++) {
                const ch = grid[r][c];
                if (ch === 'S') start = [r, c];
                if (ch === 'E') exit = [r, c];
            }
        }
        if (!start || !exit) return '';
        const guardPaths = guards.map(g => g.path.map(p => [p[0], p[1]]));
        const guardLengths = guardPaths.map(p => p.length);
        const gcd = (a, b) => {
            while (b) { const t = a % b; a = b; b = t; }
            return a;
        };
        const lcm = (a, b) => (a / gcd(a, b)) * b;
        let period = 1;
        for (const len of guardLengths) period = lcm(period, len);
        if (period === 0) period = 1;
        const seenPerTick = Array.from({ length: period }, () => new Set());
        for (let t = 0; t < period; t++) {
            const set = seenPerTick[t];
            for (let gi = 0; gi < guardPaths.length; gi++) {
                const path = guardPaths[gi];
                const len = path.length;
                const cur = path[t % len];
                set.add(cur[0] + ',' + cur[1]); // guard sees its own square
                if (len === 1) continue;
                const nxt = path[(t + 1) % len];
                const dr = nxt[0] - cur[0];
                const dc = nxt[1] - cur[1];
                if (dr === 0 && dc === 0) continue;
                let rr = cur[0] + dr;
                let cc = cur[1] + dc;
                while (rr >= 0 && rr < R && cc >= 0 && cc < C && grid[rr][cc] !== wall) {
                    set.add(rr + ',' + cc);
                    rr += dr;
                    cc += dc;
                }
            }
        }
        const dirs = [
            [-1, 0, 'U'],
            [1, 0, 'D'],
            [0, -1, 'L'],
            [0, 1, 'R'],
            [0, 0, 'W'],
        ];
        const startKey = start[0] + ',' + start[1] + ',' + 0;
        const visited = new Set([startKey]);
        const queue = [{ r: start[0], c: start[1], t: 0, path: '' }];
        while (queue.length) {
            const cur = queue.shift();
            const { r, c, t, path } = cur;
            if (r === exit[0] && c === exit[1]) return path;
            const nextTick = (t + 1) % period;
            const seenNow = seenPerTick[nextTick];
            for (const [dr, dc, ch] of dirs) {
                const nr = r + dr;
                const nc = c + dc;
                if (nr < 0 || nr >= R || nc < 0 || nc >= C) continue;
                if (grid[nr][nc] === wall) continue;
                const key = nr + ',' + nc;
                if (seenNow.has(key)) continue; // square is observed
                // Swap check.
                let swap = false;
                for (let gi = 0; gi < guardPaths.length && !swap; gi++) {
                    const curGuard = guardPaths[gi][t % guardLengths[gi]];
                    const nxtGuard = guardPaths[gi][nextTick % guardLengths[gi]];
                    if (curGuard[0] === nr && curGuard[1] === nc && nxtGuard[0] === r && nxtGuard[1] === c) {
                        swap = true;
                    }
                }
                if (swap) continue;
                const stateKey = nr + ',' + nc + ',' + nextTick;
                if (!visited.has(stateKey)) {
                    visited.add(stateKey);
                    queue.push({ r: nr, c: nc, t: nextTick, path: path + ch });
                }
            }
        }
        return '';
    }

    // ---------- 9. Crates (Sokoban) -------------------------------------------
    function solveCrates(grid) {
        const R = grid.length;
        const C = grid[0].length;
        const walls = new Set();
        const targets = new Set();
        let player = null;
        const crates = [];
        for (let r = 0; r < R; r++) {
            for (let c = 0; c < C; c++) {
                const ch = grid[r][c];
                if (ch === '#') walls.add(r + ',' + c);
                if (ch === '.' || ch === '+' || ch === '*') targets.add(r + ',' + c);
                if (ch === '@' || ch === '+') player = [r, c];
                if (ch === '$' || ch === '*') crates.push([r, c]);
            }
        }
        const dirs = [
            [-1, 0, 'U'],
            [1, 0, 'D'],
            [0, -1, 'L'],
            [0, 1, 'R'],
        ];
        const serialize = (pr, pc, crateArr) => {
            const sorted = crateArr.map(p => p[0] + ',' + p[1]).sort().join('|');
            return pr + ',' + pc + '|' + sorted;
        };
        const startKey = serialize(player[0], player[1], crates);
        const visited = new Set([startKey]);
        const queue = [{ pr: player[0], pc: player[1], crates: crates.map(p => p.slice()), moves: '' }];
        const isGoal = (crateArr) => crateArr.every(p => targets.has(p[0] + ',' + p[1]));
        while (queue.length) {
            const node = queue.shift();
            if (isGoal(node.crates)) return node.moves;
            const crateSet = new Set(node.crates.map(p => p[0] + ',' + p[1]));
            for (let ci = 0; ci < node.crates.length; ci++) {
                const [cr, cc] = node.crates[ci];
                for (const [dr, dc, pushChar] of dirs) {
                    const nr = cr + dr;
                    const nc = cc + dc; // new crate position
                    const behindR = cr - dr;
                    const behindC = cc - dc; // player must stand here
                    // Validate new crate cell.
                    if (nr < 0 || nr >= R || nc < 0 || nc >= C) continue;
                    const newKey = nr + ',' + nc;
                    if (walls.has(newKey) || crateSet.has(newKey)) continue;
                    // Validate behind cell for player.
                    if (behindR < 0 || behindR >= R || behindC < 0 || behindC >= C) continue;
                    const behindKey = behindR + ',' + behindC;
                    if (walls.has(behindKey) || crateSet.has(behindKey)) continue;
                    // Find path for player to reach behind cell without moving crates.
                    const path = bfsPath(node.pr, node.pc, behindR, behindC, walls, crateSet);
                    if (path === null) continue;
                    // Simple dead‑lock detection – corner rule.
                    if (isDeadlock([nr, nc], walls, targets)) continue;
                    const newCrates = node.crates.map(p => p.slice());
                    newCrates[ci] = [nr, nc];
                    const newPlayerR = cr;
                    const newPlayerC = cc;
                    const newMoves = node.moves + path + pushChar;
                    const key = serialize(newPlayerR, newPlayerC, newCrates);
                    if (visited.has(key)) continue;
                    visited.add(key);
                    queue.push({ pr: newPlayerR, pc: newPlayerC, crates: newCrates, moves: newMoves });
                }
            }
        }
        return '';

        // Helper: BFS to find shortest path from (sr,sc) to (tr,tc) avoiding walls and crates.
        function bfsPath(sr, sc, tr, tc, wallsSet, cratesSet) {
            const q = [{ r: sr, c: sc, p: '' }];
            const seen = new Set([sr + ',' + sc]);
            while (q.length) {
                const cur = q.shift();
                if (cur.r === tr && cur.c === tc) return cur.p;
                for (const [dr, dc, ch] of dirs) {
                    const nr = cur.r + dr;
                    const nc = cur.c + dc;
                    if (nr < 0 || nr >= R || nc < 0 || nc >= C) continue;
                    const key = nr + ',' + nc;
                    if (wallsSet.has(key) || cratesSet.has(key) || seen.has(key)) continue;
                    seen.add(key);
                    q.push({ r: nr, c: nc, p: cur.p + ch });
                }
            }
            return null;
        }

        function isDeadlock(pos, wallsSet, targetSet) {
            const key = pos[0] + ',' + pos[1];
            if (targetSet.has(key)) return false;
            const up = wallsSet.has((pos[0] - 1) + ',' + pos[1]);
            const down = wallsSet.has((pos[0] + 1) + ',' + pos[1]);
            const left = wallsSet.has(pos[0] + ',' + (pos[1] - 1));
            const right = wallsSet.has(pos[0] + ',' + (pos[1] + 1));
            if ((up && left) || (up && right) || (down && left) || (down && right)) return true;
            return false;
        }
    }

    // ---------- 10. Loot --------------------------------------------------------
    function solveLoot(W, V, items) {
        const dp = Array.from({ length: W + 1 }, () => Array(V + 1).fill(-Infinity));
        const prev = Array.from({ length: W + 1 }, () => Array(V + 1).fill(null));
        dp[0][0] = 0;
        for (let i = 0; i < items.length; i++) {
            const it = items[i];
            for (let w = W; w >= it.w; w--) {
                for (let v = V; v >= it.v; v--) {
                    const cand = dp[w - it.w][v - it.v];
                    if (cand !== -Infinity) {
                        const newGold = cand + it.gold;
                        if (newGold > dp[w][v]) {
                            dp[w][v] = newGold;
                            prev[w][v] = { pw: w - it.w, pv: v - it.v, idx: i };
                        }
                    }
                }
            }
        }
        let bestW = 0,
            bestV = 0,
            bestGold = -Infinity;
        for (let w = 0; w <= W; w++) {
            for (let v = 0; v <= V; v++) {
                if (dp[w][v] > bestGold) {
                    bestGold = dp[w][v];
                    bestW = w;
                    bestV = v;
                }
            }
        }
        const chosen = [];
        let cw = bestW,
            cv = bestV;
        while (prev[cw][cv]) {
            const { pw, pv, idx } = prev[cw][cv];
            chosen.push(idx);
            cw = pw;
            cv = pv;
        }
        chosen.reverse();
        return chosen;
    }

    // ---------- Master dispatcher ------------------------------------------------
    function crack(lock) {
        switch (lock.type) {
            case 'keypad':
                return solveKeypad(lock.seen);
            case 'cipher':
                return solveCipher(lock.text);
            case 'dials':
                return solveDials(lock.n, lock.grid);
            case 'picture':
                return solvePicture(lock.rows, lock.cols);
            case 'lasers':
                return solveLasers(lock.grid, lock.mirrors);
            case 'guards':
                return solveGuards(lock.grid, lock.guards);
            case 'crates':
                return solveCrates(lock.grid);
            case 'loot':
                return solveLoot(lock.weight, lock.volume, lock.items);
            default:
                throw new Error('Unsupported lock type: ' + lock.type);
        }
    }

    // Export globally.
    globalThis.crack = crack;
})();
