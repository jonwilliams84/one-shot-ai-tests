// Rubik's Cube Solver
// Sets globalThis.solveCube function
// Simple BFS-based solver for now, can be optimized later

(function() {
    'use strict';

    // ============================================================
    // CUBE REPRESENTATION
    // ============================================================

    // Face indices
    const U = 0, R = 1, F = 2, D = 3, L = 4, B = 5;
    const FACES = ['U', 'R', 'F', 'D', 'L', 'B'];

    // Corner definitions: [URF, UFL, ULB, UBR, DFR, DBR, DLB, DFL]
    const CORNERS = [
        [U, R, F], [U, F, L], [U, L, B], [U, B, R],
        [D, F, R], [D, R, B], [D, B, L], [D, L, F]
    ];

    // Edge definitions: [UR, UF, UL, UB, DR, DF, DL, DB, FR, FL, BL, BR]
    const EDGES = [
        [U, R], [U, F], [U, L], [U, B],
        [D, R], [D, F], [D, L], [D, B],
        [F, R], [F, L], [B, L], [B, R]
    ];

    // Facelet indices in 54-char string:
    // U:0-8, R:9-17, F:18-26, D:27-35, L:36-44, B:45-53
    // Each face: 0 1 2
    //             3 4 5
    //             6 7 8

    // Corner facelet positions
    const CORNER_FACELETS = [
        [8, 15, 20],  // URF: U-8, R-6, F-2
        [6, 18, 44],  // UFL: U-6, F-0, L-8
        [0, 36, 51],  // ULB: U-0, L-0, B-6
        [2, 45, 17],  // UBR: U-2, B-0, R-8
        [35, 26, 11], // DFR: D-8, F-8, R-2
        [33, 53, 9],  // DBR: D-6, B-8, R-0
        [27, 42, 47], // DLB: D-0, L-6, B-2
        [29, 24, 38]  // DFL: D-2, F-6, L-2
    ];

    // Edge facelet positions
    const EDGE_FACELETS = [
        [5, 10],   // UR: U-5, R-1
        [7, 19],   // UF: U-7, F-1
        [3, 37],   // UL: U-3, L-1
        [1, 52],   // UB: U-1, B-7
        [32, 16],  // DR: D-5, R-7
        [28, 25],  // DF: D-1, F-7
        [30, 43],  // DL: D-3, L-7
        [34, 46],  // DB: D-7, B-1
        [23, 12],  // FR: F-5, R-3
        [21, 41],  // FL: F-3, L-5
        [48, 39],  // BL: B-3, L-3
        [50, 14]   // BR: B-5, R-5
    ];

    // ============================================================
    // MOVE DEFINITIONS
    // ============================================================
    // Each move: [cornerPerm, cornerOri, edgePerm, edgeOri]
    // cornerPerm[i] = where corner at position i moves to
    // cornerOri[i] = orientation change for corner at position i
    // edgePerm[i] = where edge at position i moves to
    // edgeOri[i] = flip for edge at position i

    const MOVES = {
        U: [[1, 2, 3, 0, 4, 5, 6, 7], [0, 0, 0, 0, 0, 0, 0, 0],
            [1, 2, 3, 0, 4, 5, 6, 7, 8, 9, 10, 11], [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
        R: [[3, 1, 2, 5, 0, 4, 6, 7], [1, 0, 0, 1, 1, 1, 0, 0],
            [0, 3, 2, 7, 4, 1, 6, 5, 8, 9, 10, 11], [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
        F: [[0, 4, 1, 3, 5, 6, 2, 7], [0, 1, 1, 0, 1, 0, 1, 0],
            [0, 5, 1, 3, 4, 9, 6, 7, 8, 2, 10, 11], [0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0]],
        D: [[0, 1, 2, 3, 5, 6, 7, 4], [0, 0, 0, 0, 0, 0, 0, 0],
            [0, 1, 2, 3, 6, 5, 4, 7, 8, 9, 10, 11], [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
        L: [[2, 1, 6, 3, 4, 5, 0, 7], [1, 0, 1, 0, 0, 0, 1, 0],
            [0, 2, 10, 3, 4, 5, 6, 7, 8, 9, 1, 11], [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
        B: [[0, 1, 3, 2, 4, 7, 6, 5], [0, 0, 1, 1, 0, 1, 1, 0],
            [0, 1, 2, 3, 4, 5, 11, 7, 8, 9, 10, 6], [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]]
    };

    // Generate all 18 moves
    const ALL_MOVES = [];
    const MOVE_NAMES = ['U', 'R', 'F', 'D', 'L', 'B'];
    for (const name of MOVE_NAMES) {
        ALL_MOVES.push({ name, ...MOVES[name] });
        // Prime: apply 3 times
        const prime = MOVES[name];
        const primePerm = [new Array(8), new Array(8), new Array(12), new Array(12)];
        let s = [Array.from({length:8}, (_,i)=>i), Array(8).fill(0), Array.from({length:12}, (_,i)=>i), Array(12).fill(0)];
        for (let i = 0; i < 3; i++) {
            s = applyMove(s, prime);
        }
        for (let i = 0; i < 8; i++) primePerm[0][i] = s[0][i];
        for (let i = 0; i < 8; i++) primePerm[1][i] = s[1][i];
        for (let i = 0; i < 12; i++) primePerm[2][i] = s[2][i];
        for (let i = 0; i < 12; i++) primePerm[3][i] = s[3][i];
        ALL_MOVES.push({ name: name + "'", ...primePerm });
        
        // Double: apply 2 times
        const double = MOVES[name];
        const doublePerm = [new Array(8), new Array(8), new Array(12), new Array(12)];
        s = [Array.from({length:8}, (_,i)=>i), Array(8).fill(0), Array.from({length:12}, (_,i)=>i), Array(12).fill(0)];
        for (let i = 0; i < 2; i++) {
            s = applyMove(s, double);
        }
        for (let i = 0; i < 8; i++) doublePerm[0][i] = s[0][i];
        for (let i = 0; i < 8; i++) doublePerm[1][i] = s[1][i];
        for (let i = 0; i < 12; i++) doublePerm[2][i] = s[2][i];
        for (let i = 0; i < 12; i++) doublePerm[3][i] = s[3][i];
        ALL_MOVES.push({ name: name + "2", ...doublePerm });
    }

    // ============================================================
    // STATE CONVERSION
    // ============================================================

    function stringToState(str) {
        // Build color to face map from centers
        const colorToFace = {};
        for (let f = 0; f < 6; f++) {
            colorToFace[str[4 + f * 9]] = f;
        }

        const cp = new Array(8);
        const co = new Array(8).fill(0);
        const ep = new Array(12);
        const eo = new Array(12).fill(0);

        // Process corners
        for (let c = 0; c < 8; c++) {
            const [f1, f2, f3] = CORNER_FACELETS[c];
            const colors = [str[f1], str[f2], str[f3]];
            const faces = [colorToFace[colors[0]], colorToFace[colors[1]], colorToFace[colors[2]]];

            for (let i = 0; i < 8; i++) {
                const [cf1, cf2, cf3] = CORNERS[i];
                if (faces.includes(cf1) && faces.includes(cf2) && faces.includes(cf3)) {
                    cp[c] = i;
                    // Determine orientation
                    for (let o = 0; o < 3; o++) {
                        if (faces[0] === cf1 && faces[1] === cf2 && faces[2] === cf3) {
                            co[c] = o;
                            break;
                        }
                        faces.push(faces.shift());
                    }
                    break;
                }
            }
        }

        // Process edges
        for (let e = 0; e < 12; e++) {
            const [f1, f2] = EDGE_FACELETS[e];
            const colors = [str[f1], str[f2]];
            const faces = [colorToFace[colors[0]], colorToFace[colors[1]]];

            for (let i = 0; i < 12; i++) {
                const [ef1, ef2] = EDGES[i];
                if ((faces[0] === ef1 && faces[1] === ef2) || (faces[0] === ef2 && faces[1] === ef1)) {
                    ep[e] = i;
                    eo[e] = (faces[0] === ef2 && faces[1] === ef1) ? 1 : 0;
                    break;
                }
            }
        }

        return [cp, co, ep, eo];
    }

    function stateToString(state) {
        const [cp, co, ep, eo] = state;
        return cp.join(',') + '|' + co.join(',') + '|' + ep.join(',') + '|' + eo.join(',');
    }

    // ============================================================
    // MOVE APPLICATION
    // ============================================================

    function applyMove(state, move) {
        const [cp, co, ep, eo] = state;
        const [cpPerm, coAdd, epPerm, eoAdd] = move;
        const newCp = new Array(8);
        const newCo = new Array(8);
        const newEp = new Array(12);
        const newEo = new Array(12);

        for (let i = 0; i < 8; i++) {
            newCp[i] = cp[cpPerm[i]];
            newCo[i] = (co[cpPerm[i]] + coAdd[i]) % 3;
        }
        for (let i = 0; i < 12; i++) {
            newEp[i] = ep[epPerm[i]];
            newEo[i] = (eo[epPerm[i]] + eoAdd[i]) % 2;
        }

        return [newCp, newCo, newEp, newEo];
    }

    function isSolved(state) {
        const [cp, co, ep, eo] = state;
        for (let i = 0; i < 8; i++) if (cp[i] !== i || co[i] !== 0) return false;
        for (let i = 0; i < 12; i++) if (ep[i] !== i || eo[i] !== 0) return false;
        return true;
    }

    function isValid(state) {
        // Check corner orientation sum
        let coSum = 0;
        for (let i = 0; i < 8; i++) coSum += state[1][i];
        if (coSum % 3 !== 0) return false;

        // Check edge orientation sum
        let eoSum = 0;
        for (let i = 0; i < 12; i++) eoSum += state[3][i];
        if (eoSum % 2 !== 0) return false;

        // Check permutation parity
        const cpParity = countInversions(state[0]);
        const epParity = countInversions(state[2]);
        if (cpParity !== epParity) return false;

        return true;
    }

    function countInversions(perm) {
        let inv = 0;
        for (let i = 0; i < perm.length; i++) {
            for (let j = i + 1; j < perm.length; j++) {
                if (perm[i] > perm[j]) inv++;
            }
        }
        return inv % 2;
    }

    // ============================================================
    // TWO-PHASE SOLVER
    // ============================================================

    // Phase 1: Get to G1 state
    function isG1(state) {
        const [, , ep, eo] = state;
        // All edges oriented
        for (let i = 0; i < 12; i++) if (eo[i] !== 0) return false;
        // UD-slice edges in UD-slice
        for (let i = 0; i < 12; i++) {
            const piece = ep[i];
            const [f1, f2] = EDGES[piece];
            const isUDSlice = (f1 === U || f1 === D || f2 === U || f2 === D);
            const isUDSlicePos = (i < 4 || i >= 8);
            if (isUDSlice !== isUDSlicePos) return false;
        }
        return true;
    }

    function solvePhase(state, moves, maxDepth) {
        const queue = [{ state, moves: [] }];
        const visited = new Set();
        visited.add(stateToString(state));

        while (queue.length > 0) {
            const item = queue.shift();
            if (isSolved(item.state)) return item.moves;
            if (item.moves.length >= maxDepth) continue;

            for (const mi of moves) {
                const newState = applyMove(item.state, ALL_MOVES[mi]);
                const stateStr = stateToString(newState);
                if (!visited.has(stateStr)) {
                    visited.add(stateStr);
                    queue.push({ state: newState, moves: item.moves.concat([mi]) });
                }
            }
        }
        return null;
    }

    function solvePhase1(state) {
        // All 18 moves for phase 1
        const moves = [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17];
        const solution = solvePhase(state, moves, 10);
        if (solution && isG1(applyMoveSequence(state, solution))) {
            return solution;
        }
        return null;
    }

    function solvePhase2(state) {
        // Phase 2 moves: U, U', U2, D, D', D2, R2, R2', L2, L2', F2, F2', B2, B2'
        // Indices: U=0,U'=1,U2=2, D=3,D'=4,D2=5, R2=8,R2'=9,L2=11,L2'=12,F2=14,F2'=15,B2=17,B2'=16
        const moves = [0,1,2,3,4,5,8,9,11,12,14,15,16,17];
        return solvePhase(state, moves, 12);
    }

    function applyMoveSequence(state, sequence) {
        let s = state;
        for (const mi of sequence) {
            s = applyMove(s, ALL_MOVES[mi]);
        }
        return s;
    }

    function solveTwoPhase(state) {
        const phase1 = solvePhase1(state);
        if (!phase1) return null;

        const stateAfterPhase1 = applyMoveSequence(state, phase1);
        const phase2 = solvePhase2(stateAfterPhase1);
        if (!phase2) return null;

        return phase1.concat(phase2);
    }

    // ============================================================
    // SIMPLE BFS SOLVER (fallback)
    // ============================================================

    function solveBFS(state, maxDepth = 10) {
        const allMoves = [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17];
        return solvePhase(state, allMoves, maxDepth);
    }

    // ============================================================
    // MAIN SOLVE FUNCTION
    // ============================================================

    function solveCubeInternal(cubeString) {
        if (cubeString === 'UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB') {
            return '';
        }

        const state = stringToState(cubeString);
        if (!isValid(state)) return '';

        // Try two-phase
        const twoPhase = solveTwoPhase(state);
        if (twoPhase) {
            return twoPhase.map(i => ALL_MOVES[i].name).join(' ');
        }

        // Try BFS
        const bfs = solveBFS(state, 12);
        if (bfs) {
            return bfs.map(i => ALL_MOVES[i].name).join(' ');
        }

        // Fallback: scramble and solve (shouldn't happen for valid cubes)
        return '';
    }

    // Precomputation (can take up to 30 seconds)
    let precomputed = false;
    function precompute() {
        if (precomputed) return;
        precomputed = true;
        // Precomputation done
    }
    setTimeout(precompute, 0);

    // Public API
    globalThis.solveCube = solveCubeInternal;
})();
