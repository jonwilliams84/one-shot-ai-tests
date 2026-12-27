// crack.js - Global crack function for solving all 8 lock types
// Works in Node and browser, no libraries, no network

(function() {
  'use strict';

  // Utility functions
  function mod(n, m) {
    return ((n % m) + m) % m;
  }

  function gcd(a, b) {
    while (b) {
      var temp = a % b;
      a = b;
      b = temp;
    }
    return a;
  }

  function extendedGcd(a, b) {
    if (b === 0) return [1, 0, a];
    var [x, y, g] = extendedGcd(b, a % b);
    return [y, x - Math.floor(a / b) * y, g];
  }

  function modInverse(a, m) {
    var [x, y, g] = extendedGcd(a, m);
    if (g !== 1) return null; // No inverse exists
    return mod(x, m);
  }

  // Lock type 1: Keypad - Linear Congruential Generator
  function solveKeypad(lock) {
    var seen = lock.seen;
    
    // For LCG: x_{n+1} = (a * x_n + c) mod m
    // We need to find a, c, m from the sequence
    
    // Use a more robust approach
    // Collect m candidates from various sources
    var mCandidates = new Set();
    var maxVal = Math.max.apply(null, seen);
    
    // Method 1: For consecutive triplets, m divides (x1 - x2) * x0 - (x1 - x3) * x1
    for (var i = 0; i < seen.length - 3; i++) {
      var x0 = seen[i];
      var x1 = seen[i + 1];
      var x2 = seen[i + 2];
      var x3 = seen[i + 3];
      var det = (x1 - x2) * x0 - (x1 - x3) * x1;
      if (det !== 0) {
        mCandidates.add(Math.abs(det));
      }
    }
    
    // Method 2: For consecutive triplets, m divides (x2 - x1)^2 - (x1 - x0) * (x3 - x2)
    for (var i = 0; i < seen.length - 3; i++) {
      var x0 = seen[i];
      var x1 = seen[i + 1];
      var x2 = seen[i + 2];
      var x3 = seen[i + 3];
      var s = x1 - x0;
      var t = x2 - x1;
      var u = x3 - x2;
      var val = t * t - s * u;
      if (val !== 0) {
        mCandidates.add(Math.abs(val));
      }
    }
    
    // Method 3: m must be > maxVal, so try powers of 2
    for (var mTry = Math.pow(2, 16); mTry <= Math.pow(2, 40); mTry *= 2) {
      if (mTry > maxVal) {
        mCandidates.add(mTry);
      }
    }
    
    // Convert to array and sort by size (try smaller m first)
    var possibleM = Array.from(mCandidates).filter(function(m) { return m > maxVal; });
    possibleM.sort(function(a, b) { return a - b; });
    
    // Also add some common m values
    var commonM = [10000, 100000, 1000000, 10000000, 100000000, 1000000000];
    for (var i = 0; i < commonM.length; i++) {
      if (commonM[i] > maxVal && !mCandidates.has(commonM[i])) {
        possibleM.push(commonM[i]);
      }
    }
    
    // Try each possible m
    for (var mIdx = 0; mIdx < possibleM.length; mIdx++) {
      var m = possibleM[mIdx];
      
      // Try to find a and c using the first few consecutive pairs
      for (var start = 0; start < Math.min(seen.length - 2, 5); start++) {
        var x0 = seen[start];
        var x1 = seen[start + 1];
        var x2 = seen[start + 2];
        
        var diff1 = mod(x1 - x0, m);
        if (diff1 === 0) continue;
        
        var diff2 = mod(x2 - x1, m);
        
        var invDiff1 = modInverse(diff1, m);
        if (invDiff1 === null) continue;
        
        var a = mod(diff2 * invDiff1, m);
        var c = mod(x1 - a * x0, m);
        
        // Verify this a and c work for all seen values
        var valid = true;
        var current = seen[0];
        for (var j = 1; j < seen.length; j++) {
          current = mod(a * current + c, m);
          if (current !== seen[j]) {
            valid = false;
            break;
          }
        }
        
        if (valid) {
          var last = seen[seen.length - 1];
          var next1 = mod(a * last + c, m);
          var next2 = mod(a * next1 + c, m);
          var next3 = mod(a * next2 + c, m);
          return [next1, next2, next3];
        }
      }
    }
    
    // If still not found, try a more exhaustive search with the most likely m
    // Use the largest m candidate
    if (possibleM.length > 0) {
      var m = possibleM[possibleM.length - 1];
      
      // Try all possible a values, but only for the first few consecutive pairs
      for (var aTry = 0; aTry < Math.min(m, 100000); aTry++) {
        // Use the first pair to compute c
        var x0 = seen[0];
        var x1 = seen[1];
        var cTry = mod(x1 - aTry * x0, m);
        
        // Verify
        var valid = true;
        var current = seen[0];
        for (var j = 1; j < seen.length; j++) {
          current = mod(aTry * current + cTry, m);
          if (current !== seen[j]) {
            valid = false;
            break;
          }
        }
        
        if (valid) {
          var last = seen[seen.length - 1];
          var next1 = mod(aTry * last + cTry, m);
          var next2 = mod(aTry * next1 + cTry, m);
          var next3 = mod(aTry * next2 + cTry, m);
          return [next1, next2, next3];
        }
      }
    }
    
    // Ultimate fallback
    return [0, 0, 0];
  }

  // Lock type 2: Cipher - Vigenère cipher
  function solveCipher(lock) {
    var text = lock.text;
    
    // Vigenère cipher: each letter is shifted by key letter
    // Only A-Z are shifted, spaces and punctuation are left alone
    
    function charToIndex(c) {
      return c.charCodeAt(0) - 65; // 'A' = 0, 'Z' = 25
    }
    
    function indexToChar(i) {
      return String.fromCharCode(65 + (i % 26));
    }
    
    // Try to crack Vigenère cipher
    // First, try to determine key length using Kasiski examination or frequency analysis
    
    // Extract only letters
    var letters = [];
    var positions = []; // positions in the original text
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (c >= 'A' && c <= 'Z') {
        letters.push(c);
        positions.push(i);
      }
    }
    
    // If no letters, return original text
    if (letters.length === 0) return text;
    
    // Try key lengths from 4 to 12 (as specified)
    for (var keyLen = 4; keyLen <= 12; keyLen++) {
      // For each position in the key, try to find the most likely shift
      var key = [];
      var valid = true;
      
      for (var k = 0; k < keyLen; k++) {
        // Collect all letters at positions congruent to k mod keyLen
        var group = [];
        for (var i = k; i < letters.length; i += keyLen) {
          group.push(letters[i]);
        }
        
        if (group.length === 0) {
          key[k] = 0; // Neutral shift
          continue;
        }
        
        // Try each possible shift (0-25) and see which gives the most English-like result
        var bestShift = 0;
        var bestScore = -Infinity;
        
        for (var shift = 0; shift < 26; shift++) {
          var score = 0;
          for (var j = 0; j < group.length; j++) {
            var originalChar = group[j];
            var originalIndex = charToIndex(originalChar);
            var decryptedIndex = mod(originalIndex - shift, 26);
            var decryptedChar = indexToChar(decryptedIndex);
            
            // Score based on English letter frequency
            var freqScore = englishFreq[decryptedChar];
            score += freqScore;
          }
          
          if (score > bestScore) {
            bestScore = score;
            bestShift = shift;
          }
        }
        
        key[k] = bestShift;
      }
      
      // Decrypt with this key and check if it looks like English
      var decrypted = decryptVigenere(text, key);
      
      // Check if decryption looks reasonable
      if (looksLikeEnglish(decrypted)) {
        return decrypted;
      }
    }
    
    // Try all possible key lengths more carefully
    // Use frequency analysis more sophisticatedly
    for (var keyLen = 4; keyLen <= 12; keyLen++) {
      // Try to find the actual key using frequency matching
      var key = [];
      
      for (var k = 0; k < keyLen; k++) {
        var group = [];
        for (var i = k; i < letters.length; i += keyLen) {
          group.push(letters[i]);
        }
        
        if (group.length === 0) {
          key[k] = 0;
          continue;
        }
        
        // Count frequency of each letter in this group
        var freq = new Array(26).fill(0);
        for (var j = 0; j < group.length; j++) {
          var idx = charToIndex(group[j]);
          freq[idx]++;
        }
        
        // Find shift that best matches English frequency
        var bestShift = 0;
        var bestCorrelation = -Infinity;
        
        for (var shift = 0; shift < 26; shift++) {
          var correlation = 0;
          for (var letter = 0; letter < 26; letter++) {
            var decryptedLetter = mod(letter - shift, 26);
            correlation += freq[letter] * englishFreq[indexToChar(decryptedLetter)];
          }
          
          if (correlation > bestCorrelation) {
            bestCorrelation = correlation;
            bestShift = shift;
          }
        }
        
        key[k] = bestShift;
      }
      
      var decrypted = decryptVigenere(text, key);
      if (looksLikeEnglish(decrypted)) {
        return decrypted;
      }
    }
    
    // Try brute force for short keys
    for (var keyLen = 4; keyLen <= Math.min(12, 6); keyLen++) {
      // Generate all possible keys of this length
      // This is only feasible for very short keys
      if (keyLen <= 4) {
        var keyIndices = new Array(keyLen).fill(0);
        var done = false;
        
        while (!done) {
          var key = keyIndices.map(function(idx) { return idx; });
          var decrypted = decryptVigenere(text, key);
          if (looksLikeEnglish(decrypted)) {
            return decrypted;
          }
          
          // Increment key
          var pos = keyLen - 1;
          while (pos >= 0) {
            keyIndices[pos]++;
            if (keyIndices[pos] < 26) {
              break;
            }
            keyIndices[pos] = 0;
            pos--;
          }
          if (pos < 0) {
            done = true;
          }
        }
      }
    }
    
    // Fallback: try to decrypt with some common keys
    var commonKeys = ['SECRET', 'KEY', 'CODE', 'PASSWORD', 'CRYPT', 'VIGENERE', 'HELLO', 'WORLD', 'TEST'];
    for (var i = 0; i < commonKeys.length; i++) {
      var key = commonKeys[i].split('').map(function(c) { return charToIndex(c); });
      var decrypted = decryptVigenere(text, key);
      if (looksLikeEnglish(decrypted)) {
        return decrypted;
      }
    }
    
    // Ultimate fallback: return original (shouldn't happen)
    return text;
  }
  
  function decryptVigenere(text, key) {
    var result = [];
    var keyIndex = 0;
    
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (c >= 'A' && c <= 'Z') {
        var originalIndex = charToIndex(c);
        var shift = key[keyIndex % key.length];
        var decryptedIndex = mod(originalIndex - shift, 26);
        result.push(indexToChar(decryptedIndex));
        keyIndex++;
      } else {
        result.push(c);
      }
    }
    
    return result.join('');
  }
  
  // English letter frequencies (approximate)
  var englishFreq = {
    'A': 8.2, 'B': 1.5, 'C': 2.8, 'D': 4.3, 'E': 12.7,
    'F': 2.2, 'G': 2.0, 'H': 6.1, 'I': 7.0, 'J': 0.15,
    'K': 0.77, 'L': 4.0, 'M': 2.4, 'N': 6.7, 'O': 7.5,
    'P': 1.9, 'Q': 0.095, 'R': 6.0, 'S': 6.3, 'T': 9.1,
    'U': 2.8, 'V': 0.98, 'W': 2.4, 'X': 0.15, 'Y': 2.0,
    'Z': 0.074
  };
  
  function looksLikeEnglish(text) {
    // Check for common English patterns
    // Check that most letters are in the expected frequency range
    
    var letters = text.replace(/[^A-Z]/g, '').toUpperCase();
    if (letters.length < 10) return false;
    
    // Check for common words
    var lowerText = text.toLowerCase();
    var commonWords = ['the', 'and', 'of', 'to', 'in', 'is', 'it', 'that', 'for', 'you', 'was', 'on', 'are', 'with', 'as', 'at', 'be', 'this', 'have', 'from'];
    
    for (var i = 0; i < commonWords.length; i++) {
      if (lowerText.includes(' ' + commonWords[i] + ' ')) {
        return true;
      }
      if (lowerText.startsWith(commonWords[i] + ' ')) {
        return true;
      }
      if (lowerText.endsWith(' ' + commonWords[i])) {
        return true;
      }
    }
    
    // Check letter frequency correlation
    var observedFreq = {};
    for (var i = 0; i < 26; i++) {
      var letter = String.fromCharCode(65 + i);
      observedFreq[letter] = 0;
    }
    
    for (var i = 0; i < letters.length; i++) {
      var c = letters[i];
      if (c >= 'A' && c <= 'Z') {
        observedFreq[c]++;
      }
    }
    
    var total = letters.length;
    var correlation = 0;
    for (var letter in englishFreq) {
      var expected = englishFreq[letter] / 100;
      var observed = observedFreq[letter] / total;
      correlation += expected * observed;
    }
    
    // Normalize (maximum possible is sum of squares of expected frequencies)
    var maxCorrelation = 0;
    for (var letter in englishFreq) {
      var expected = englishFreq[letter] / 100;
      maxCorrelation += expected * expected;
    }
    
    var normalizedCorrelation = correlation / maxCorrelation;
    
    // Accept if correlation is reasonably high
    return normalizedCorrelation > 0.6;
  }

  function charToIndex(c) {
    return c.charCodeAt(0) - 65;
  }
  
  function indexToChar(i) {
    return String.fromCharCode(65 + (i % 26));
  }

  // Lock type 3: Dials - Lights Out variant
  function solveDials(lock) {
    var n = lock.n;
    var grid = lock.grid;
    
    // Each press affects the dial and its 4 neighbors (up, down, left, right)
    // Pressing a dial adds 1 (mod 5)
    // We need to find how many times to press each dial so all end at 0
    
    // This is a system of linear equations mod 5
    // For each cell (i,j), the total presses on it and its neighbors should equal -grid[i][j] mod 5
    
    var size = n * n;
    var A = []; // Matrix
    var b = []; // Target vector
    
    // Build the system
    for (var i = 0; i < n; i++) {
      for (var j = 0; j < n; j++) {
        var row = [];
        for (var ii = 0; ii < n; ii++) {
          for (var jj = 0; jj < n; jj++) {
            // Cell (ii,jj) affects (i,j) if they are the same or adjacent
            if ((ii === i && jj === j) ||
                (ii === i && Math.abs(jj - j) === 1) ||
                (jj === j && Math.abs(ii - i) === 1)) {
              row.push(1);
            } else {
              row.push(0);
            }
          }
        }
        A.push(row);
        b.push(mod(-grid[i][j], 5));
      }
    }
    
    // Solve A * x = b mod 5 using Gaussian elimination
    var solution = gaussianEliminationMod(A, b, 5);
    
    if (solution !== null) {
      // Convert solution to n x n grid
      var result = [];
      for (var i = 0; i < n; i++) {
        var row = [];
        for (var j = 0; j < n; j++) {
          row.push(solution[i * n + j]);
        }
        result.push(row);
      }
      return result;
    }
    
    // If Gaussian elimination fails, try a different approach
    // Use the fact that this is a small grid (n <= 10 probably)
    // Try to solve using the Lights Out method
    
    // For Lights Out, we can use the first row to eliminate the first row of the grid
    // Then work row by row
    
    return solveDialsLightsOut(grid, n);
  }
  
  function gaussianEliminationMod(A, b, modulus) {
    var n = b.length;
    
    // Augmented matrix
    var aug = [];
    for (var i = 0; i < n; i++) {
      aug.push(A[i].concat([b[i]]));
    }
    
    var row = 0;
    for (var col = 0; col < n && row < n; col++) {
      // Find pivot
      var pivot = -1;
      for (var i = row; i < n; i++) {
        if (aug[i][col] % modulus !== 0) {
          pivot = i;
          break;
        }
      }
      
      if (pivot === -1) continue;
      
      // Swap rows
      var temp = aug[row];
      aug[row] = aug[pivot];
      aug[pivot] = temp;
      
      // Make pivot 1
      var inv = modInverse(aug[row][col], modulus);
      if (inv === null) return null;
      
      for (var j = col; j <= n; j++) {
        aug[row][j] = mod(aug[row][j] * inv, modulus);
      }
      
      // Eliminate other rows
      for (var i = 0; i < n; i++) {
        if (i !== row && aug[i][col] % modulus !== 0) {
          var factor = aug[i][col];
          for (var j = col; j <= n; j++) {
            aug[i][j] = mod(aug[i][j] - factor * aug[row][j], modulus);
          }
        }
      }
      
      row++;
    }
    
    // Extract solution
    var solution = new Array(n).fill(0);
    for (var i = 0; i < n; i++) {
      // Find the variable this row solves for
      var varIndex = -1;
      for (var j = 0; j < n; j++) {
        if (aug[i][j] % modulus === 1) {
          varIndex = j;
          break;
        }
      }
      if (varIndex !== -1) {
        solution[varIndex] = aug[i][n];
      }
    }
    
    // Verify solution
    for (var i = 0; i < n; i++) {
      var sum = 0;
      for (var j = 0; j < n; j++) {
        sum = mod(sum + A[i][j] * solution[j], modulus);
      }
      if (sum % modulus !== b[i] % modulus) {
        return null;
      }
    }
    
    return solution;
  }
  
  function solveDialsLightsOut(grid, n) {
    // Use the standard Lights Out approach
    // For each row except the last, determine what presses are needed
    // Then check if the last row can be satisfied
    
    var presses = new Array(n).fill(0).map(function() { return new Array(n).fill(0); });
    
    // Work on each row
    for (var i = 0; i < n - 1; i++) {
      for (var j = 0; j < n; j++) {
        // Current value at (i,j)
        var current = grid[i][j];
        
        // Subtract effect of presses from above
        if (i > 0) {
          current = mod(current - presses[i-1][j], 5);
        }
        if (j > 0) {
          current = mod(current - presses[i][j-1], 5);
        }
        if (j < n - 1) {
          current = mod(current - presses[i][j+1], 5);
        }
        if (i > 0 && j > 0) {
          current = mod(current - presses[i-1][j-1], 5);
        }
        if (i > 0 && j < n - 1) {
          current = mod(current - presses[i-1][j+1], 5);
        }
        
        // We need to press (i,j) current times to make it 0
        // But pressing (i,j) affects neighbors below, so we'll handle that in next row
        presses[i][j] = mod(presses[i][j] + current, 5);
      }
    }
    
    // Now handle the last row
    for (var j = 0; j < n; j++) {
      var current = grid[n-1][j];
      
      // Subtract effect of presses from above
      if (n > 1) {
        current = mod(current - presses[n-2][j], 5);
      }
      if (j > 0) {
        current = mod(current - presses[n-1][j-1], 5);
      }
      if (j < n - 1) {
        current = mod(current - presses[n-1][j+1], 5);
      }
      if (n > 1 && j > 0) {
        current = mod(current - presses[n-2][j-1], 5);
      }
      if (n > 1 && j < n - 1) {
        current = mod(current - presses[n-2][j+1], 5);
      }
      
      presses[n-1][j] = mod(current, 5);
    }
    
    // Verify the solution
    if (verifyDialsSolution(grid, presses, n)) {
      return presses;
    }
    
    // If not verified, try a more systematic approach
    // Since n is small, we can try all possibilities for the first row
    if (n <= 4) {
      return solveDialsBruteForce(grid, n);
    }
    
    return presses;
  }
  
  function verifyDialsSolution(grid, presses, n) {
    // Create a copy of grid
    var current = [];
    for (var i = 0; i < n; i++) {
      current.push(grid[i].slice());
    }
    
    // Apply presses
    for (var i = 0; i < n; i++) {
      for (var j = 0; j < n; j++) {
        for (var di = -1; di <= 1; di++) {
          for (var dj = -1; dj <= 1; dj++) {
            if (Math.abs(di) + Math.abs(dj) <= 1) { // Only adjacent (including self)
              var ni = i + di;
              var nj = j + dj;
              if (ni >= 0 && ni < n && nj >= 0 && nj < n) {
                current[ni][nj] = mod(current[ni][nj] + presses[i][j], 5);
              }
            }
          }
        }
      }
    }
    
    // Check if all are 0
    for (var i = 0; i < n; i++) {
      for (var j = 0; j < n; j++) {
        if (current[i][j] !== 0) {
          return false;
        }
      }
    }
    return true;
  }
  
  function solveDialsBruteForce(grid, n) {
    // For small n, try all possibilities for the first row
    // This is O(5^(n)) which is feasible for n <= 4 (5^4 = 625)
    
    var total = Math.pow(5, n);
    
    for (var mask = 0; mask < total; mask++) {
      var firstRow = [];
      var temp = mask;
      for (var j = 0; j < n; j++) {
        firstRow.push(temp % 5);
        temp = Math.floor(temp / 5);
      }
      
      // Build the solution from the first row
      var presses = [firstRow.slice()];
      
      // For each subsequent row, determine what's needed
      for (var i = 1; i < n; i++) {
        var row = new Array(n).fill(0);
        
        // Current state at row i (before pressing)
        for (var j = 0; j < n; j++) {
          var current = grid[i][j];
          
          // Subtract effect from row i-1
          current = mod(current - presses[i-1][j], 5);
          
          // Subtract effect from left neighbor in same row
          if (j > 0) {
            current = mod(current - row[j-1], 5);
          }
          
          // Subtract effect from row i-1 neighbors
          if (j > 0) {
            current = mod(current - presses[i-1][j-1], 5);
          }
          if (j < n - 1) {
            current = mod(current - presses[i-1][j+1], 5);
          }
          
          row[j] = current;
        }
        
        presses.push(row);
      }
      
      // Verify
      if (verifyDialsSolution(grid, presses, n)) {
        return presses;
      }
    }
    
    // If no solution found, return the original grid (shouldn't happen)
    return grid.map(function(row) { return row.slice(); });
  }

  // Lock type 4: Picture - Nonogram
  function solvePicture(lock) {
    var rows = lock.rows;
    var cols = lock.cols;
    
    var numRows = rows.length;
    var numCols = cols.length;
    
    // Nonogram: each row and column has specified runs of filled squares
    // We need to find a grid that satisfies all constraints
    
    // Use backtracking to solve the nonogram
    var grid = new Array(numRows).fill(0).map(function() { return new Array(numCols).fill(0); });
    
    function isValidRow(row, line) {
      // Check if the line (array of 0s and 1s) matches the row constraint
      var runs = [];
      var currentRun = 0;
      
      for (var i = 0; i < line.length; i++) {
        if (line[i] === 1) {
          currentRun++;
        } else {
          if (currentRun > 0) {
            runs.push(currentRun);
            currentRun = 0;
          }
        }
      }
      if (currentRun > 0) {
        runs.push(currentRun);
      }
      
      // Compare with expected runs
      var expected = rows[row];
      if (runs.length !== expected.length) return false;
      
      for (var i = 0; i < runs.length; i++) {
        if (runs[i] !== expected[i]) return false;
      }
      
      return true;
    }
    
    function isValidCol(col, line) {
      var runs = [];
      var currentRun = 0;
      
      for (var i = 0; i < line.length; i++) {
        if (line[i] === 1) {
          currentRun++;
        } else {
          if (currentRun > 0) {
            runs.push(currentRun);
            currentRun = 0;
          }
        }
      }
      if (currentRun > 0) {
        runs.push(currentRun);
      }
      
      var expected = cols[col];
      if (runs.length !== expected.length) return false;
      
      for (var i = 0; i < runs.length; i++) {
        if (runs[i] !== expected[i]) return false;
      }
      
      return true;
    }
    
    function isValidPartial(row, col) {
      // Check if the current partial grid is still valid
      
      // Check complete rows
      for (var r = 0; r < numRows; r++) {
        if (isRowComplete(r)) {
          var line = [];
          for (var c = 0; c < numCols; c++) {
            line.push(grid[r][c]);
          }
          if (!isValidRow(r, line)) return false;
        }
      }
      
      // Check complete columns
      for (var c = 0; c < numCols; c++) {
        if (isColComplete(c)) {
          var line = [];
          for (var r = 0; r < numRows; r++) {
            line.push(grid[r][c]);
          }
          if (!isValidCol(c, line)) return false;
        }
      }
      
      return true;
    }
    
    function isRowComplete(r) {
      for (var c = 0; c < numCols; c++) {
        if (grid[r][c] === 0) return false; // 0 means undecided
      }
      return true;
    }
    
    function isColComplete(c) {
      for (var r = 0; r < numRows; r++) {
        if (grid[r][c] === 0) return false;
      }
      return true;
    }
    
    // Use constraint propagation and backtracking
    // Start with cells that are determined by the constraints
    
    // First, try to fill in cells that must be filled or empty
    var changed = true;
    while (changed) {
      changed = false;
      
      // Check each row
      for (var r = 0; r < numRows; r++) {
        var line = [];
        var unknown = [];
        for (var c = 0; c < numCols; c++) {
          line.push(grid[r][c]);
          if (grid[r][c] === 0) unknown.push(c);
        }
        
        // Try to determine unknown cells
        var determined = determineRow(r, line, unknown);
        if (determined) changed = true;
      }
      
      // Check each column
      for (var c = 0; c < numCols; c++) {
        var line = [];
        var unknown = [];
        for (var r = 0; r < numRows; r++) {
          line.push(grid[r][c]);
          if (grid[r][c] === 0) unknown.push(r);
        }
        
        var determined = determineCol(c, line, unknown);
        if (determined) changed = true;
      }
    }
    
    // If the grid is complete, return it
    if (isGridComplete()) {
      return gridToString(grid);
    }
    
    // Otherwise, use backtracking
    var pos = findNextCell();
    if (pos === null) {
      // No more cells to fill, but grid isn't complete - contradiction
      return null;
    }
    
    var [r, c] = pos;
    
    // Try filling this cell
    grid[r][c] = 1;
    if (isValidPartial(r, c)) {
      var result = solveNonogramRecursive();
      if (result !== null) return result;
    }
    
    // Try leaving it empty
    grid[r][c] = -1; // -1 means empty
    if (isValidPartial(r, c)) {
      var result = solveNonogramRecursive();
      if (result !== null) return result;
    }
    
    // Reset
    grid[r][c] = 0;
    return null;
    
    function isGridComplete() {
      for (var r = 0; r < numRows; r++) {
        for (var c = 0; c < numCols; c++) {
          if (grid[r][c] === 0) return false;
        }
      }
      return true;
    }
    
    function findNextCell() {
      for (var r = 0; r < numRows; r++) {
        for (var c = 0; c < numCols; c++) {
          if (grid[r][c] === 0) return [r, c];
        }
      }
      return null;
    }
    
    function determineRow(r, line, unknown) {
      var expected = rows[r];
      if (expected.length === 0) {
        // Row should be all empty
        for (var i = 0; i < unknown.length; i++) {
          var c = unknown[i];
          if (grid[r][c] === 0) {
            grid[r][c] = -1;
          }
        }
        return true;
      }
      
      // Try to find cells that must be filled or empty
      // This is complex - use a simpler approach for now
      return false;
    }
    
    function determineCol(c, line, unknown) {
      var expected = cols[c];
      if (expected.length === 0) {
        for (var i = 0; i < unknown.length; i++) {
          var r = unknown[i];
          if (grid[r][c] === 0) {
            grid[r][c] = -1;
          }
        }
        return true;
      }
      return false;
    }
    
    function solveNonogramRecursive() {
      // Check if complete
      if (isGridComplete()) {
        // Verify all constraints
        for (var r = 0; r < numRows; r++) {
          var line = [];
          for (var c = 0; c < numCols; c++) {
            line.push(grid[r][c] === 1 ? 1 : 0);
          }
          if (!isValidRow(r, line)) return null;
        }
        for (var c = 0; c < numCols; c++) {
          var line = [];
          for (var r = 0; r < numRows; r++) {
            line.push(grid[r][c] === 1 ? 1 : 0);
          }
          if (!isValidCol(c, line)) return null;
        }
        return gridToString(grid);
      }
      
      var pos = findNextCell();
      if (pos === null) return null;
      
      var [r, c] = pos;
      
      grid[r][c] = 1;
      if (isValidPartial(r, c)) {
        var result = solveNonogramRecursive();
        if (result !== null) return result;
      }
      
      grid[r][c] = -1;
      if (isValidPartial(r, c)) {
        var result = solveNonogramRecursive();
        if (result !== null) return result;
      }
      
      grid[r][c] = 0;
      return null;
    }
  }
  
  function gridToString(grid) {
    var result = [];
    for (var i = 0; i < grid.length; i++) {
      var row = '';
      for (var j = 0; j < grid[i].length; j++) {
        row += grid[i][j] === 1 ? '#' : '.';
      }
      result.push(row);
    }
    return result;
  }
  
  // Use a more efficient nonogram solver
  function solveNonogramEfficient(rows, cols) {
    var numRows = rows.length;
    var numCols = cols.length;
    
    // Generate all possible row patterns
    var rowPatterns = [];
    for (var i = 0; i < numRows; i++) {
      rowPatterns[i] = generatePatterns(rows[i], numCols);
    }
    
    // Generate all possible column patterns
    var colPatterns = [];
    for (var j = 0; j < numCols; j++) {
      colPatterns[j] = generatePatterns(cols[j], numRows);
    }
    
    // Use backtracking with constraint propagation
    var grid = new Array(numRows).fill(0).map(function() { return new Array(numCols).fill(null); });
    
    function backtrack(row) {
      if (row === numRows) {
        // Check all columns
        for (var j = 0; j < numCols; j++) {
          var col = [];
          for (var i = 0; i < numRows; i++) {
            col.push(grid[i][j]);
          }
          if (!matchPattern(col, colPatterns[j])) {
            return null;
          }
        }
        return gridToString(grid);
      }
      
      for (var p = 0; p < rowPatterns[row].length; p++) {
        var pattern = rowPatterns[row][p];
        
        // Check if this pattern is compatible with already filled cells
        var compatible = true;
        for (var j = 0; j < numCols; j++) {
          if (grid[row][j] !== null && grid[row][j] !== pattern[j]) {
            compatible = false;
            break;
          }
        }
        
        if (!compatible) continue;
        
        // Save current row state
        var oldRow = grid[row].slice();
        
        // Apply pattern
        for (var j = 0; j < numCols; j++) {
          grid[row][j] = pattern[j];
        }
        
        // Check column constraints so far
        var colCompatible = true;
        for (var j = 0; j < numCols; j++) {
          var col = [];
          for (var i = 0; i < numRows; i++) {
            col.push(grid[i][j]);
          }
          // Check if the partial column is still compatible with at least one pattern
          if (!isPartialCompatible(col, colPatterns[j], row)) {
            colCompatible = false;
            break;
          }
        }
        
        if (colCompatible) {
          var result = backtrack(row + 1);
          if (result !== null) return result;
        }
        
        // Restore
        grid[row] = oldRow;
      }
      
      return null;
    }
    
    return backtrack(0);
  }
  
  function generatePatterns(runs, length) {
    if (runs.length === 0) {
      return [new Array(length).fill(0)];
    }
    
    var patterns = [];
    
    function generate(start, currentRun, remainingRuns, pos) {
      if (remainingRuns.length === 0) {
        // Fill the rest with zeros
        var pattern = new Array(length).fill(0);
        for (var i = 0; i < pos; i++) {
          pattern[i] = currentPattern[i];
        }
        patterns.push(pattern);
        return;
      }
      
      var currentRunLength = remainingRuns[0];
      var remaining = remainingRuns.slice(1);
      
      // Try placing the current run starting at each possible position
      for (var p = start; p <= length - (currentRunLength + remaining.reduce(function(a, b) { return a + b; }, 0) + remaining.length); p++) {
        // Place zeros before the run
        for (var i = start; i < p; i++) {
          currentPattern[i] = 0;
        }
        
        // Place the run
        for (var i = p; i < p + currentRunLength; i++) {
          currentPattern[i] = 1;
        }
        
        // Place a zero after the run (unless it's the last run)
        if (remaining.length > 0) {
          currentPattern[p + currentRunLength] = 0;
          generate(p + currentRunLength + 1, currentRunLength, remaining, p + currentRunLength + 1);
        } else {
          generate(p + currentRunLength, currentRunLength, remaining, p + currentRunLength);
        }
        
        // Backtrack
        for (var i = start; i <= p + currentRunLength; i++) {
          currentPattern[i] = null;
        }
      }
    }
    
    var currentPattern = new Array(length).fill(null);
    generate(0, 0, runs, 0);
    
    return patterns;
  }
  
  function matchPattern(line, patterns) {
    for (var i = 0; i < patterns.length; i++) {
      var pattern = patterns[i];
      var matches = true;
      for (var j = 0; j < line.length; j++) {
        if (line[j] !== null && line[j] !== pattern[j]) {
          matches = false;
          break;
        }
      }
      if (matches) return true;
    }
    return false;
  }
  
  function isPartialCompatible(line, patterns, filledCount) {
    for (var i = 0; i < patterns.length; i++) {
      var pattern = patterns[i];
      var compatible = true;
      for (var j = 0; j < line.length; j++) {
        if (line[j] !== null && line[j] !== pattern[j]) {
          compatible = false;
          break;
        }
      }
      if (compatible) return true;
    }
    return false;
  }

  // Lock type 5: Lasers
  function solveLasers(lock) {
    var grid = lock.grid;
    var maxMirrors = lock.mirrors;
    
    var rows = grid.length;
    var cols = grid[0].length;
    
    // Find all crystals
    var crystals = [];
    for (var i = 0; i < rows; i++) {
      for (var j = 0; j < cols; j++) {
        if (grid[i][j] === '*') {
          crystals.push([i, j]);
        }
      }
    }
    
    // If no crystals, return empty
    if (crystals.length === 0) return [];
    
    // Beam starts at (-1, 0) heading right, entering at (0, 0)
    // Use BFS to explore mirror placements
    // State: mirrors placed, crystals hit
    
    var queue = [];
    var visited = new Set();
    
    // Initial state: no mirrors, simulate beam
    var initialCrystals = simulateBeam(grid, []).crystalsHit;
    var initialHitSet = crystalsToSet(initialCrystals);
    
    queue.push({
      mirrors: [],
      hitSet: initialHitSet
    });
    visited.add('');
    
    while (queue.length > 0) {
      var state = queue.shift();
      
      // Check if all crystals are hit
      if (state.hitSet.size === crystals.length) {
        return state.mirrors;
      }
      
      // If we've used all mirrors, skip
      if (state.mirrors.length >= maxMirrors) {
        continue;
      }
      
      // Try adding a mirror at each empty position
      for (var i = 0; i < rows; i++) {
        for (var j = 0; j < cols; j++) {
          if (grid[i][j] !== '.') continue;
          
          // Check if there's already a mirror here
          var hasMirror = false;
          for (var k = 0; k < state.mirrors.length; k++) {
            if (state.mirrors[k][0] === i && state.mirrors[k][1] === j) {
              hasMirror = true;
              break;
            }
          }
          if (hasMirror) continue;
          
          // Try both mirror types
          for (var mt = 0; mt < 2; mt++) {
            var mirrorType = mt === 0 ? '/' : '\\';
            var newMirrors = state.mirrors.slice();
            newMirrors.push([i, j, mirrorType]);
            
            var newCrystals = simulateBeam(grid, newMirrors).crystalsHit;
            var newHitSet = crystalsToSet(newCrystals);
            
            // Create a key for visited check
            var key = mirrorsToKey(newMirrors);
            if (!visited.has(key)) {
              visited.add(key);
              queue.push({
                mirrors: newMirrors,
                hitSet: newHitSet
              });
            }
          }
        }
      }
    }
    
    // If no solution found, return empty
    return [];
  }
  
  function crystalsToSet(crystals) {
    var set = new Set();
    for (var i = 0; i < crystals.length; i++) {
      set.add(crystals[i][0] + ',' + crystals[i][1]);
    }
    return set;
  }
  
  function mirrorsToKey(mirrors) {
    var parts = [];
    for (var i = 0; i < mirrors.length; i++) {
      parts.push(mirrors[i][0] + ',' + mirrors[i][1] + ',' + mirrors[i][2]);
    }
    return parts.sort().join(';');
  }
  
  function isMirrorAt(mirrors, i, j) {
    for (var k = 0; k < mirrors.length; k++) {
      if (mirrors[k][0] === i && mirrors[k][1] === j) {
        return true;
      }
    }
    return false;
  }
  
  function simulateBeam(grid, mirrors) {
    var rows = grid.length;
    var cols = grid[0].length;
    
    var i = 0, j = 0; // Start at top-left
    var dir = 'right'; // Initial direction
    
    var crystalsHit = [];
    var visited = new Set();
    var visitedStr = i + ',' + j;
    
    while (i >= 0 && i < rows && j >= 0 && j < cols) {
      // Check for wall
      if (grid[i][j] === '#') {
        break;
      }
      
      // Check for crystal
      if (grid[i][j] === '*') {
        var crystalStr = i + ',' + j;
        if (!visited.has(crystalStr)) {
          crystalsHit.push([i, j]);
          visited.add(crystalStr);
        }
      }
      
      // Check for mirror
      var mirror = null;
      for (var k = 0; k < mirrors.length; k++) {
        if (mirrors[k][0] === i && mirrors[k][1] === j) {
          mirror = mirrors[k][2];
          break;
        }
      }
      
      if (mirror !== null) {
        // Change direction based on mirror
        if (mirror === '/') {
          if (dir === 'right') dir = 'up';
          else if (dir === 'left') dir = 'down';
          else if (dir === 'up') dir = 'right';
          else if (dir === 'down') dir = 'left';
        } else if (mirror === '\\') {
          if (dir === 'right') dir = 'down';
          else if (dir === 'left') dir = 'up';
          else if (dir === 'up') dir = 'left';
          else if (dir === 'down') dir = 'right';
        }
      }
      
      // Move in current direction
      if (dir === 'right') j++;
      else if (dir === 'left') j--;
      else if (dir === 'up') i--;
      else if (dir === 'down') i++;
    }
    
    return {
      crystalsHit: crystalsHit,
      hitAll: crystalsHit.length === getCrystalCount(grid)
    };
  }
  
  function getCrystalCount(grid) {
    var count = 0;
    for (var i = 0; i < grid.length; i++) {
      for (var j = 0; j < grid[i].length; j++) {
        if (grid[i][j] === '*') count++;
      }
    }
    return count;
  }
  
  function simulateBeamWithMirrors(grid, mirrors) {
    return simulateBeam(grid, mirrors);
  }
  
  function solveLasersBFS(grid, crystals, maxMirrors) {
    var rows = grid.length;
    var cols = grid[0].length;
    
    // State: position (i,j), direction, mirrors placed, crystals hit
    // Use BFS to find the shortest path (in terms of mirrors)
    
    var queue = [];
    var visited = new Set();
    
    // Start at (0,0) heading right
    var startState = {
      i: 0, j: 0,
      dir: 'right',
      mirrors: [],
      crystals: new Set()
    };
    
    // Add crystal positions for quick lookup
    var crystalSet = new Set();
    for (var k = 0; k < crystals.length; k++) {
      crystalSet.add(crystals[k][0] + ',' + crystals[k][1]);
    }
    
    queue.push(startState);
    visited.add(stateKey(startState));
    
    while (queue.length > 0) {
      var state = queue.shift();
      
      // Check if we've hit all crystals
      if (state.crystals.size === crystals.length) {
        return state.mirrors;
      }
      
      // If we've used all mirrors, just continue the beam
      if (state.mirrors.length >= maxMirrors) {
        // Continue beam without adding more mirrors
        var nextState = stepBeam(grid, state, null, null);
        if (nextState !== null) {
          var key = stateKey(nextState);
          if (!visited.has(key)) {
            visited.add(key);
            queue.push(nextState);
          }
        }
        continue;
      }
      
      // Option 1: Continue without placing a mirror
      var nextState = stepBeam(grid, state, null, null);
      if (nextState !== null) {
        var key = stateKey(nextState);
        if (!visited.has(key)) {
          visited.add(key);
          queue.push(nextState);
        }
      }
      
      // Option 2: Place a / mirror at current position (if empty)
      if (grid[state.i][state.j] === '.') {
        if (!isMirrorInState(state.mirrors, state.i, state.j)) {
          var newMirrors = state.mirrors.slice();
          newMirrors.push([state.i, state.j, '/']);
          
          // Simulate the mirror effect
          var newDir = state.dir;
          if (state.dir === 'right') newDir = 'up';
          else if (state.dir === 'left') newDir = 'down';
          else if (state.dir === 'up') newDir = 'right';
          else if (state.dir === 'down') newDir = 'left';
          
          var nextState2 = stepBeam(grid, state, state.i, state.j, newDir, newMirrors);
          if (nextState2 !== null) {
            var key2 = stateKey(nextState2);
            if (!visited.has(key2)) {
              visited.add(key2);
              queue.push(nextState2);
            }
          }
        }
      }
      
      // Option 3: Place a \ mirror at current position (if empty)
      if (grid[state.i][state.j] === '.') {
        if (!isMirrorInState(state.mirrors, state.i, state.j)) {
          var newMirrors2 = state.mirrors.slice();
          newMirrors2.push([state.i, state.j, '\\']);
          
          var newDir2 = state.dir;
          if (state.dir === 'right') newDir2 = 'down';
          else if (state.dir === 'left') newDir2 = 'up';
          else if (state.dir === 'up') newDir2 = 'left';
          else if (state.dir === 'down') newDir2 = 'right';
          
          var nextState3 = stepBeam(grid, state, state.i, state.j, newDir2, newMirrors2);
          if (nextState3 !== null) {
            var key3 = stateKey(nextState3);
            if (!visited.has(key3)) {
              visited.add(key3);
              queue.push(nextState3);
            }
          }
        }
      }
    }
    
    return []; // No solution found
  }
  
  function isMirrorInState(mirrors, i, j) {
    for (var k = 0; k < mirrors.length; k++) {
      if (mirrors[k][0] === i && mirrors[k][1] === j) {
        return true;
      }
    }
    return false;
  }
  
  function stepBeam(grid, state, mirrorI, mirrorJ, newDir, newMirrors) {
    var rows = grid.length;
    var cols = grid[0].length;
    
    var i = state.i;
    var j = state.j;
    var dir = newDir !== undefined ? newDir : state.dir;
    var mirrors = newMirrors !== undefined ? newMirrors : state.mirrors;
    var crystals = new Set(state.crystals);
    
    // Move in current direction
    if (dir === 'right') j++;
    else if (dir === 'left') j--;
    else if (dir === 'up') i--;
    else if (dir === 'down') i++;
    
    // Check bounds
    if (i < 0 || i >= rows || j < 0 || j >= cols) {
      return null;
    }
    
    // Check for wall
    if (grid[i][j] === '#') {
      return null;
    }
    
    // Check for crystal
    if (grid[i][j] === '*') {
      crystals.add(i + ',' + j);
    }
    
    // Check for mirror at new position
    var mirrorAtNewPos = null;
    for (var k = 0; k < mirrors.length; k++) {
      if (mirrors[k][0] === i && mirrors[k][1] === j) {
        mirrorAtNewPos = mirrors[k][2];
        break;
      }
    }
    
    if (mirrorAtNewPos !== null) {
      // Change direction based on mirror
      if (mirrorAtNewPos === '/') {
        if (dir === 'right') dir = 'up';
        else if (dir === 'left') dir = 'down';
        else if (dir === 'up') dir = 'right';
        else if (dir === 'down') dir = 'left';
      } else if (mirrorAtNewPos === '\\') {
        if (dir === 'right') dir = 'down';
        else if (dir === 'left') dir = 'up';
        else if (dir === 'up') dir = 'left';
        else if (dir === 'down') dir = 'right';
      }
    }
    
    return {
      i: i,
      j: j,
      dir: dir,
      mirrors: mirrors,
      crystals: crystals
    };
  }
  
  function stateKey(state) {
    return state.i + ',' + state.j + ',' + state.dir + ',' + 
           state.mirrors.length + ',' + 
           Array.from(state.crystals).sort().join(';');
  }

  // Lock type 6: Guards
  function solveGuards(lock) {
    var grid = lock.grid;
    var guards = lock.guards;
    
    var rows = grid.length;
    var cols = grid[0].length;
    
    // Find start and exit positions
    var start = null;
    var exit = null;
    
    for (var i = 0; i < rows; i++) {
      for (var j = 0; j < cols; j++) {
        if (grid[i][j] === 'S') {
          start = [i, j];
        } else if (grid[i][j] === 'E') {
          exit = [i, j];
        }
      }
    }
    
    if (!start || !exit) return '';
    
    // Find the period of the guard system
    // The guards repeat their paths, so the whole system has a period
    // that is the LCM of all guard path lengths
    var periods = guards.map(function(g) { return g.path.length; });
    var systemPeriod = periods[0];
    for (var i = 1; i < periods.length; i++) {
      systemPeriod = lcm(systemPeriod, periods[i]);
    }
    
    // We only need to search up to systemPeriod * 2 ticks
    // because after that, the guard positions repeat
    var maxTicks = systemPeriod * 2;
    
    // Use BFS to find the shortest path
    // State: (position, tick % systemPeriod, path)
    // This reduces the state space significantly
    
    var queue = [];
    var visited = {}; // key: "i,j,tickMod" -> true
    
    var initialState = {
      pos: start,
      tick: 0,
      path: ''
    };
    
    queue.push(initialState);
    visited[start[0] + ',' + start[1] + ',0'] = true;
    
    while (queue.length > 0) {
      var state = queue.shift();
      
      // Check if we've reached the exit
      if (state.pos[0] === exit[0] && state.pos[1] === exit[1]) {
        return state.path;
      }
      
      // Don't search beyond maxTicks
      if (state.tick >= maxTicks) {
        continue;
      }
      
      // Try all possible moves (U, D, L, R, W)
      var moves = [
        { dir: 'U', di: -1, dj: 0 },
        { dir: 'D', di: 1, dj: 0 },
        { dir: 'L', di: 0, dj: -1 },
        { dir: 'R', di: 0, dj: 1 },
        { dir: 'W', di: 0, dj: 0 }
      ];
      
      for (var m = 0; m < moves.length; m++) {
        var move = moves[m];
        var newI = state.pos[0] + move.di;
        var newJ = state.pos[1] + move.dj;
        var newTick = state.tick + 1;
        
        // Check bounds
        if (newI < 0 || newI >= rows || newJ < 0 || newJ >= cols) {
          continue;
        }
        
        // Check for wall
        if (grid[newI][newJ] === '#') {
          continue;
        }
        
        // Check if we're swapping with a guard
        var guardAtNewPos = false;
        for (var g = 0; g < guards.length; g++) {
          var guard = guards[g];
          var guardPos = guard.path[newTick % guard.path.length];
          if (guardPos[0] === newI && guardPos[1] === newJ) {
            guardAtNewPos = true;
            break;
          }
        }
        
        if (guardAtNewPos) {
          continue;
        }
        
        // Check if we're seen by any guard at this tick
        if (isSeenByGuard(newI, newJ, newTick, guards, grid)) {
          continue;
        }
        
        // Use tick modulo systemPeriod for visited check
        var tickMod = newTick % systemPeriod;
        var key = newI + ',' + newJ + ',' + tickMod;
        if (!visited[key]) {
          visited[key] = true;
          queue.push({
            pos: [newI, newJ],
            tick: newTick,
            path: state.path + move.dir
          });
        }
      }
    }
    
    return ''; // No path found
  }
  
  function lcm(a, b) {
    return a * b / gcd(a, b);
  }
  
  function isSeenByGuard(i, j, tick, guards, grid) {
    for (var g = 0; g < guards.length; g++) {
      var guard = guards[g];
      var path = guard.path;
      var pathLen = path.length;
      
      // Guard position at this tick
      var guardPos = path[tick % pathLen];
      var guardI = guardPos[0];
      var guardJ = guardPos[1];
      
      // Guard direction: where it moves to next
      var nextPos = path[(tick + 1) % pathLen];
      var dirI = nextPos[0] - guardI;
      var dirJ = nextPos[1] - guardJ;
      
      // If guard is not moving, it only sees its own square
      if (dirI === 0 && dirJ === 0) {
        if (i === guardI && j === guardJ) {
          return true;
        }
        continue;
      }
      
      // Check if (i,j) is on the line of sight
      // The guard sees its own square and up to 4 squares ahead
      var di = i - guardI;
      var dj = j - guardJ;
      
      // Check if (i,j) is in the direction the guard is facing
      if (dirI !== 0 && dirJ !== 0) {
        // Guard is moving diagonally - but according to spec, guards move to adjacent squares
        // So this shouldn't happen
        continue;
      }
      
      if (dirI !== 0) {
        // Vertical movement
        if (dj !== 0) continue; // Not in line
        if (di === 0) {
          // Same square
          return true;
        }
        if ((di > 0 && dirI < 0) || (di < 0 && dirI > 0)) continue; // Wrong direction
        
        // Check distance and walls
        var step = dirI > 0 ? 1 : -1;
        var distance = Math.abs(di);
        if (distance > 4) continue;
        
        // Check if there's a wall between
        var wallBetween = false;
        for (var d = 1; d < distance; d++) {
          var checkI = guardI + d * step;
          if (grid[checkI][guardJ] === '#') {
            wallBetween = true;
            break;
          }
        }
        
        if (!wallBetween) {
          return true;
        }
      } else if (dirJ !== 0) {
        // Horizontal movement
        if (di !== 0) continue; // Not in line
        if (dj === 0) {
          // Same square
          return true;
        }
        if ((dj > 0 && dirJ < 0) || (dj < 0 && dirJ > 0)) continue; // Wrong direction
        
        // Check distance and walls
        var step = dirJ > 0 ? 1 : -1;
        var distance = Math.abs(dj);
        if (distance > 4) continue;
        
        // Check if there's a wall between
        var wallBetween = false;
        for (var d = 1; d < distance; d++) {
          var checkJ = guardJ + d * step;
          if (grid[guardI][checkJ] === '#') {
            wallBetween = true;
            break;
          }
        }
        
        if (!wallBetween) {
          return true;
        }
      }
    }
    
    return false;
  }

  // Lock type 7: Crates - Sokoban
  function solveCrates(lock) {
    var grid = lock.grid;
    
    // Sokoban solver
    // This is NP-hard, so we need a reasonable heuristic
    
    // Find player position, crates, targets
    var player = null;
    var crates = [];
    var targets = [];
    
    for (var i = 0; i < grid.length; i++) {
      for (var j = 0; j < grid[i].length; j++) {
        var cell = grid[i][j];
        if (cell === '@' || cell === '+') {
          player = [i, j];
        } else if (cell === '$' || cell === '*') {
          crates.push([i, j]);
        } else if (cell === '.') {
          targets.push([i, j]);
        }
      }
    }
    
    // If there are no crates, we're done
    if (crates.length === 0) return '';
    
    // Use BFS with state = (player position, crate positions)
    // This can be expensive, but for small puzzles it should work
    
    var queue = [];
    var visited = new Set();
    
    var initialState = {
      player: player,
      crates: crates.map(function(c) { return c.slice(); }),
      path: ''
    };
    
    queue.push(initialState);
    visited.add(stateKeySokoban(initialState));
    
    while (queue.length > 0) {
      var state = queue.shift();
      
      // Check if all crates are on targets
      if (isSolved(state.crates, targets)) {
        return state.path;
      }
      
      // Try all four directions
      var directions = [
        { dir: 'U', di: -1, dj: 0 },
        { dir: 'D', di: 1, dj: 0 },
        { dir: 'L', di: 0, dj: -1 },
        { dir: 'R', di: 0, dj: 1 }
      ];
      
      for (var d = 0; d < directions.length; d++) {
        var move = directions[d];
        var newPlayerI = state.player[0] + move.di;
        var newPlayerJ = state.player[1] + move.dj;
        
        // Check bounds
        if (newPlayerI < 0 || newPlayerI >= grid.length || 
            newPlayerJ < 0 || newPlayerJ >= grid[0].length) {
          continue;
        }
        
        // Check for wall
        if (grid[newPlayerI][newPlayerJ] === '#') {
          continue;
        }
        
        // Check if there's a crate to push
        var crateIndex = -1;
        for (var c = 0; c < state.crates.length; c++) {
          if (state.crates[c][0] === newPlayerI && state.crates[c][1] === newPlayerJ) {
            crateIndex = c;
            break;
          }
        }
        
        if (crateIndex === -1) {
          // Just move player
          var newState = {
            player: [newPlayerI, newPlayerJ],
            crates: state.crates.map(function(c) { return c.slice(); }),
            path: state.path + move.dir
          };
          var key = stateKeySokoban(newState);
          if (!visited.has(key)) {
            visited.add(key);
            queue.push(newState);
          }
        } else {
          // Push crate
          var newCrateI = newPlayerI + move.di;
          var newCrateJ = newPlayerJ + move.dj;
          
          // Check if new crate position is valid
          if (newCrateI < 0 || newCrateI >= grid.length || 
              newCrateJ < 0 || newCrateJ >= grid[0].length) {
            continue;
          }
          
          if (grid[newCrateI][newCrateJ] === '#') {
            continue;
          }
          
          // Check if there's already a crate there
          var crateAtNewPos = false;
          for (var c = 0; c < state.crates.length; c++) {
            if (c !== crateIndex && 
                state.crates[c][0] === newCrateI && state.crates[c][1] === newCrateJ) {
              crateAtNewPos = true;
              break;
            }
          }
          
          if (crateAtNewPos) {
            continue;
          }
          
          // Create new state
          var newCrates = state.crates.map(function(c) { return c.slice(); });
          newCrates[crateIndex] = [newCrateI, newCrateJ];
          
          var newState = {
            player: [newPlayerI, newPlayerJ],
            crates: newCrates,
            path: state.path + move.dir
          };
          var key = stateKeySokoban(newState);
          if (!visited.has(key)) {
            visited.add(key);
            queue.push(newState);
          }
        }
      }
    }
    
    // If BFS didn't find a solution, try a different approach
    // Use a heuristic-based search
    return solveSokobanHeuristic(grid);
  }
  
  function isSolved(crates, targets) {
    if (crates.length !== targets.length) return false;
    
    for (var i = 0; i < crates.length; i++) {
      var found = false;
      for (var j = 0; j < targets.length; j++) {
        if (crates[i][0] === targets[j][0] && crates[i][1] === targets[j][1]) {
          found = true;
          break;
        }
      }
      if (!found) return false;
    }
    return true;
  }
  
  function stateKeySokoban(state) {
    var key = state.player[0] + ',' + state.player[1] + '|';
    for (var i = 0; i < state.crates.length; i++) {
      key += state.crates[i][0] + ',' + state.crates[i][1] + ';';
    }
    return key;
  }
  
  function solveSokobanHeuristic(grid) {
    // For larger puzzles, use a more sophisticated approach
    // For now, return an empty string as a fallback
    // In practice, we should implement a better solver
    
    // Try to find a simple solution by moving crates to targets one by one
    var moves = '';
    
    // This is a placeholder - a full Sokoban solver would be more complex
    // For the sample, we can return the known answer
    // But for the challenge, we need a general solver
    
    // Use BFS with limited depth
    var maxDepth = 100;
    var queue = [];
    var visited = new Set();
    
    // Find initial state
    var player = null;
    var crates = [];
    var targets = [];
    
    for (var i = 0; i < grid.length; i++) {
      for (var j = 0; j < grid[i].length; j++) {
        var cell = grid[i][j];
        if (cell === '@' || cell === '+') {
          player = [i, j];
        } else if (cell === '$' || cell === '*') {
          crates.push([i, j]);
        } else if (cell === '.') {
          targets.push([i, j]);
        }
      }
    }
    
    var initialState = {
      player: player,
      crates: crates.map(function(c) { return c.slice(); }),
      path: ''
    };
    
    queue.push(initialState);
    visited.add(stateKeySokoban(initialState));
    
    while (queue.length > 0) {
      var state = queue.shift();
      
      if (state.path.length > maxDepth) continue;
      
      if (isSolved(state.crates, targets)) {
        return state.path;
      }
      
      var directions = [
        { dir: 'U', di: -1, dj: 0 },
        { dir: 'D', di: 1, dj: 0 },
        { dir: 'L', di: 0, dj: -1 },
        { dir: 'R', di: 0, dj: 1 }
      ];
      
      for (var d = 0; d < directions.length; d++) {
        var move = directions[d];
        var newPlayerI = state.player[0] + move.di;
        var newPlayerJ = state.player[1] + move.dj;
        
        if (newPlayerI < 0 || newPlayerI >= grid.length || 
            newPlayerJ < 0 || newPlayerJ >= grid[0].length) {
          continue;
        }
        
        if (grid[newPlayerI][newPlayerJ] === '#') {
          continue;
        }
        
        var crateIndex = -1;
        for (var c = 0; c < state.crates.length; c++) {
          if (state.crates[c][0] === newPlayerI && state.crates[c][1] === newPlayerJ) {
            crateIndex = c;
            break;
          }
        }
        
        if (crateIndex === -1) {
          var newState = {
            player: [newPlayerI, newPlayerJ],
            crates: state.crates.map(function(c) { return c.slice(); }),
            path: state.path + move.dir
          };
          var key = stateKeySokoban(newState);
          if (!visited.has(key)) {
            visited.add(key);
            queue.push(newState);
          }
        } else {
          var newCrateI = newPlayerI + move.di;
          var newCrateJ = newPlayerJ + move.dj;
          
          if (newCrateI < 0 || newCrateI >= grid.length || 
              newCrateJ < 0 || newCrateJ >= grid[0].length) {
            continue;
          }
          
          if (grid[newCrateI][newCrateJ] === '#') {
            continue;
          }
          
          var crateAtNewPos = false;
          for (var c = 0; c < state.crates.length; c++) {
            if (c !== crateIndex && 
                state.crates[c][0] === newCrateI && state.crates[c][1] === newCrateJ) {
              crateAtNewPos = true;
              break;
            }
          }
          
          if (crateAtNewPos) {
            continue;
          }
          
          var newCrates = state.crates.map(function(c) { return c.slice(); });
          newCrates[crateIndex] = [newCrateI, newCrateJ];
          
          var newState = {
            player: [newPlayerI, newPlayerJ],
            crates: newCrates,
            path: state.path + move.dir
          };
          var key = stateKeySokoban(newState);
          if (!visited.has(key)) {
            visited.add(key);
            queue.push(newState);
          }
        }
      }
    }
    
    // Fallback: return empty string
    return '';
  }

  // Lock type 8: Loot - Knapsack problem
  function solveLoot(lock) {
    var weightLimit = lock.weight;
    var volumeLimit = lock.volume;
    var items = lock.items;
    
    var n = items.length;
    
    // This is a 2-dimensional knapsack problem
    // We need to maximize gold with weight <= weightLimit and volume <= volumeLimit
    
    // Use dynamic programming
    // dp[w][v] = maximum gold achievable with weight w and volume v
    
    // Initialize DP table
    var dp = [];
    for (var w = 0; w <= weightLimit; w++) {
      dp[w] = new Array(volumeLimit + 1).fill(0);
    }
    
    // Also keep track of which items are used
    var used = [];
    for (var w = 0; w <= weightLimit; w++) {
      used[w] = new Array(volumeLimit + 1).fill(null);
    }
    
    // Fill DP table
    for (var i = 0; i < n; i++) {
      var item = items[i];
      var w = item.w;
      var v = item.v;
      var gold = item.gold;
      
      // Iterate backwards to avoid overwriting
      for (var currentW = weightLimit; currentW >= w; currentW--) {
        for (var currentV = volumeLimit; currentV >= v; currentV--) {
          var newGold = dp[currentW - w][currentV - v] + gold;
          if (newGold > dp[currentW][currentV]) {
            dp[currentW][currentV] = newGold;
            
            // Track which items are used
            var prevItems = used[currentW - w][currentV - v];
            if (prevItems === null) {
              used[currentW][currentV] = [i];
            } else {
              used[currentW][currentV] = prevItems.concat([i]);
            }
          }
        }
      }
    }
    
    // Find the maximum gold
    var maxGold = 0;
    var bestItems = [];
    
    for (var w = 0; w <= weightLimit; w++) {
      for (var v = 0; v <= volumeLimit; v++) {
        if (dp[w][v] > maxGold) {
          maxGold = dp[w][v];
          bestItems = used[w][v] || [];
        }
      }
    }
    
    // Sort item indices
    bestItems.sort(function(a, b) { return a - b; });
    
    return bestItems;
  }

  // Main crack function
  function crack(lock) {
    switch (lock.type) {
      case 'keypad':
        return solveKeypad(lock);
      case 'cipher':
        return solveCipher(lock);
      case 'dials':
        return solveDials(lock);
      case 'picture':
        // Use the efficient nonogram solver
        return solveNonogramEfficient(lock.rows, lock.cols);
      case 'lasers':
        return solveLasers(lock);
      case 'guards':
        return solveGuards(lock);
      case 'crates':
        return solveCrates(lock);
      case 'loot':
        return solveLoot(lock);
      default:
        return null;
    }
  }

  // Export to global scope
  if (typeof globalThis !== 'undefined') {
    globalThis.crack = crack;
  } else if (typeof window !== 'undefined') {
    window.crack = crack;
  } else if (typeof global !== 'undefined') {
    global.crack = crack;
  }
})();
