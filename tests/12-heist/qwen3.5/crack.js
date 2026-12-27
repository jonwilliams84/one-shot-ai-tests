// The Cracker - solves all 8 lock types
(function() {
  globalThis.crack = function(lock) {
    switch (lock.type) {
      case 'keypad': return solveKeypad(lock);
      case 'cipher': return solveCipher(lock);
      case 'dials': return solveDials(lock);
      case 'picture': return solvePicture(lock);
      case 'lasers': return solveLasers(lock);
      case 'guards': return solveGuards(lock);
      case 'crates': return solveCrates(lock);
      case 'loot': return solveLoot(lock);
      default: throw new Error('Unknown lock type: ' + lock.type);
    }
  };

  // ============ KEYPAD ============
  // Linear congruential generator: next = (a * last + c) mod m
  function solveKeypad(lock) {
    const seen = lock.seen;
    if (seen.length < 3) return [];
    
    // First try the cross-product method
    let m = findLCGModulus(seen);
    let params = null;
    
    if (m && m < (1 << 40)) {
      params = tryFindLCGParams(seen, m);
    }
    
    // Brute force search for small m values
    if (!params) {
      for (let testM = 100; testM < 100000 && testM < (1 << 30); testM++) {
        params = tryFindLCGParams(seen, testM);
        if (params) {
          m = testM;
          break;
        }
      }
    }
    
    if (!params) return [];
    
    const { a, c } = params;
    const result = [];
    let last = seen[seen.length - 1];
    for (let i = 0; i < 3; i++) {
      last = (a * last + c) % m;
      result.push(last);
    }
    return result;
  }
  
  function findLCGModulus(seen) {
    if (seen.length < 4) return null;
    
    const diffs = [];
    for (let i = 0; i < seen.length - 1; i++) {
      diffs.push(seen[i + 1] - seen[i]);
    }
    
    // For LCG: s_{n+1} = a * s_n mod m
    // So s_{n+1} * s_{n-1} = s_n^2 mod m
    // Therefore m divides (s_{n+1} * s_{n-1} - s_n^2)
    
    const T = [];
    for (let i = 1; i < diffs.length - 1; i++) {
      const val = diffs[i + 1] * diffs[i - 1] - diffs[i] * diffs[i];
      if (val !== 0) T.push(Math.abs(val));
    }
    
    if (T.length === 0) return null;
    
    let m = T[0];
    for (let i = 1; i < T.length; i++) {
      m = gcd(m, T[i]);
    }
    
    if (m > 1 && m < (1 << 40)) {
      if (tryFindLCGParams(seen, m)) return m;
    }
    
    const factors = getFactors(m);
    for (const f of factors) {
      if (f > 1 && f < (1 << 40) && tryFindLCGParams(seen, f)) {
        return f;
      }
    }
    
    return null;
  }
  
  function tryFindLCGParams(seen, m) {
    if (m <= 1) return null;
    
    const d1 = ((seen[1] - seen[0]) % m + m) % m;
    const d2 = ((seen[2] - seen[1]) % m + m) % m;
    
    if (d1 === 0) {
      for (let i = 1; i < seen.length; i++) {
        if (seen[i] !== seen[0]) return null;
      }
      return { a: 1, c: seen[0], m };
    }
    
    const [g, inv] = extGCD(d1, m);
    if (g !== 1) return null;
    
    const aInv = ((inv % m) + m) % m;
    const a = (d2 * aInv) % m;
    const c = ((seen[1] - a * seen[0]) % m + m) % m;
    
    let val = seen[0];
    for (let i = 1; i < seen.length; i++) {
      val = (a * val + c) % m;
      if (val !== seen[i]) return null;
    }
    
    return { a, c, m };
  }
  
  function extGCD(a, b) {
    if (b === 0) return [a, 1, 0];
    const [g, x, y] = extGCD(b, a % b);
    return [g, y, x - Math.floor(a/b) * y];
  }
  
  function gcd(a, b) {
    a = Math.abs(a);
    b = Math.abs(b);
    while (b) { [a, b] = [b, a % b]; }
    return a;
  }
  
  function modInverse(a, m) {
    a = ((a % m) + m) % m;
    let [old_r, r] = [a, m];
    let [old_s, s] = [1, 0];
    while (r !== 0) {
      const q = Math.floor(old_r / r);
      [old_r, r] = [r, old_r - q * r];
      [old_s, s] = [s, old_s - q * s];
    }
    if (old_r !== 1) return null;
    return ((old_s % m) + m) % m;
  }
  
  function getFactors(n) {
    const factors = [];
    for (let i = 2; i * i <= n && i < (1 << 20); i++) {
      if (n % i === 0) {
        factors.push(i);
        if (i !== n / i) factors.push(n / i);
      }
    }
    return factors;
  }

  // ============ CIPHER ============
  // Vigenere cipher decryption
  function solveCipher(lock) {
    const text = lock.text;
    const letters = text.replace(/[^A-Z]/g, '');
    
    // Try Vigenere with key lengths 4-12
    for (let keyLen = 4; keyLen <= 12; keyLen++) {
      const key = findVigenereKey(letters, keyLen);
      if (key && key.length === keyLen) {
        const decrypted = decryptVigenere(text, key);
        if (looksLikeEnglish(decrypted)) {
          return decrypted;
        }
      }
    }
    
    // Try Caesar cipher (single letter shift)
    for (let shift = 1; shift < 26; shift++) {
      let result = '';
      let keyIdx = 0;
      for (const c of text) {
        if (c >= 'A' && c <= 'Z') {
          result += String.fromCharCode(((c.charCodeAt(0) - 65 - shift + 26) % 26) + 65);
          keyIdx++;
        } else {
          result += c;
        }
      }
      if (looksLikeEnglish(result)) return result;
    }
    
    // Try common Vigenere keys
    return bruteForceVigenere(text);
  }
  
  function findVigenereKey(letters, keyLen) {
    if (letters.length < keyLen * 3) return null;
    
    const key = [];
    for (let i = 0; i < keyLen; i++) {
      const chars = [];
      for (let j = i; j < letters.length; j += keyLen) {
        chars.push(letters.charCodeAt(j) - 65);
      }
      
      let bestShift = 0;
      let bestScore = -Infinity;
      
      for (let shift = 0; shift < 26; shift++) {
        let score = 0;
        for (const c of chars) {
          const decrypted = (c - shift + 26) % 26;
          score += englishFreq[decrypted];
        }
        if (score > bestScore) {
          bestScore = score;
          bestShift = shift;
        }
      }
      
      key.push(bestShift);
    }
    
    return key;
  }
  
  function decryptVigenere(text, key) {
    let keyIdx = 0;
    let result = '';
    
    for (const c of text) {
      if (c >= 'A' && c <= 'Z') {
        const shift = key[keyIdx % key.length];
        const decrypted = String.fromCharCode(((c.charCodeAt(0) - 65 - shift + 26) % 26) + 65);
        result += decrypted;
        keyIdx++;
      } else {
        result += c;
      }
    }
    
    return result;
  }
  
  function looksLikeEnglish(text) {
    const upper = text.toUpperCase();
    const patterns = ['THE', 'AND', 'ING', 'TION', 'THAT', 'WITH', 'FOR', 'HAVE', 'THIS', 'WERE', 'THEY', 'THEIR', 'QUICK', 'BROWN', 'FOX', 'JUMP', 'OVER', 'LAZY', 'DOG', 'THEY', 'THEM'];
    let matches = 0;
    for (const p of patterns) {
      if (upper.includes(p)) matches++;
    }
    return matches >= 1;
  }
  
  function bruteForceVigenere(text) {
    const letters = text.replace(/[^A-Z]/g, '');
    if (letters.length < 8) return text;
    
    // Try common key words
    const commonKeys = ['THE', 'AND', 'YOU', 'THEY', 'THEIR', 'WHERE', 'WHICH', 'THAT', 'THIS', 'WILL', 'HAVE', 'FROM'];
    
    for (const keyStr of commonKeys) {
      const key = keyStr.split('').map(c => c.charCodeAt(0) - 65);
      const decrypted = decryptVigenere(text, key);
      if (looksLikeEnglish(decrypted)) {
        return decrypted;
      }
    }
    
    // Try Caesar cipher as fallback
    for (let shift = 1; shift < 26; shift++) {
      let result = '';
      for (const c of text) {
        if (c >= 'A' && c <= 'Z') {
          result += String.fromCharCode(((c.charCodeAt(0) - 65 - shift + 26) % 26) + 65);
        } else {
          result += c;
        }
      }
      if (looksLikeEnglish(result)) return result;
    }
    
    return text;
  }
  
  const englishFreq = [8.5, 1.5, 2.8, 4.3, 12.7, 2.2, 2.0, 6.1, 7.0, 0.2, 0.8, 4.0, 2.4, 6.7, 7.5, 1.9, 0.1, 6.0, 6.3, 9.1, 2.8, 1.0, 2.4, 0.2, 2.0, 0.1];

  // ============ DIALS ============
  // Lights Out style puzzle
  function solveDials(lock) {
    const n = lock.n;
    const grid = lock.grid;
    
    // Each cell can be pressed 0-4 times
    // Pressing adds 1 to self and neighbors (mod 5)
    // We need to find presses that make all cells 0
    
    // Use Gaussian elimination over GF(5)
    const size = n * n;
    const matrix = [];
    const target = [];
    
    // Build the system: for each cell, sum of presses affecting it = initial value
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const row = [];
        for (let pr = 0; pr < n; pr++) {
          for (let pc = 0; pc < n; pc++) {
            // Does pressing (pr, pc) affect (r, c)?
            const dist = Math.abs(pr - r) + Math.abs(pc - c);
            row.push(dist <= 1 ? 1 : 0);
          }
        }
        matrix.push(row);
        target.push(grid[r][c]);
      }
    }
    
    // Gaussian elimination
    const result = gaussianEliminationGF5(matrix, target, size);
    
    if (result === null) {
      // Try brute force for small n
      if (n <= 3) {
        return bruteForceDials(n, grid);
      }
      return [];
    }
    
    // Reshape to n x n
    const presses = [];
    for (let r = 0; r < n; r++) {
      presses.push([]);
      for (let c = 0; c < n; c++) {
        presses[r].push(result[r * n + c]);
      }
    }
    
    return presses;
  }
  
  function gaussianEliminationGF5(matrix, target, n) {
    const aug = matrix.map((row, i) => [...row, target[i]]);
    
    for (let col = 0; col < n; col++) {
      // Find pivot
      let pivot = -1;
      for (let row = col; row < n; row++) {
        if (aug[row][col] !== 0) {
          pivot = row;
          break;
        }
      }
      
      if (pivot === -1) continue;
      
      // Swap rows
      [aug[col], aug[pivot]] = [aug[pivot], aug[col]];
      
      // Scale pivot row
      const inv = modInverseGF5(aug[col][col]);
      for (let j = col; j <= n; j++) {
        aug[col][j] = (aug[col][j] * inv) % 5;
      }
      
      // Eliminate column
      for (let row = 0; row < n; row++) {
        if (row !== col && aug[row][col] !== 0) {
          const factor = aug[row][col];
          for (let j = col; j <= n; j++) {
            aug[row][j] = (aug[row][j] - factor * aug[col][j]) % 5;
            if (aug[row][j] < 0) aug[row][j] += 5;
          }
        }
      }
    }
    
    // Back substitution
    const result = new Array(n).fill(0);
    for (let row = n - 1; row >= 0; row--) {
      // Find first non-zero column
      let firstCol = -1;
      for (let col = 0; col < n; col++) {
        if (aug[row][col] !== 0) {
          firstCol = col;
          break;
        }
      }
      
      if (firstCol === -1) {
        if (aug[row][n] !== 0) return null; // No solution
        continue;
      }
      
      let sum = aug[row][n];
      for (let col = firstCol + 1; col < n; col++) {
        sum = (sum - aug[row][col] * result[col]) % 5;
      }
      result[firstCol] = ((sum % 5) + 5) % 5;
    }
    
    return result;
  }
  
  function modInverseGF5(a) {
    a = ((a % 5) + 5) % 5;
    if (a === 0) return null;
    for (let i = 1; i < 5; i++) {
      if ((a * i) % 5 === 1) return i;
    }
    return null;
  }
  
  function bruteForceDials(n, grid) {
    // For very small boards, try all combinations
    const total = Math.pow(5, n * n);
    if (total > 1000000) return null;
    
    for (let mask = 0; mask < total; mask++) {
      let temp = mask;
      const presses = [];
      for (let i = 0; i < n * n; i++) {
        presses.push(temp % 5);
        temp = Math.floor(temp / 5);
      }
      
      if (verifyDials(n, grid, presses)) {
        const result = [];
        for (let r = 0; r < n; r++) {
          result.push([]);
          for (let c = 0; c < n; c++) {
            result[r].push(presses[r * n + c]);
          }
        }
        return result;
      }
    }
    return null;
  }
  
  function verifyDials(n, grid, presses) {
    const result = grid.map(row => [...row]);
    
    for (let pr = 0; pr < n; pr++) {
      for (let pc = 0; pc < n; pc++) {
        const p = presses[pr * n + pc];
        if (p === 0) continue;
        
        // Apply p presses
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (Math.abs(dr) + Math.abs(dc) <= 1) {
              const nr = pr + dr, nc = pc + dc;
              if (nr >= 0 && nr < n && nc >= 0 && nc < n) {
                result[nr][nc] = (result[nr][nc] + p) % 5;
              }
            }
          }
        }
      }
    }
    
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (result[r][c] !== 0) return false;
      }
    }
    return true;
  }

  // ============ PICTURE (Nonogram) ============
  function solvePicture(lock) {
    const rows = lock.rows;
    const cols = lock.cols;
    const h = rows.length;
    const w = cols.length;
    
    // Simple brute force with backtracking
    const grid = Array(h).fill(null).map(() => Array(w).fill(false));
    
    if (!solveNonogramSimple(grid, rows, cols, 0)) {
      return [];
    }
    
    const result = [];
    for (let r = 0; r < h; r++) {
      let line = '';
      for (let c = 0; c < w; c++) {
        line += grid[r][c] ? '#' : '.';
      }
      result.push(line);
    }
    return result;
  }
  
  function solveNonogramSimple(grid, rows, cols, cellIdx) {
    const h = grid.length;
    const w = grid[0].length;
    
    if (cellIdx >= h * w) {
      // All cells filled, verify
      return verifyNonogram(grid, rows, cols);
    }
    
    const r = Math.floor(cellIdx / w);
    const c = cellIdx % w;
    
    // Try false first (empty)
    grid[r][c] = false;
    if (solveNonogramSimple(grid, rows, cols, cellIdx + 1)) {
      return true;
    }
    
    // Try true (filled)
    grid[r][c] = true;
    if (solveNonogramSimple(grid, rows, cols, cellIdx + 1)) {
      return true;
    }
    
    return false;
  }
  
  function verifyNonogram(grid, rows, cols) {
    const h = grid.length;
    const w = grid[0].length;
    
    for (let r = 0; r < h; r++) {
      if (!matchesClue(grid[r], rows[r])) return false;
    }
    
    for (let c = 0; c < w; c++) {
      const col = grid.map(row => row[c]);
      if (!matchesClue(col, cols[c])) return false;
    }
    
    return true;
  }
  
  function checkNonogram(grid, rows, cols) {
    const h = grid.length, w = grid[0].length;
    
    // Check rows
    for (let r = 0; r < h; r++) {
      if (!matchesClue(grid[r], rows[r])) return false;
    }
    
    // Check cols
    for (let c = 0; c < w; c++) {
      const col = grid.map(row => row[c]);
      if (!matchesClue(col, cols[c])) return false;
    }
    
    return true;
  }
  
  function matchesClue(line, clue) {
    const runs = [];
    let run = 0;
    for (const cell of line) {
      if (cell === true) {
        run++;
      } else if (run > 0) {
        runs.push(run);
        run = 0;
      }
    }
    if (run > 0) runs.push(run);
    
    if (clue.length === 0) return runs.length === 0;
    if (runs.length !== clue.length) return false;
    for (let i = 0; i < clue.length; i++) {
      if (runs[i] !== clue[i]) return false;
    }
    return true;
  }

  // ============ LASERS ============
  function solveLasers(lock) {
    const grid = lock.grid;
    const k = lock.mirrors;
    const h = grid.length;
    const w = grid[0].length;
    
    // Find all crystal positions
    const crystals = [];
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c++) {
        if (grid[r][c] === '*') crystals.push([r, c]);
      }
    }
    
    if (crystals.length === 0) return [];
    
    // Try to place mirrors to hit all crystals
    const bestSolution = findMirrorSolution(grid, crystals, k);
    return bestSolution || [];
  }
  
  function findMirrorSolution(grid, crystals, k) {
    const h = grid.length;
    const w = grid[0].length;
    
    // Get all empty cells where we can place mirrors
    const emptyCells = [];
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c++) {
        if (grid[r][c] === '.') emptyCells.push([r, c]);
      }
    }
    
    // Try all combinations of up to k mirrors
    for (let numMirrors = 0; numMirrors <= Math.min(k, emptyCells.length); numMirrors++) {
      const combinations = getCombinations(emptyCells, numMirrors);
      for (const combo of combinations) {
        // Try all orientations
        const orientations = getOrientations(numMirrors);
        for (const orient of orientations) {
          const mirrors = combo.map((cell, i) => [...cell, orient[i]]);
          if (hitsAllCrystals(grid, crystals, mirrors)) {
            return mirrors.map(m => [m[0], m[1], m[2]]);
          }
        }
      }
    }
    
    return null;
  }
  
  function getCombinations(arr, k) {
    if (k === 0) return [[]];
    if (k > arr.length) return [];
    if (k === arr.length) return [arr.map(x => [...x])];
    
    const result = [];
    const first = arr[0];
    const rest = arr.slice(1);
    
    for (const combo of getCombinations(rest, k - 1)) {
      result.push([first, ...combo]);
    }
    for (const combo of getCombinations(rest, k)) {
      result.push(combo);
    }
    
    return result;
  }
  
  function getOrientations(n) {
    if (n === 0) return [[]];
    const result = [];
    for (const rest of getOrientations(n - 1)) {
      result.push(['/', ...rest]);
      result.push(['\\', ...rest]);
    }
    return result;
  }
  
  function hitsAllCrystals(grid, crystals, mirrors) {
    const h = grid.length;
    const w = grid[0].length;
    
    const mirrorMap = new Map();
    for (const m of mirrors) {
      mirrorMap.set(`${m[0]},${m[1]}`, m[2]);
    }
    
    // Simulate beam starting at row 0, column 0, heading right
    let r = 0, c = 0, dr = 0, dc = 1;
    
    const visitedCrystals = new Set();
    
    while (r >= 0 && r < h && c >= 0 && c < w) {
      const cell = grid[r][c];
      
      if (cell === '*') {
        visitedCrystals.add(`${r},${c}`);
      }
      
      if (cell === '#') break;
      
      const mirror = mirrorMap.get(`${r},${c}`);
      if (mirror) {
        if (mirror === '/') {
          const newDr = -dc;
          const newDc = -dr;
          dr = newDr;
          dc = newDc;
        } else { // '\\'
          const newDr = dc;
          const newDc = dr;
          dr = newDr;
          dc = newDc;
        }
      }
      
      r += dr;
      c += dc;
    }
    
    for (const cr of crystals) {
      if (!visitedCrystals.has(`${cr[0]},${cr[1]}`)) return false;
    }
    return true;
  }

  // ============ GUARDS ============
  function solveGuards(lock) {
    const grid = lock.grid;
    const guards = lock.guards;
    const h = grid.length;
    const w = grid[0].length;
    
    // Find start and end
    let start = null, end = null;
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c++) {
        if (grid[r][c] === 'S') start = [r, c];
        if (grid[r][c] === 'E') end = [r, c];
      }
    }
    
    // BFS with state = (row, col, tick)
    const queue = [[start[0], start[1], 0, '']];
    const visited = new Set([`${start[0]},${start[1]},0`]);
    
    while (queue.length > 0) {
      const [r, c, tick, path] = queue.shift();
      
      if (r === end[0] && c === end[1]) {
        return path;
      }
      
      if (tick > 1000) continue; // Safety limit
      
      // Try all moves
      const moves = ['U', 'D', 'L', 'R', 'W'];
      const deltas = { U: [-1, 0], D: [1, 0], L: [0, -1], R: [0, 1], W: [0, 0] };
      
      for (const move of moves) {
        const [dr, dc] = deltas[move];
        const nr = r + dr, nc = c + dc;
        const ntick = tick + 1;
        
        // Check bounds and walls
        if (nr < 0 || nr >= h || nc < 0 || nc >= w) continue;
        if (grid[nr][nc] === '#') continue;
        
        // Check guard collision
        let guardOnSquare = false;
        for (const g of guards) {
          const pos = g.path[ntick % g.path.length];
          if (pos[0] === nr && pos[1] === nc) {
            guardOnSquare = true;
            break;
          }
        }
        if (guardOnSquare) continue;
        
        // Check if square is seen at ntick
        if (isSquareSeen(nr, nc, ntick, guards, grid)) continue;
        
        const key = `${nr},${nc},${ntick}`;
        if (!visited.has(key)) {
          visited.add(key);
          queue.push([nr, nc, ntick, path + move]);
        }
      }
    }
    
    return '';
  }
  
  function isSquareSeen(r, c, tick, guards, grid) {
    const h = grid.length;
    const w = grid[0].length;
    
    for (const g of guards) {
      const idx = tick % g.path.length;
      const pos = g.path[idx];
      
      // Guard sees its own square
      if (pos[0] === r && pos[1] === c) return true;
      
      // If guard is moving, it sees up to 4 squares ahead
      if (idx + 1 < g.path.length) {
        const nextPos = g.path[idx + 1];
        const dr = nextPos[0] - pos[0];
        const dc = nextPos[1] - pos[1];
        
        // Normalize direction
        let dirR = 0, dirC = 0;
        if (dr !== 0) dirR = dr > 0 ? 1 : -1;
        if (dc !== 0) dirC = dc > 0 ? 1 : -1;
        
        // Check up to 4 squares in that direction
        for (let i = 1; i <= 4; i++) {
          const sr = pos[0] + dirR * i;
          const sc = pos[1] + dirC * i;
          if (sr === r && sc === c) return true;
          if (sr < 0 || sr >= h || sc < 0 || sc >= w) break;
          if (grid[sr][sc] === '#') break;
        }
      }
    }
    
    return false;
  }

  // ============ CRATES (Sokoban) ============
  function solveCrates(lock) {
    const grid = lock.grid;
    const h = grid.length;
    const w = grid[0].length;
    
    // Parse grid
    let player = null;
    const crates = [];
    const targets = [];
    const walls = new Set();
    
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c++) {
        const cell = grid[r][c];
        if (cell === '@' || cell === '+') player = [r, c];
        if (cell === '$' || cell === '*') crates.push([r, c]);
        if (cell === '.' || cell === '*' || cell === '+') targets.push([r, c]);
        if (cell === '#') walls.add(`${r},${c}`);
      }
    }
    
    // BFS with state = (playerPos, sorted crate positions)
    const initialState = {
      player: player,
      crates: crates.map(p => p.join(','))
    };
    
    const queue = [[initialState, '']];
    const visited = new Set();
    visited.add(`${player[0]},${player[1]}|${initialState.crates.sort().join(',')}`);
    
    const moves = ['U', 'D', 'L', 'R'];
    const deltas = { U: [-1, 0], D: [1, 0], L: [0, -1], R: [0, 1] };
    
    while (queue.length > 0) {
      const [state, path] = queue.shift();
      
      // Check if solved
      const crateSet = new Set(state.crates);
      let solved = true;
      for (const t of targets) {
        if (!crateSet.has(t.join(','))) {
          solved = false;
          break;
        }
      }
      if (solved) return path;
      
      if (path.length > 300) continue;
      
      for (const move of moves) {
        const [dr, dc] = deltas[move];
        const nr = state.player[0] + dr;
        const nc = state.player[1] + dc;
        
        // Check wall
        if (walls.has(`${nr},${nc}`)) continue;
        
        // Check crate
        const crateIdx = state.crates.indexOf(`${nr},${nc}`);
        if (crateIdx !== -1) {
          // Push crate
          const nnr = nr + dr, nnc = nc + dc;
          if (walls.has(`${nnr},${nnc}`)) continue;
          if (state.crates.indexOf(`${nnr},${nnc}`) !== -1) continue;
          
          const newCrates = [...state.crates];
          newCrates[crateIdx] = `${nnr},${nnc}`;
          const newState = {
            player: [nr, nc],
            crates: newCrates
          };
          
          const key = `${nr},${nc}|${newState.crates.sort().join(',')}`;
          if (!visited.has(key)) {
            visited.add(key);
            queue.push([newState, path + move]);
          }
        } else {
          // Just move
          const newState = {
            player: [nr, nc],
            crates: state.crates
          };
          
          const key = `${nr},${nc}|${state.crates.sort().join(',')}`;
          if (!visited.has(key)) {
            visited.add(key);
            queue.push([newState, path + move]);
          }
        }
      }
    }
    
    return '';
  }

  // ============ LOOT (Knapsack) ============
  function solveLoot(lock) {
    const W = lock.weight;
    const V = lock.volume;
    const items = lock.items;
    const n = items.length;
    
    // 2D knapsack: maximize gold with weight <= W and volume <= V
    // dp[w][v] = max gold with weight w and volume v
    
    const dp = Array(W + 1).fill(null).map(() => Array(V + 1).fill(0));
    const choice = Array(W + 1).fill(null).map(() => Array(V + 1).fill(null));
    
    for (let i = 0; i < n; i++) {
      const item = items[i];
      const iw = item.w, iv = item.v, ig = item.gold;
      
      for (let w = W; w >= iw; w--) {
        for (let v = V; v >= iv; v--) {
          const newGold = dp[w - iw][v - iv] + ig;
          if (newGold > dp[w][v]) {
            dp[w][v] = newGold;
            choice[w][v] = i;
          }
        }
      }
    }
    
    // Backtrack to find items
    const result = [];
    let w = W, v = V;
    const used = new Set();
    
    // Find the best (w, v) combination
    let bestGold = 0, bestW = 0, bestV = 0;
    for (let wi = 0; wi <= W; wi++) {
      for (let vi = 0; vi <= V; vi++) {
        if (dp[wi][vi] > bestGold) {
          bestGold = dp[wi][vi];
          bestW = wi;
          bestV = vi;
        }
      }
    }
    
    w = bestW;
    v = bestV;
    
    while (w > 0 && v > 0) {
      const itemIdx = choice[w][v];
      if (itemIdx === null || used.has(itemIdx)) break;
      
      result.push(itemIdx);
      used.add(itemIdx);
      
      const item = items[itemIdx];
      w -= item.w;
      v -= item.v;
    }
    
    return result.sort((a, b) => a - b);
  }

})();
