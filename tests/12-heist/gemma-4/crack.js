function gcd(a, b) {
    a = BigInt(a); b = BigInt(b);
    while (b !== 0n) {
        a %= b;
        [a, b] = [b, a];
    }
    return a;
}

function modInverse(a, m) {
    let m0 = m, t, q;
    let x0 = 0n, x1 = 1n;
    if (m === 1n) return 0n;
    while (a > 1n) {
        if (m === 0n) return 0n; // Should not happen
        q = a / m;
        t = m;
        m = a % m;
        a = t;
        t = x0;
        x0 = x1 - q * x0;
        x1 = t;
    }
    if (x1 < 0n) x1 += m0;
    return x1;
}

function solveKeypad(lock) {
    const seen = lock.seen.map(BigInt);
    const n = seen.length;
    const y = [];
    for (let i = 0; i < n - 1; i++) {
        y.push(seen[i + 1] - seen[i]);
    }

    let m = 0n;
    for (let i = 0; i < y.length - 2; i++) {
        const val = y[i + 2] * y[i] - y[i + 1] * y[i + 1];
        const absVal = val < 0n ? -val : val;
        if (absVal === 0n) continue;
        if (m === 0n) m = absVal;
        else m = gcd(m, absVal);
    }

    if (m === 0n) return []; // Should not happen based on problem description

    const y0 = (y[0] % m + m) % m;
    const y1 = (y[1] % m + m) % m;
    const a = (y1 * modInverse(y0, m)) % m;
    const c = (seen[1] - (a * seen[0]) % m + m) % m;

    let last = seen[n - 1];
    const results = [];
    for (let i = 0; i < 3; i++) {
        last = (a * last + c) % m;
        results.push(Number(last));
    }
    return results;
}

function solveCipher(lock) {
    const text = lock.text;
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    const englishFreqs = {
        'A': 0.08167, 'B': 0.01497, 'C': 0.02782, 'D': 0.04253, 'E': 0.12702, 'F': 0.02228,
        'G': 0.02015, 'H': 0.06094, 'I': 0.06966, 'J': 0.00153, 'K': 0.00772, 'L': 0.04025,
        'M': 0.02406, 'N': 0.06749, 'O': 0.07507, 'P': 0.01929, 'Q': 0.00095, 'R': 0.05987,
        'S': 0.06327, 'T': 0.09056, 'U': 0.02758, 'V': 0.00978, 'W': 0.02360, 'X': 0.00150,
        'Y': 0.01974, 'Z': 0.00074
    };

    function decrypt(ciphertext, key) {
        let result = "";
        let keyIdx = 0;
        for (let i = 0; i < ciphertext.length; i++) {
            const char = ciphertext[i];
            const pos = alphabet.indexOf(char);
            if (pos === -1) {
                result += char;
                continue;
            }
            const keyChar = key[keyIdx % key.length];
            const keyPos = alphabet.indexOf(keyChar);
            let decryptedPos = (pos - keyPos + 26) % 26;
            result += alphabet[decryptedPos];
            keyIdx++;
        }
        return result;
    }

    function chiSquared(text) {
        const counts = new Array(26).fill(0);
        let total = 0;
        for (let char of text) {
            const pos = alphabet.indexOf(char);
            if (pos !== -1) {
                counts[pos]++;
                total++;
            }
        }
        if (total === 0) return Infinity;
        let chi = 0;
        for (let i = 0; i < 26; i++) {
            const expected = englishFreqs[alphabet[i]] * total;
            chi += Math.pow(counts[i] - expected, 2) / expected;
        }
        return chi;
    }

    let bestText = "";
    let minChi = Infinity;

    for (let len = 4; len <= 12; len++) {
        const keys = [];
        for (let i = 0; i < len; i++) {
            const pos = [];
            let textIdx = 0;
            let charIdx = 0;
            while (charIdx < text.length) {
                if (alphabet.includes(text[charIdx])) {
                    if (textIdx % len === i) {
                        pos.push(text[charIdx]);
                    }
                    textIdx++;
                }
                charIdx++;
            }
            
            let bestShiftChar = 'A';
            let minSChi = Infinity;
            for (let s = 0; s < 26; s++) {
                const decryptedChars = pos.map(c => {
                    const p = alphabet.indexOf(c);
                    return alphabet[(p - s + 26) % 26];
                }).join('');
                const sChi = chiSquared(decryptedChars);
                if (sChi < minSChi) {
                    minSChi = sChi;
                    bestShiftChar = alphabet[s];
                }
            }
            keys.push(bestShiftChar);
        }
        
        const currentKey = keys.join('');
        const currentText = decrypt(text, currentKey);
        const currentChi = chiSquared(currentText);
        if (currentChi < minChi) {
            minChi = currentChi;
            bestText = currentText;
        }
    }
    return bestText;
}

function solveDials(lock) {
    const n = lock.n;
    const grid = lock.grid;
    const size = n * n;
    const matrix = [];
    const b = [];

    for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
            const row = new Array(size).fill(0);
            row[r * n + c] = 1;
            if (r > 0) row[(r - 1) * n + c] = 1;
            if (r < n - 1) row[(r + 1) * n + c] = 1;
            if (c > 0) row[r * n + (c - 1)] = 1;
            if (c < n - 1) row[r * n + (c + 1)] = 1;
            matrix.push(row);
            b.push((5 - grid[r][c]) % 5);
        }
    }

    for (let i = 0; i < size; i++) {
        let pivot = i;
        while (pivot < size && matrix[pivot][i] === 0) pivot++;
        if (pivot === size) continue;
        [matrix[i], matrix[pivot]] = [matrix[pivot], matrix[i]];
        [b[i], b[pivot]] = [b[pivot], b[i]];

        const inv = [0, 1, 3, 2, 4][matrix[i][i]];
        for (let j = i; j < size; j++) matrix[i][j] = (matrix[i][j] * inv) % 5;
        b[i] = (b[i] * inv) % 5;

        for (let k = 0; k < size; k++) {
            if (k !== i) {
                const factor = matrix[k][i];
                for (let j = i; j < size; j++) {
                    matrix[k][j] = (matrix[k][j] - factor * matrix[i][j] % 5 + 5) % 5;
                }
                b[k] = (b[k] - factor * b[i] % 5 + 5) % 5;
            }
        }
    }

    const result = [];
    for (let r = 0; r < n; r++) {
        const row = [];
        for (let c = 0; c < n; c++) {
            row.push(b[r * n + c]);
        }
        result.push(row);
    }
    return result;
}

function solvePicture(lock) {
    const rows = lock.rows;
    const cols = lock.cols;
    const numRows = rows.length;
    const numCols = cols.length;
    const grid = Array.from({ length: numRows }, () => new Array(numCols).fill(null));

    function checkRow(r, rowGrid) {
        const run = [];
        let count = 0;
        for (let c = 0; c < numCols; c++) {
            if (rowGrid[c] === '#') {
                count++;
            } else if (count > 0) {
                run.push(count);
                count = 0;
            }
        }
        if (count > 0) run.push(count);
        if (run.length !== rows[r].length) return false;
        for (let i = 0; i < run.length; i++) {
            if (run[i] !== rows[r][i]) return false;
        }
        return true;
    }

    function checkCol(c, colGrid) {
        const run = [];
        let count = 0;
        for (let r = 0; r < numRows; r++) {
            if (colGrid[r] === '#') {
                count++;
            } else if (count > 0) {
                run.push(count);
                count = 0;
            }
        }
        if (count > 0) run.push(count);
        if (run.length !== cols[c].length) return false;
        for (let i = 0; i < run.length; i++) {
            if (run[i] !== cols[c][i]) return false;
        }
        return true;
    }

    function solve(r, c) {
        if (r === numRows) {
            for (let col = 0; col < numCols; col++) {
                const colGrid = grid.map(row => row[col]);
                if (!checkCol(col, colGrid)) return false;
            }
            return true;
        }

        const nextR = c === numCols - 1 ? r + 1 : r;
        const nextC = c === numCols - 1 ? 0 : c + 1;

        for (const val of ['#', '.']) {
            grid[r][c] = val;
            if (c === numCols - 1) {
                if (!checkRow(r, grid[r])) continue;
            }
            if (solve(nextR, nextC)) return true;
        }
        return false;
    }

    solve(0, 0);
    return grid.map(row => row.join(''));
}

function solveLasers(lock) {
    const grid = lock.grid;
    const kMax = lock.mirrors;
    const numRows = grid.length;
    const numCols = grid[0].length;
    const crystals = [];
    for (let r = 0; r < numRows; r++) {
        for (let c = 0; c < numCols; c++) {
            if (grid[r][c] === '*') crystals.push([r, c]);
        }
    }

    function simulate(mirrors) {
        let r = 0, c = 0, dir = 'R';
        const visitedCrystals = new Set();
        const visitedStates = new Set();

        while (true) {
            const state = `${r},${c},${dir}`;
            if (visitedStates.has(state)) return visitedCrystals;
            visitedStates.add(state);

            if (grid[r][c] === '#') return visitedCrystals;
            if (grid[r][c] === '*') visitedCrystals.add(`${r},${c}`);
            
            const mirror = mirrors.find(m => m[0] === r && m[1] === c);
            if (mirror) {
                if (mirror[2] === '/') {
                    dir = dir === 'R' ? 'U' : dir === 'L' ? 'D' : dir === 'U' ? 'R' : 'L';
                } else if (mirror[2] === '\\') {
                    dir = dir === 'R' ? 'D' : dir === 'L' ? 'U' : dir === 'U' ? 'L' : 'R';
                }
            }

            if (dir === 'R') c++;
            else if (dir === 'L') c--;
            else if (dir === 'U') r--;
            else if (dir === 'D') r++;

            if (r < 0 || r >= numRows || c < 0 || c >= numCols) break;
        }
        return visitedCrystals;
    }

    const emptySquares = [];
    for (let r = 0; r < numRows; r++) {
        for (let c = 0; c < numCols; c++) {
            if (grid[r][c] === '.') emptySquares.push([r, c]);
        }
    }

    function backtrack(idx, currentMirrors) {
        if (currentMirrors.length <= kMax) {
            const visited = simulate(currentMirrors);
            if (visited.size === crystals.length) return currentMirrors;
        }
        if (currentMirrors.length === kMax || idx === emptySquares.length) return null;

        for (let i = idx; i < emptySquares.length; i++) {
            const [r, c] = emptySquares[i];
            for (const type of ['/', '\\']) {
                const res = backtrack(i + 1, [...currentMirrors, [r, c, type]]);
                if (res) return res;
            }
        }
        return null;
    }

    return backtrack(0, []);
}

function solveGuards(lock) {
    const grid = lock.grid;
    const numRows = grid.length;
    const numCols = grid[0].length;
    let start, exit;
    for (let r = 0; r < numRows; r++) {
        for (let c = 0; c < numCols; c++) {
            if (grid[r][c] === 'S') start = [r, c];
            if (grid[r][c] === 'E') exit = [r, c];
        }
    }

    const guards = lock.guards;
    const queue = [{ r: start[0], c: start[1], t: 0, path: "" }];
    const visited = new Set();

    const lcm = guards.reduce((acc, g) => {
        const len = g.path.length;
        const gcd = (a, b) => b === 0 ? a : gcd(b, a % b);
        return (acc * len) / gcd(acc, len);
    }, 1);

    while (queue.length > 0) {
        const { r, c, t, path } = queue.shift();
        const stateKey = `${r},${c},${t % lcm}`;
        if (visited.has(stateKey)) continue;
        visited.add(stateKey);

        if (r === exit[0] && c === exit[1]) return path;

        const dirs = [
            { dr: -1, dc: 0, char: 'U' },
            { dr: 1, dc: 0, char: 'D' },
            { dr: 0, dc: -1, char: 'L' },
            { dr: 0, dc: 1, char: 'R' },
            { dr: 0, dc: 0, char: 'W' },
        ];

        for (const { dr, dc, char } of dirs) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr < 0 || nr >= numRows || nc < 0 || nc >= numCols || grid[nr][nc] === '#') continue;

            const nextT = t + 1;
            let seen = false;
            for (const g of guards) {
                const pos = g.path[nextT % g.path.length];
                const nextPos = g.path[(nextT + 1) % g.path.length];
                const drG = nextPos[0] - pos[0];
                const dcG = nextPos[1] - pos[1];
                for (let i = 0; i <= 4; i++) {
                    const vr = pos[0] + i * drG;
                    const vc = pos[1] + i * dcG;
                    if (vr < 0 || vr >= numRows || vc < 0 || vc >= numCols || grid[vr][vc] === '#') break;
                    if (vr === nr && vc === nc) {
                        seen = true;
                        break;
                    }
                }
                if (seen) break;
                if (pos[0] === nr && pos[1] === nc && r === nextPos[0] && c === nextPos[1]) {
                    seen = true;
                    break;
                }
            }
            if (!seen) {
                queue.push({ r: nr, c: nc, t: nextT, path: path + char });
            }
        }
    }
}

function solveCrates(lock) {
    const grid = lock.grid;
    const numRows = grid.length;
    const numCols = grid[0].length;
    let player, crates = [], targets = [];
    for (let r = 0; r < numRows; r++) {
        for (let c = 0; c < numCols; c++) {
            const char = grid[r][c];
            if (char === '@') player = [r, c];
            else if (char === '+') { player = [r, c]; targets.push([r, c]); }
            else if (char === '$') crates.push([r, c]);
            else if (char === '*') { crates.push([r, c]); targets.push([r, c]); }
            else if (char === '.') targets.push([r, c]);
        }
    }

    const targetSet = new Set(targets.map(t => `${t[0]},${t[1]}`));
    function isSolved(currentCrates) {
        return currentCrates.every(c => targetSet.has(`${c[0]},${c[1]}`));
    }

    const startCrates = crates.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const queue = [{ r: player[0], c: player[1], crates: startCrates, path: "" }];
    const visited = new Set();

    while (queue.length > 0) {
        const { r, c, crates: currentCrates, path } = queue.shift();
        const state = `${r},${c},${currentCrates.map(c => `${c[0]},${c[1]}`).join('|')}`;
        if (visited.has(state)) continue;
        visited.add(state);

        if (isSolved(currentCrates)) return path;

        const dirs = [
            { dr: -1, dc: 0, char: 'U' },
            { dr: 1, dc: 0, char: 'D' },
            { dr: 0, dc: -1, char: 'L' },
            { dr: 0, dc: 1, char: 'R' },
        ];

        for (const { dr, dc, char } of dirs) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr < 0 || nr >= numRows || nc < 0 || nc >= numCols || grid[nr][nc] === '#') continue;
            const crateIdx = currentCrates.findIndex(cr => cr[0] === nr && cr[1] === nc);
            if (crateIdx !== -1) {
                const nnr = nr + dr;
                const nnc = nc + dc;
                if (nnr < 0 || nnr >= numRows || nnc < 0 || nnc >= numCols || grid[nnr][nnc] === '#' || currentCrates.some(cr => cr[0] === nnr && cr[1] === nnc)) continue;
                const nextCrates = [...currentCrates];
                nextCrates[crateIdx] = [nnr, nnc];
                nextCrates.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
                queue.push({ r: nr, c: nc, crates: nextCrates, path: path + char });
            } else {
                queue.push({ r: nr, c: nc, crates: currentCrates, path: path + char });
            }
        }
    }
}

function solveLoot(lock) {
    const W = lock.weight;
    const V = lock.volume;
    const items = lock.items;
    const n = items.length;
    const dp = Array.from({ length: W + 1 }, () => new Array(V + 1).fill(0));
    const keep = Array.from({ length: n }, () => Array.from({ length: W + 1 }, () => new Array(V + 1).fill(false)));

    for (let i = 0; i < n; i++) {
        const { w, v, gold } = items[i];
        for (let j = W; j >= w; j--) {
            for (let k = V; k >= v; k--) {
                if (dp[j - w][k - v] + gold > dp[j][k]) {
                    dp[j][k] = dp[j - w][k - v] + gold;
                    keep[i][j][k] = true;
                }
            }
        }
    }

    const result = [];
    let currW = W, currV = V;
    for (let i = n - 1; i >= 0; i--) {
        if (keep[i][currW][currV]) {
            result.push(i);
            currW -= items[i].w;
            currV -= items[i].v;
        }
    }
    return result.sort((a, b) => a - b);
}

globalThis.crack = function(lock) {
    switch(lock.type) {
        case 'keypad': return solveKeypad(lock);
        case 'cipher': return solveCipher(lock);
        case 'dials': return solveDials(lock);
        case 'picture': return solvePicture(lock);
        case 'lasers': return solveLasers(lock);
        case 'guards': return solveGuards(lock);
        case 'crates': return solveCrates(lock);
        case 'loot': return solveLoot(lock);
    }
};
