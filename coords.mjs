// Kociemba coordinates, move tables and pruning tables for the two-phase
// solver, written for this entry. All coordinates are defined here and only
// here, so the tables are self-consistent by construction.
//
// Coordinates (each a small integer, get/set are exact inverses):
//   twist  0..2186   corner orientations, co[0..6] base 3 (co[7] is forced)
//   flip   0..2047   edge orientations, eo[0..10] base 2 (eo[11] is forced)
//   slice  0..494    which 4 of the 12 edge positions hold the slice edges
//                    (FR, FL, BL, BR); slicePerm 0..23 their order there
//   frtobr 0..11879  slice*24 + slicePerm
//   corners6 0..20159 positions + order of corners URF..DLF (0..5)
//   edges6   0..20159 positions + order of edges UR..DF (0..5); only used
//                    for cubes in the phase-2 subgroup H, where those six
//                    edges sit in the eight U/D positions, so the value
//                    stays under 20160 there
//   edges3a 0..1319  positions + order of edges UR, UF, UL (0..2)
//   edges3b 0..1319  positions + order of edges UB, DR, DF (3..5)
//   merge  edges3a x edges3b -> edges6 (both under 336 in H, see below)
//
// In H the slice edges are in the slice and edges 0..5 are in the eight U/D
// positions, so edges3a and edges3b are under 336 there (C(8,3)*6), and the
// merge table is 336x336. Phase 2 moves never leave H, so the phase-2
// pruning tables can be built over (slicePerm, corners6, parity) and
// (slicePerm, edges6, parity) with the slice rank held at its H value.

import { BASIC, Cube } from './cube.mjs';

const Cnk = (n, k) => {
  if (n < k || k < 0) return 0;
  if (k > n / 2) k = n - k;
  let s = 1;
  for (let i = n, j = 1; i !== n - k; i--, j++) { s *= i; s /= j; }
  return s;
};
const factorial = (n) => { let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; };

/** Rank of a sorted k-combination (colex): sum of C(p_i, i+1). */
function combRank(pos) {
  let r = 0;
  for (let i = 0; i < pos.length; i++) r += Cnk(pos[i], i + 1);
  return r;
}
/** Inverse: the sorted k-combination of rank r drawn from 0..n-1. */
function combUnrank(r, k, n) {
  const pos = new Array(k);
  let hi = n;
  for (let i = k - 1; i >= 0; i--) {
    let p = hi - 1;
    while (Cnk(p, i + 1) > r) p--;
    pos[i] = p;
    r -= Cnk(p, i + 1);
    hi = p;
  }
  return pos;
}
/** Lehmer code of an ordering (a permutation of 0..k-1 given as the items in position order). */
function permRank(order) {
  const k = order.length;
  let r = 0;
  const used = new Array(k).fill(false);
  for (let j = 0; j < k; j++) {
    let smaller = 0;
    for (let v = 0; v < order[j]; v++) if (!used[v]) smaller++;
    r += smaller * factorial(k - 1 - j);
    used[order[j]] = true;
  }
  return r;
}
/** Inverse of permRank: the ordering of 0..k-1 with the given code. */
function permUnrank(r, k) {
  const items = Array.from({ length: k }, (_, i) => i);
  const order = new Array(k);
  for (let j = 0; j < k; j++) {
    const f = factorial(k - 1 - j);
    const q = (r / f) | 0;
    r -= q * f;
    order[j] = items.splice(q, 1)[0];
  }
  return order;
}

// ---------------------------------------------------------------- coordinates

export const N_TWIST = 2187;
export const N_FLIP = 2048;
export const N_SLICE = 495;
export const N_SLICE_PERM = 24;
export const N_FRTOBR = 11880;
export const N_CORNERS6 = 20160;
export const N_EDGES6 = 20160;
export const N_EDGES3 = 1320;
export const N_PARITY = 2;

function twistGet(cube) {
  let v = 0;
  for (let i = 0; i <= 6; i++) v = 3 * v + cube.co[i];
  return v;
}
function twistSet(cube, v) {
  let parity = 0;
  for (let i = 6; i >= 0; i--) { const o = v % 3; v = (v / 3) | 0; cube.co[i] = o; parity += o; }
  cube.co[7] = (3 - (parity % 3)) % 3;
  return cube;
}
function flipGet(cube) {
  let v = 0;
  for (let i = 0; i <= 10; i++) v = 2 * v + cube.eo[i];
  return v;
}
function flipSet(cube, v) {
  let parity = 0;
  for (let i = 10; i >= 0; i--) { const o = v % 2; v = (v / 2) | 0; cube.eo[i] = o; parity += o; }
  cube.eo[11] = (2 - (parity % 2)) % 2;
  return cube;
}

/**
 * A "positions + order" coordinate: the tracked cubies (ids lo..hi) among the
 * positions 0..slots-1. get reads the positions (sorted) and the order the
 * tracked ids appear in; set writes them back. Works on partial cubes too:
 * untracked positions hold -1 and are ignored. With `flipRank` the rank is
 * counted from the end, so the solved positions (the last ones) rank 0.
 */
function positionsOrderCoord(lo, hi, slots, isCorner, flipRank = false) {
  const k = hi - lo + 1;
  const name = isCorner ? 'cp' : 'ep';
  const maxRank = Cnk(slots, k) - 1;
  return {
    get(cube) {
      const perm = cube[name];
      const pos = [];
      const order = [];
      for (let j = 0; j < slots; j++) {
        if (perm[j] >= lo && perm[j] <= hi) { pos.push(j); order.push(perm[j] - lo); }
      }
      const rank = combRank(pos);
      return (flipRank ? maxRank - rank : rank) * factorial(k) + permRank(order);
    },
    set(cube, index) {
      const perm = cube[name];
      for (let j = 0; j < (isCorner ? 8 : 12); j++) perm[j] = -1;
      const b = index % factorial(k);
      const a = (index / factorial(k)) | 0;
      const pos = combUnrank(flipRank ? maxRank - a : a, k, slots);
      const order = permUnrank(b, k);
      for (let j = 0; j < k; j++) perm[pos[j]] = lo + order[j];
      return cube;
    },
  };
}

const frtobrCoord = positionsOrderCoord(8, 11, 12, false, true); // slice edges, rank from the end so solved ranks 0
const corners6Coord = positionsOrderCoord(0, 5, 8, true);   // corners URF..DLF
const edges6Coord = positionsOrderCoord(0, 5, 12, false);   // edges UR..DF
const edges3aCoord = positionsOrderCoord(0, 2, 12, false);  // edges UR, UF, UL
const edges3bCoord = positionsOrderCoord(3, 5, 12, false);  // edges UB, DR, DF

const cornerParity = (cube) => {
  let s = 0;
  for (let i = 7; i >= 1; i--) for (let j = i - 1; j >= 0; j--) if (cube.cp[j] > cube.cp[i]) s++;
  return s % 2;
};

// ---------------------------------------------------------------- tables

/** Phase 2's moves: U, U2, U', R2, F2, D, D2, D', L2, B2. */
export const MOVES2 = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16];
const IN_MOVES2 = new Uint8Array(18);
for (const m of MOVES2) IN_MOVES2[m] = 1;

/** Moves allowed after a move of face f: no face twice running, opposite faces only as U D, R L, F B. */
const NEXT1 = Array.from({ length: 7 }, (_, last) => {
  const out = [];
  for (let face = 0; face < 6; face++)
    if (last === 6 || (face !== last && face !== last - 3))
      for (let p = 0; p < 3; p++) out.push(face * 3 + p);
  return Int8Array.from(out);
});
const NEXT2 = Array.from({ length: 7 }, (_, last) =>
  Int8Array.from(MOVES2.filter((m) => last === 6 || (((m / 3) | 0) !== last && ((m / 3) | 0) !== last - 3))));

const PARITY_MOVE = [
  [1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1],
  [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0],
];

export const T = {};

function moveTable(isCorner, coord, size) {
  const table = new Int32Array(size * 18);
  const cube = new Cube();
  const apply = isCorner ? 'cornerMultiply' : 'edgeMultiply';
  for (let i = 0; i < size; i++) {
    coord.set(cube, i);
    for (let j = 0; j < 6; j++) {
      for (let k = 0; k < 3; k++) {
        cube[apply](BASIC[j]);
        table[i * 18 + j * 3 + k] = coord.get(cube);
      }
      cube[apply](BASIC[j]);
    }
  }
  return table;
}

function pruningTable(size, moves, next) {
  const table = new Uint8Array(size).fill(255);
  table[0] = 0;
  let done = 1;
  for (let depth = 0; done < size; depth++) {
    for (let i = 0; i < size; i++) {
      if (table[i] !== depth) continue;
      for (const m of moves) {
        const j = next(i, m);
        if (table[j] === 255) { table[j] = depth + 1; done++; }
      }
    }
  }
  return table;
}

export function initTables() {
  if (T.ready) return T;
  T.twist = moveTable(true, { get: twistGet, set: twistSet }, N_TWIST);
  T.flip = moveTable(false, { get: flipGet, set: flipSet }, N_FLIP);
  T.frtobr = moveTable(false, frtobrCoord, N_FRTOBR);
  T.corners6 = moveTable(true, corners6Coord, N_CORNERS6);
  T.edges6 = moveTable(false, edges6Coord, N_EDGES6);
  T.edges3a = moveTable(false, edges3aCoord, N_EDGES3);
  T.edges3b = moveTable(false, edges3bCoord, N_EDGES3);
  // merge: edges3a x edges3b -> edges6, valid in H where both are under 336.
  T.merge = new Int32Array(336 * 336);
  const a = new Cube();
  const b = new Cube();
  for (let x = 0; x < 336; x++) {
    for (let y = 0; y < 336; y++) {
      edges3aCoord.set(a, x);
      edges3bCoord.set(b, y);
      let v = 0;
      for (let i = 0; i < 8; i++) {
        if (a.ep[i] !== -1) {
          if (b.ep[i] !== -1) { v = -1; break; }
          b.ep[i] = a.ep[i];
        }
      }
      T.merge[x * 336 + y] = v === -1 ? -1 : edges6Coord.get(b);
    }
  }
  const all = Array.from({ length: 18 }, (_, m) => m);
  // Phase 1: distance to (twist 0, flip 0, slice in place), all 18 moves.
  T.sliceTwist = pruningTable(N_SLICE * N_TWIST, all, (i, m) => {
    const slice = i % N_SLICE;
    const twist = (i / N_SLICE) | 0;
    return T.twist[twist * 18 + m] * N_SLICE + ((T.frtobr[slice * 24 * 18 + m] / 24) | 0);
  });
  T.sliceFlip = pruningTable(N_SLICE * N_FLIP, all, (i, m) => {
    const slice = i % N_SLICE;
    const flip = (i / N_SLICE) | 0;
    return T.flip[flip * 18 + m] * N_SLICE + ((T.frtobr[slice * 24 * 18 + m] / 24) | 0);
  });
  // Phase 2: distance to solved inside H, phase-2 moves only. The slice rank
  // is fixed at its H value inside these tables; only the slice permutation
  // (0..23) is tracked. The perm transition is read off the frtobr move
  // table fed the H-rank coordinate (rank 0 = slice edges in positions
  // 8..11, the solved slots): phase-2 moves keep the rank, so the result's
  // perm part is the new perm.
  const H_SLICE = 0 * N_SLICE_PERM;
  const slicePermAfter = (slicePerm, m) => T.frtobr[(H_SLICE + slicePerm) * 18 + m] % N_SLICE_PERM;
  T.sliceCornersParity = pruningTable(N_SLICE_PERM * N_CORNERS6 * N_PARITY, MOVES2, (i, m) => {
    const parity = i % 2;
    const slice = ((i / 2) | 0) % N_SLICE_PERM;
    const c = (i / 2 / N_SLICE_PERM) | 0;
    return (T.corners6[c * 18 + m] * N_SLICE_PERM + slicePermAfter(slice, m)) * 2 + PARITY_MOVE[parity][m];
  });
  T.sliceEdgesParity = pruningTable(N_SLICE_PERM * N_EDGES6 * N_PARITY, MOVES2, (i, m) => {
    const parity = i % 2;
    const slice = ((i / 2) | 0) % N_SLICE_PERM;
    const c = (i / 2 / N_SLICE_PERM) | 0;
    return (T.edges6[c * 18 + m] * N_SLICE_PERM + slicePermAfter(slice, m)) * 2 + PARITY_MOVE[parity][m];
  });
  T.ready = true;
  return T;
}

/** The cube's coordinates, read off once per search. */
export function coordsOf(cube) {
  const frtobr = frtobrCoord.get(cube);
  return {
    flip: flipGet(cube),
    twist: twistGet(cube),
    frtobr,
    slice: (frtobr / 24) | 0,
    parity: cornerParity(cube),
    corners6: corners6Coord.get(cube),
    edges3a: edges3aCoord.get(cube),
    edges3b: edges3bCoord.get(cube),
  };
}

export { NEXT1, NEXT2, IN_MOVES2, PARITY_MOVE, cornerParity, frtobrCoord, corners6Coord, edges6Coord };
