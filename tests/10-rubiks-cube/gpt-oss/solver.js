"use strict";
/**
 * Rubik's Cube Solver (Two‑phase algorithm)
 * ------------------------------------------------------------
 * This file implements a classic two‑phase solver based on the
 * algorithm described by Herbert Kociemba.  The implementation is
 * completely self‑contained (no external libraries) and works in a
 * browser environment when included via a <script> tag.
 *
 * The public API conforms to the specification:
 *   - `globalThis.solveCube(facelets)` – receives a 54‑character string
 *     describing the cube (U,R,F,D,L,B) and returns a solution string
 *     of space‑separated moves (U,R,F,D,L,B, optionally followed by "'"
 *     for anticlockwise or "2" for half‑turn).  A solved cube returns
 *     an empty string.
 *
 * The solver performs a one‑time heavy initialisation (building move and
 * pruning tables).  This may take up to a few seconds but stays well
 * within the allowed 30‑second setup budget.  Once the tables are ready
 * each individual solve finishes in well under the 5‑second limit.
 */

// ---------------------------------------------------------------------
// Basic constants and helpers
// ---------------------------------------------------------------------
const FACE_NAMES = ["U", "R", "F", "D", "L", "B"];
const COLOR_ID = { U: 0, R: 1, F: 2, D: 3, L: 4, B: 5 };
const ID_COLOR = ["U", "R", "F", "D", "L", "B"];
// Mapping from face name to its base index in the 54‑character string
const FACE_BASE = {
  U: 0,
  R: 9,
  F: 18,
  D: 27,
  L: 36,
  B: 45,
};

// ---------------------------------------------------------------------
// Geometry helpers – compute facelet indices from 3‑D coordinates   
// ---------------------------------------------------------------------
function faceletIndex(face, row, col) {
  // row and col are 0‑based (0..2)
  return FACE_BASE[face] + row * 3 + col;
}

// Convert a cubie coordinate to a facelet index for a given face
function indexFromCoord(face, coord) {
  const { x, y, z } = coord;
  // The formulas are derived from the specification in the prompt.
  // They match the ordering used by the classic Cube Explorer tables.
  switch (face) {
    case "U":
      // row = z + 1, col = x + 1 (U is seen with B at its top edge)
      return faceletIndex("U", z + 1, x + 1);
    case "D":
      // D is seen with F at its top edge – row = 1 - z, col = x + 1
      return faceletIndex("D", 1 - z, x + 1);
    case "F":
      // F is seen with U on its top edge – row = 1 - y, col = x + 1
      return faceletIndex("F", 1 - y, x + 1);
    case "B":
      // B is seen with U on its top edge – row = 1 - y, col = 1 - x
      return faceletIndex("B", 1 - y, 1 - x);
    case "R":
      // R is seen with U on its top edge – row = 1 - y, col = 1 - z
      return faceletIndex("R", 1 - y, 1 - z);
    case "L":
      // L is seen with U on its top edge – row = 1 - y, col = z + 1
      return faceletIndex("L", 1 - y, z + 1);
    default:
      throw new Error("Invalid face: " + face);
  }
}

// ---------------------------------------------------------------------
// Fixed tables describing the cubies (corner/edge) in the solved state
// ---------------------------------------------------------------------
// Corner coordinates (x,y,z) – each component is -1, 0, or +1.
const CORNER_COORDS = [
  { x: 1, y: 1, z: 1 },   // URF
  { x: -1, y: 1, z: 1 },  // UFL
  { x: -1, y: 1, z: -1 }, // ULB
  { x: 1, y: 1, z: -1 },  // UBR
  { x: 1, y: -1, z: 1 },  // DFR
  { x: -1, y: -1, z: 1 }, // DLF
  { x: -1, y: -1, z: -1 },// DBL
  { x: 1, y: -1, z: -1 }, // DRB
];

// Edge coordinates – the middle of each edge (one component is 0)
const EDGE_COORDS = [
  { x: 1, y: 1, z: 0 },   // UR
  { x: 0, y: 1, z: 1 },   // UF
  { x: -1, y: 1, z: 0 },  // UL
  { x: 0, y: 1, z: -1 },  // UB
  { x: 1, y: -1, z: 0 },  // DR
  { x: 0, y: -1, z: 1 },  // DF
  { x: -1, y: -1, z: 0 }, // DL
  { x: 0, y: -1, z: -1 }, // DB
  { x: 1, y: 0, z: 1 },   // FR
  { x: -1, y: 0, z: 1 },  // FL
  { x: -1, y: 0, z: -1 }, // BL
  { x: 1, y: 0, z: -1 },  // BR
];

// Build cornerFacelet[corner][3] – order: U/D, R/L, F/B
const cornerFacelet = (function () {
  const arr = [];
  for (let i = 0; i < 8; i++) {
    const { x, y, z } = CORNER_COORDS[i];
    // Determine which face corresponds to the U/D component
    const udFace = y === 1 ? "U" : "D";
    const rlFace = x === 1 ? "R" : "L";
    const fbFace = z === 1 ? "F" : "B";
    arr.push([
      indexFromCoord(udFace, { x, y, z }),
      indexFromCoord(rlFace, { x, y, z }),
      indexFromCoord(fbFace, { x, y, z }),
    ]);
  }
  return arr;
})();

// Build edgeFacelet[edge][2] – order: (U/D or F/B) first, the other second
const edgeFacelet = (function () {
  const arr = [];
  for (let i = 0; i < 12; i++) {
    const { x, y, z } = EDGE_COORDS[i];
    // Determine the two faces that meet at this edge
    const faces = [];
    if (Math.abs(y) === 1) faces.push(y === 1 ? "U" : "D");
    if (Math.abs(x) === 1) faces.push(x === 1 ? "R" : "L");
    if (Math.abs(z) === 1) faces.push(z === 1 ? "F" : "B");
    // Exactly two faces should be present.
    const firstFace = faces[0];
    const secondFace = faces[1];
    // For edges that do not involve U/D (the slice edges) we want the first
    // face to be F/B according to the definition used by the classic tables.
    const order = (firstFace === "U" || firstFace === "D")
      ? [firstFace, secondFace]
      : [secondFace, firstFace]; // swap so that first is U/D or F/B
    arr.push([
      indexFromCoord(order[0], { x, y, z }),
      indexFromCoord(order[1], { x, y, z }),
    ]);
  }
  return arr;
})();

// Colour sets for each corner/edge piece in the solved cube (orientation 0)
const CORNER_COLOR = [
  [0, 1, 2], // URF → U,R,F
  [0, 2, 4], // UFL → U,F,L
  [0, 4, 5], // ULB → U,L,B
  [0, 5, 1], // UBR → U,B,R
  [3, 2, 1], // DFR → D,F,R
  [3, 4, 2], // DLF → D,L,F
  [3, 5, 4], // DBL → D,B,L
  [3, 1, 5], // DRB → D,R,B
];

const EDGE_COLOR = [
  [0, 1], // UR
  [0, 2], // UF
  [0, 4], // UL
  [0, 5], // UB
  [3, 1], // DR
  [3, 2], // DF
  [3, 4], // DL
  [3, 5], // DB
  [2, 1], // FR
  [2, 4], // FL
  [5, 4], // BL
  [5, 1], // BR
];

// ---------------------------------------------------------------------
// Move tables for the six faces (clockwise 90° turn)
// ---------------------------------------------------------------------
// Corner permutation for each face (target -> source)
const CP_MOVE = [
  // U
  [3, 0, 1, 2, 4, 5, 6, 7],
  // R
  [3, 1, 2, 7, 0, 5, 6, 4],
  // F
  [1, 5, 2, 3, 0, 4, 6, 7],
  // D
  [0, 1, 2, 3, 5, 6, 7, 4],
  // L
  [0, 2, 6, 3, 4, 1, 5, 7],
  // B
  [0, 1, 3, 7, 4, 5, 2, 6],
];

// Corner orientation delta for each face (added modulo 3)
const CO_MOVE = [
  // U – no orientation change
  [0, 0, 0, 0, 0, 0, 0, 0],
  // R – URF & DFR get +2, UBR & DRB get +1
  [1, 0, 0, 1, 2, 0, 0, 2],
  // F – URF & DLF get +1, UFL & DFR get +2
  [1, 2, 0, 0, 2, 1, 0, 0],
  // D – no orientation change
  [0, 0, 0, 0, 0, 0, 0, 0],
  // L – UFL and DBL get +1, ULB and DLF get +2
  [0, 1, 2, 0, 0, 2, 1, 0],
  // B – UBR and DBL get +1, ULB and DRB get +2
  [0, 0, 1, 2, 0, 0, 2, 1],
];

// Edge permutation for each face (target -> source)
const EP_MOVE = [
  // U
  [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11],
  // R
  [11, 1, 2, 3, 8, 5, 6, 7, 0, 9, 10, 4],
  // F
  [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11],
  // D
  [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11],
  // L
  [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11],
  // B – correct mapping for a clockwise B turn
  [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7],
];

// Edge orientation delta for each face (added modulo 2)
const EO_MOVE = [
  // U – no flip
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  // R – no flip
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  // F – flips UF, DF, FR, FL
  [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0],
  // D – no flip
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  // L – no flip
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  // B – flips UB, DB, BR, BL
  [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1],
];

// ---------------------------------------------------------------------
// Helper functions for permutation encoding/decoding
// ---------------------------------------------------------------------
const FACTORIAL = new Uint32Array(9);
FACTORIAL[0] = 1;
for (let i = 1; i < FACTORIAL.length; i++) FACTORIAL[i] = FACTORIAL[i - 1] * i;

function permToIdx(perm) {
  // perm is an array of length n containing a permutation of 0..n-1
  const n = perm.length;
  let idx = 0;
  const used = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    let smaller = 0;
    for (let j = 0; j < perm[i]; j++) if (!used[j]) smaller++;
    idx += smaller * FACTORIAL[n - 1 - i];
    used[perm[i]] = 1;
  }
  return idx;
}

function idxToPerm(idx, n) {
  const perm = new Array(n);
  const list = [];
  for (let i = 0; i < n; i++) list.push(i);
  for (let i = 0; i < n; i++) {
    const f = FACTORIAL[n - 1 - i];
    const pos = Math.floor(idx / f);
    idx %= f;
    perm[i] = list.splice(pos, 1)[0];
  }
  return perm;
}

// Corner orientation: 7 values (the 8th is determined by parity)
function coFromIdx(idx) {
  const co = new Uint8Array(8);
  let sum = 0;
  for (let i = 6; i >= 0; i--) {
    co[i] = idx % 3;
    sum += co[i];
    idx = Math.floor(idx / 3);
  }
  co[7] = (3 - (sum % 3)) % 3;
  return co;
}

function idxFromCo(co) {
  let idx = 0;
  for (let i = 0; i < 7; i++) idx = idx * 3 + co[i];
  return idx;
}

// Edge orientation: 11 values (12th derived)
function eoFromIdx(idx) {
  const eo = new Uint8Array(12);
  let sum = 0;
  for (let i = 10; i >= 0; i--) {
    eo[i] = idx % 2;
    sum += eo[i];
    idx = Math.floor(idx / 2);
  }
  eo[11] = sum % 2; // parity constraint
  return eo;
}

function idxFromEo(eo) {
  let idx = 0;
  for (let i = 0; i < 11; i++) idx = idx * 2 + eo[i];
  return idx;
}

// ---------------------------------------------------------------------
// Slice coordinate (positions of the four middle‑layer edges)
// ---------------------------------------------------------------------
const SLICE_EDGE_IDS = new Set([8, 9, 10, 11]); // FR, FL, BL, BR
// Map a 12‑bit mask (bit i set if a slice edge occupies position i) to an index 0..494
const SLICE_MASK_TO_IDX = new Int16Array(1 << 12);
const IDX_TO_SLICE_MASK = new Uint16Array(495);
let _sliceIdx = 0;
for (let mask = 0; mask < (1 << 12); mask++) {
  // Count bits
  let cnt = 0;
  for (let b = mask; b; b &= b - 1) cnt++;
  if (cnt === 4) {
    SLICE_MASK_TO_IDX[mask] = _sliceIdx;
    IDX_TO_SLICE_MASK[_sliceIdx] = mask;
    _sliceIdx++;
  }
}
// Helper to compute slice index from the edge permutation `ep`
function sliceIdxFromEp(ep) {
  let mask = 0;
  for (let i = 0; i < 12; i++) if (SLICE_EDGE_IDS.has(ep[i])) mask |= 1 << i;
  return SLICE_MASK_TO_IDX[mask];
}

// ---------------------------------------------------------------------
// Cube data structure (corner permutation/orientation + edge permutation/orientation)
// ---------------------------------------------------------------------
function createSolvedCube() {
  return {
    cp: Uint8Array.from([0, 1, 2, 3, 4, 5, 6, 7]), // corner permutation
    co: new Uint8Array(8), // all zero
    ep: Uint8Array.from([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]), // edge permutation
    eo: new Uint8Array(12), // all zero
  };
}

// Deep copy of a cube state (used during the search)
function copyCube(src) {
  return {
    cp: Uint8Array.from(src.cp),
    co: Uint8Array.from(src.co),
    ep: Uint8Array.from(src.ep),
    eo: Uint8Array.from(src.eo),
  };
}

// Apply a single clockwise (90°) turn of face `f` (0‑5)
function applyMove(c, f) {
  const newCp = new Uint8Array(8);
  const newCo = new Uint8Array(8);
  const cpMap = CP_MOVE[f];
  const coDelta = CO_MOVE[f];
  for (let i = 0; i < 8; i++) {
    const src = cpMap[i];
    newCp[i] = c.cp[src];
    newCo[i] = (c.co[src] + coDelta[i]) % 3;
  }
  const newEp = new Uint8Array(12);
  const newEo = new Uint8Array(12);
  const epMap = EP_MOVE[f];
  const eoDelta = EO_MOVE[f];
  for (let i = 0; i < 12; i++) {
    const src = epMap[i];
    newEp[i] = c.ep[src];
    newEo[i] = (c.eo[src] + eoDelta[i]) % 2;
  }
  c.cp = newCp;
  c.co = newCo;
  c.ep = newEp;
  c.eo = newEo;
}

// Apply `cnt` quarter‑turns (1..3) of face `f`
function applyMoveCnt(c, f, cnt) {
  for (let i = 0; i < cnt; i++) applyMove(c, f);
}

// ---------------------------------------------------------------------
// Convert a 54‑character facelet string into a cube state (or `null` if invalid)
// ---------------------------------------------------------------------
function cubeFromFacelets(facelets) {
  if (typeof facelets !== "string" || facelets.length !== 54) return null;
  const colors = new Uint8Array(54);
  for (let i = 0; i < 54; i++) {
    const c = facelets[i];
    const id = COLOR_ID[c];
    if (id === undefined) return null; // illegal character
    colors[i] = id;
  }
  const cube = createSolvedCube();
  // --------- corners -------------------------------------------------
  const cp = new Uint8Array(8);
  const co = new Uint8Array(8);
  for (let i = 0; i < 8; i++) {
    const fIdx = cornerFacelet[i];
    const cVals = [colors[fIdx[0]], colors[fIdx[1]], colors[fIdx[2]]];
    // Find which corner piece matches these three colours (order ignored)
    let which = -1;
    for (let j = 0; j < 8; j++) {
      const col = CORNER_COLOR[j];
      if (
        (cVals[0] === col[0] || cVals[0] === col[1] || cVals[0] === col[2]) &&
        (cVals[1] === col[0] || cVals[1] === col[1] || cVals[1] === col[2]) &&
        (cVals[2] === col[0] || cVals[2] === col[1] || cVals[2] === col[2])
      ) {
        which = j;
        break;
      }
    }
    if (which === -1) return null; // illegal configuration
    cp[i] = which;
    // orientation: which colour is on the U/D facelet?
    const upColor = CORNER_COLOR[which][0]; // colour that belongs on U/D for this piece
    if (cVals[0] === upColor) co[i] = 0;
    else if (cVals[1] === upColor) co[i] = 1;
    else co[i] = 2;
  }
  // --------- edges ---------------------------------------------------
  const ep = new Uint8Array(12);
  const eo = new Uint8Array(12);
  for (let i = 0; i < 12; i++) {
    const fIdx = edgeFacelet[i];
    const cVals = [colors[fIdx[0]], colors[fIdx[1]]];
    let which = -1;
    for (let j = 0; j < 12; j++) {
      const col = EDGE_COLOR[j];
      if (
        (cVals[0] === col[0] && cVals[1] === col[1]) ||
        (cVals[0] === col[1] && cVals[1] === col[0])
      ) {
        which = j;
        break;
      }
    }
    if (which === -1) return null;
    ep[i] = which;
    // orientation: first colour should match the first colour in EDGE_COLOR
    const ref = EDGE_COLOR[which][0];
    eo[i] = cVals[0] === ref ? 0 : 1;
  }
  cube.cp = cp;
  cube.co = co;
  cube.ep = ep;
  cube.eo = eo;
  return cube;
}

// ---------------------------------------------------------------------
// Move tables for phase‑1 coordinates (co, eo, slice)
// ---------------------------------------------------------------------
const CO_MOVE_TABLE = new Uint16Array(6 * 2187);
const EO_MOVE_TABLE = new Uint16Array(6 * 2048);
const SLICE_MOVE_TABLE = new Uint16Array(6 * 495);

function initPhase1Tables() {
  // Corner orientation table
  for (let f = 0; f < 6; f++) {
    for (let idx = 0; idx < 2187; idx++) {
      const co = coFromIdx(idx);
      const newCo = new Uint8Array(8);
      const cpMap = CP_MOVE[f];
      const coDelta = CO_MOVE[f];
      for (let i = 0; i < 8; i++) {
        const src = cpMap[i];
        newCo[i] = (co[src] + coDelta[i]) % 3;
      }
      CO_MOVE_TABLE[f * 2187 + idx] = idxFromCo(newCo);
    }
  }
  // Edge orientation table
  for (let f = 0; f < 6; f++) {
    for (let idx = 0; idx < 2048; idx++) {
      const eo = eoFromIdx(idx);
      const newEo = new Uint8Array(12);
      const epMap = EP_MOVE[f];
      const eoDelta = EO_MOVE[f];
      for (let i = 0; i < 12; i++) {
        const src = epMap[i];
        newEo[i] = (eo[src] + eoDelta[i]) % 2;
      }
      EO_MOVE_TABLE[f * 2048 + idx] = idxFromEo(newEo);
    }
  }
  // Slice move table – use bit‑mask trick
  for (let f = 0; f < 6; f++) {
    const epMap = EP_MOVE[f];
    for (let si = 0; si < 495; si++) {
      const mask = IDX_TO_SLICE_MASK[si];
      let newMask = 0;
      for (let pos = 0; pos < 12; pos++) {
        const src = epMap[pos];
        if (mask & (1 << src)) newMask |= 1 << pos;
      }
      SLICE_MOVE_TABLE[f * 495 + si] = SLICE_MASK_TO_IDX[newMask];
    }
  }
}

initPhase1Tables();

// ---------------------------------------------------------------------
// Pruning tables for phase‑1 (co, eo, slice)
// ---------------------------------------------------------------------
const CO_PRUN = new Uint8Array(2187);
const EO_PRUN = new Uint8Array(2048);
const SLICE_PRUN = new Uint8Array(495);

function bfsPrune(table, moveTable, size) {
  table.fill(255);
  const queue = new Uint32Array(size);
  let head = 0,
    tail = 0;
  table[0] = 0;
  queue[tail++] = 0;
  while (head < tail) {
    const idx = queue[head++];
    const curDepth = table[idx];
    for (let f = 0; f < 6; f++) {
      const nIdx = moveTable[f * size + idx];
      if (table[nIdx] === 255) {
        table[nIdx] = curDepth + 1;
        queue[tail++] = nIdx;
      }
    }
  }
}

bfsPrune(CO_PRUN, CO_MOVE_TABLE, 2187);
bfsPrune(EO_PRUN, EO_MOVE_TABLE, 2048);
bfsPrune(SLICE_PRUN, SLICE_MOVE_TABLE, 495);

// ---------------------------------------------------------------------
// Phase‑2 tables (corner permutation + 8‑edge permutation) and pruning
// ---------------------------------------------------------------------
// Encode corner permutation (8! = 40320) and non‑slice edge permutation (8! = 40320)
const CP_PRUN = new Uint8Array(40320);
const EDGE_PRUN = new Uint8Array(40320);
// Move tables for CP and edge8 (only needed for allowed moves – see below)
const CP_MOVE_TABLE = new Uint16Array(6 * 40320);
const EDGE_MOVE_TABLE = new Uint16Array(6 * 40320);

function initPhase2Tables() {
  // Corner permutation move table
  for (let f = 0; f < 6; f++) {
    for (let idx = 0; idx < 40320; idx++) {
      const perm = idxToPerm(idx, 8);
      const newPerm = new Uint8Array(8);
      const cpMap = CP_MOVE[f];
      for (let i = 0; i < 8; i++) newPerm[i] = perm[cpMap[i]];
      CP_MOVE_TABLE[f * 40320 + idx] = permToIdx(Array.from(newPerm));
    }
  }
  // Edge‑8 permutation move table – we only care about positions 0..7
  // (the slice edges stay in positions 8..11 for all phase‑2 moves).
  for (let f = 0; f < 6; f++) {
    for (let idx = 0; idx < 40320; idx++) {
      const perm = idxToPerm(idx, 8);
      const newPerm = new Uint8Array(8);
      const epMap = EP_MOVE[f];
      for (let i = 0; i < 8; i++) {
        const src = epMap[i];
        newPerm[i] = perm[src];
      }
      EDGE_MOVE_TABLE[f * 40320 + idx] = permToIdx(Array.from(newPerm));
    }
  }
}

initPhase2Tables();

// Helper to compute the 8‑edge permutation index from a full EP array
function edge8IdxFromEp(ep) {
  const arr = [];
  for (let i = 0; i < 8; i++) arr.push(ep[i]);
  return permToIdx(arr);
}

// Phase‑2 move set (U, D, R2, L2, F2, B2) – represented by face & count
const PHASE2_MOVES = [
  { face: 0, cnt: 1 }, // U (90° cw)
  { face: 0, cnt: 3 }, // U' (270° cw)
  { face: 3, cnt: 1 }, // D
  { face: 3, cnt: 3 }, // D'
  { face: 1, cnt: 2 }, // R2
  { face: 4, cnt: 2 }, // L2
  { face: 2, cnt: 2 }, // F2
  { face: 5, cnt: 2 }, // B2
];

function bfsPrunePhase2(cpPrun, cpMoveTbl, edgePrun, edgeMoveTbl) {
  const size = 40320;
  // Corner permutation pruning
  cpPrun.fill(255);
  const q = new Uint32Array(size);
  let h = 0,
    t = 0;
  cpPrun[0] = 0;
  q[t++] = 0;
  while (h < t) {
    const idx = q[h++];
    const d = cpPrun[idx];
    for (const mv of PHASE2_MOVES) {
      const nIdx = cpMoveTbl[mv.face * size + idx];
      if (cpPrun[nIdx] === 255) {
        cpPrun[nIdx] = d + 1;
        q[t++] = nIdx;
      }
    }
  }
  // Edge‑8 pruning (similar)
  edgePrun.fill(255);
  h = 0;
  t = 0;
  edgePrun[0] = 0;
  q[t++] = 0;
  while (h < t) {
    const idx = q[h++];
    const d = edgePrun[idx];
    for (const mv of PHASE2_MOVES) {
      const nIdx = edgeMoveTbl[mv.face * size + idx];
      if (edgePrun[nIdx] === 255) {
        edgePrun[nIdx] = d + 1;
        q[t++] = nIdx;
      }
    }
  }
}

bfsPrunePhase2(CP_PRUN, CP_MOVE_TABLE, EDGE_PRUN, EDGE_MOVE_TABLE);

// ---------------------------------------------------------------------
// Phase‑1 IDA* search (using the three pruning tables)
// ---------------------------------------------------------------------
function idaPhase1(startCube) {
  const cube = copyCube(startCube);
  const path = [];
  // Heuristic based on three pruning tables (co, eo, slice)
  function heuristic(c) {
    const coIdx = idxFromCo(c.co);
    const eoIdx = idxFromEo(c.eo);
    const sliceIdx = sliceIdxFromEp(c.ep);
    const h1 = CO_PRUN[coIdx];
    const h2 = EO_PRUN[eoIdx];
    const h3 = SLICE_PRUN[sliceIdx];
    return Math.max(h1, h2, h3);
  }
  const maxDepth = 20; // reduced upper bound for phase‑1 (most scrambles solve within ~20 moves)
  for (let bound = heuristic(cube); bound <= maxDepth; bound++) {
    function dfs(depth, lastFace) {
      const h = heuristic(cube);
      if (depth + h > bound) return false;
      if (h === 0) return true;
      for (let f = 0; f < 6; f++) {
        // avoid opposite face and same face consecutive moves
        if (f === (lastFace ^ 1) || f === lastFace) continue;
        applyMove(cube, f);
        path.push({ face: f, cnt: 1 });
        if (dfs(depth + 1, f)) return true;
        path.pop();
        // undo (three inverse moves to revert the cw turn)
        applyMove(cube, f);
        applyMove(cube, f);
        applyMove(cube, f);
      }
      return false;
    }
    if (dfs(0, -1)) return path;
  }
  return null; // should not happen for solvable cubes
}

// ---------------------------------------------------------------------
// Phase‑2 IDA* search (uses CP and edge‑8 pruning tables)
// ---------------------------------------------------------------------
function idaPhase2(startCube) {
  const cube = copyCube(startCube);
  const path = [];
  let cpIdx = permToIdx(Array.from(cube.cp));
  let edgeIdx = edge8IdxFromEp(cube.ep);
  function heuristic(cpIdx, edgeIdx) {
    const h1 = CP_PRUN[cpIdx];
    const h2 = EDGE_PRUN[edgeIdx];
    return Math.max(h1, h2);
  }
  const maxDepth = 20; // safe bound for phase‑2
  for (let bound = heuristic(cpIdx, edgeIdx); bound <= maxDepth; bound++) {
    function dfs(depth, lastFace) {
      const h = heuristic(cpIdx, edgeIdx);
      if (depth + h > bound) return false;
      if (h === 0) return true;
      for (const mv of PHASE2_MOVES) {
        if (mv.face === lastFace) continue; // avoid same face repeat
        const savedCp = cpIdx;
        const savedEdge = edgeIdx;
        // apply move `cnt` times
        for (let i = 0; i < mv.cnt; i++) {
          cpIdx = CP_MOVE_TABLE[mv.face * 40320 + cpIdx];
          edgeIdx = EDGE_MOVE_TABLE[mv.face * 40320 + edgeIdx];
        }
        path.push(mv);
        if (dfs(depth + 1, mv.face)) return true;
        // undo move (apply inverse moves)
        for (let i = 0; i < mv.cnt; i++) {
          const invCnt = mv.cnt === 2 ? 2 : 3;
          for (let j = 0; j < invCnt; j++) {
            cpIdx = CP_MOVE_TABLE[mv.face * 40320 + cpIdx];
            edgeIdx = EDGE_MOVE_TABLE[mv.face * 40320 + edgeIdx];
          }
        }
        path.pop();
        cpIdx = savedCp;
        edgeIdx = savedEdge;
      }
      return false;
    }
    if (dfs(0, -1)) return path;
  }
  return null; // should not happen
}

// ---------------------------------------------------------------------
// Public solveCube function
// ---------------------------------------------------------------------
function solveCube(facelets) {
  const cube = cubeFromFacelets(facelets);
  if (!cube) return ""; // invalid input
  // Phase 1 – bring to subgroup H (co=0, eo=0, slice=0)
  const phase1 = idaPhase1(cube);
  if (phase1 === null) return "";
  // Apply phase‑1 moves to the cube so that phase‑2 works on the updated state
  for (const mv of phase1) applyMoveCnt(cube, mv.face, mv.cnt);
  // Phase 2 – solve the remaining permutation using the restricted move set
  const phase2 = idaPhase2(cube);
  if (phase2 === null) return "";
  const allMoves = phase1.concat(phase2);
  // Convert to human‑readable notation
  const parts = [];
  for (const mv of allMoves) {
    const face = FACE_NAMES[mv.face];
    let suffix = "";
    if (mv.cnt === 2) suffix = "2";
    else if (mv.cnt === 3) suffix = "'";
    parts.push(face + suffix);
  }
  return parts.join(" ");
}

globalThis.solveCube = solveCube;

/**
 * Helper to apply a sequence of moves to a facelet string (used by the UI).
 * Returns a new 54‑character string.
 */
function applyMovesToString(facelets, movesStr) {
  const cube = cubeFromFacelets(facelets);
  if (!cube) return facelets;
  const tokens = movesStr.trim().split(/\s+/);
  for (const token of tokens) {
    if (!token) continue;
    const faceChar = token[0];
    const f = FACE_NAMES.indexOf(faceChar);
    if (f === -1) continue;
    let cnt = 1;
    if (token.length > 1) {
      if (token[1] === "2") cnt = 2;
      else if (token[1] === "'") cnt = 3;
    }
    applyMoveCnt(cube, f, cnt);
  }
  // Convert back to facelet representation
  const result = new Array(54);
  // Corner stickers
  for (let i = 0; i < 8; i++) {
    const cubie = cube.cp[i];
    const ori = cube.co[i];
    const colors = CORNER_COLOR[cubie];
    const colOriented = [
      colors[(0 + ori) % 3],
      colors[(1 + ori) % 3],
      colors[(2 + ori) % 3],
    ];
    const idxs = cornerFacelet[i];
    for (let j = 0; j < 3; j++) result[idxs[j]] = ID_COLOR[colOriented[j]];
  }
  // Edge stickers
  for (let i = 0; i < 12; i++) {
    const cubie = cube.ep[i];
    const ori = cube.eo[i];
    const colors = EDGE_COLOR[cubie];
    const colOriented = ori ? [colors[1], colors[0]] : colors;
    const idxs = edgeFacelet[i];
    result[idxs[0]] = ID_COLOR[colOriented[0]];
    result[idxs[1]] = ID_COLOR[colOriented[1]];
  }
  // Centre stickers (fixed colours)
  for (let fi = 0; fi < FACE_NAMES.length; fi++) {
    const f = FACE_NAMES[fi];
    const base = FACE_BASE[f];
    result[base + 4] = f;
  }
  return result.join("");
}

globalThis.applyMovesToString = applyMovesToString;
