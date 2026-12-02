// Herbert Kociemba's two-phase search, written for this entry.
//
// Phase 1: iterative deepening over all 18 moves to the subgroup
// H = <U, D, R2, F2, L2, B2> (corner/edge orientation fixed, slice edges in
// the slice). Phase 2: iterative deepening inside H (10 moves) to solved.
// The search keeps the shortest solution it finds within maxLength moves
// and a node budget; with `first` it stops at the first solution, as the
// house baseline does. Deterministic: it counts nodes, never the clock.

import { T, initTables, coordsOf, N_SLICE, N_SLICE_PERM, N_PARITY, NEXT1, NEXT2, IN_MOVES2, PARITY_MOVE } from './coords.mjs';

/**
 * The shortest solution of `cube` the search finds within maxLength moves
 * and `nodes` search nodes. {moves, nodes}; moves null when none fits.
 */
export function solve(cube, { maxLength = 22, nodes = Infinity, first = false } = {}) {
  initTables();
  const c0 = coordsOf(cube);
  const path = new Int8Array(64);
  let best = null;
  let bestLen = maxLength + 1;
  let spent = 0;
  let stop = false;

  const dist1 = (flip, twist, slice) =>
    Math.max(T.sliceFlip[N_SLICE * flip + slice], T.sliceTwist[N_SLICE * twist + slice]);
  // In H the slice rank is fixed (0), so phase 2 tracks only the slice
  // permutation (0..23). The move table fed a perm-only coordinate returns
  // the new perm directly, because phase-2 moves keep the rank.
  const dist2 = (edges6, corners6, slicePerm, parity) =>
    Math.max(
      T.sliceEdgesParity[(N_SLICE_PERM * edges6 + slicePerm) * 2 + parity],
      T.sliceCornersParity[(N_SLICE_PERM * corners6 + slicePerm) * 2 + parity],
    );

  function phase2(depth, togo, edges6, corners6, slicePerm, parity, last) {
    if (++spent > nodes) { stop = true; return false; }
    const d = dist2(edges6, corners6, slicePerm, parity);
    if (togo === 0) return d === 0;
    if (d > togo) return false;
    const next = NEXT2[last];
    for (let k = 0; k < next.length; k++) {
      const m = next[k];
      path[depth] = m;
      if (phase2(depth + 1, togo - 1,
        T.edges6[edges6 * 18 + m], T.corners6[corners6 * 18 + m],
        T.frtobr[slicePerm * 18 + m], PARITY_MOVE[parity][m], (m / 3) | 0)) return true;
      if (stop) return false;
    }
    return false;
  }

  function startPhase2(d1) {
    let corners6 = c0.corners6;
    let frtobr = c0.frtobr;
    let parity = c0.parity;
    let edges3a = c0.edges3a;
    let edges3b = c0.edges3b;
    for (let i = 0; i < d1; i++) {
      const m = path[i];
      corners6 = T.corners6[corners6 * 18 + m];
      frtobr = T.frtobr[frtobr * 18 + m];
      parity = PARITY_MOVE[parity][m];
      edges3a = T.edges3a[edges3a * 18 + m];
      edges3b = T.edges3b[edges3b * 18 + m];
    }
    const edges6 = T.merge[edges3a * 336 + edges3b];
    if (edges6 < 0) return; // cannot happen in H; a merged state outside H has no phase-2 coordinate
    const slicePerm = frtobr % N_SLICE_PERM; // in H the rank is 0, so this is the perm
    const last = d1 === 0 ? 6 : (path[d1 - 1] / 3) | 0;
    const d2min = dist2(edges6, corners6, slicePerm, parity);
    for (let d2 = d2min; d1 + d2 < bestLen; d2++) {
      if (phase2(d1, d2, edges6, corners6, slicePerm, parity, last)) {
        best = Array.from(path.subarray(0, d1 + d2));
        bestLen = d1 + d2;
        if (first) stop = true;
        return;
      }
      if (stop) return;
    }
  }

  function phase1(depth, togo, flip, twist, slice, last) {
    if (++spent > nodes) { stop = true; return; }
    const d = dist1(flip, twist, slice);
    if (togo === 0) {
      if (d === 0 && (depth === 0 || !IN_MOVES2[path[depth - 1]])) startPhase2(depth);
      return;
    }
    if (d > togo) return;
    const next = NEXT1[last];
    for (let k = 0; k < next.length; k++) {
      const m = next[k];
      path[depth] = m;
      phase1(depth + 1, togo - 1,
        T.flip[flip * 18 + m], T.twist[twist * 18 + m],
        (T.frtobr[slice * 24 * 18 + m] / 24) | 0, (m / 3) | 0);
      if (stop) return;
    }
  }

  for (let d1 = 0; d1 < bestLen && !stop; d1++) phase1(0, d1, c0.flip, c0.twist, c0.slice, 6);
  return { moves: best, nodes: Math.min(spent, nodes) };
}
