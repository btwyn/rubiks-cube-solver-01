// Whole-cube reorientation, written for this entry.
//
// The two-phase search is axis-bound: its phase 1 always works toward the
// U/D axis. The same cube seen from another side has a different phase-1
// subgroup, and often a shorter solution. Reorienting a cube means rotating
// it in space and renaming the colours so the centres are standard again;
// a solution of the reoriented cube maps back face by face.
//
// The rotation is built mechanically from 3D facelet coordinates, never
// from a hand table: each facelet has a position and a normal, a rotation
// moves both, and the facelet that lands on a slot is the one that was
// there. The face map (original face -> rotated face) gives the move
// mapping back: a move on the reoriented cube's face g is a move on the
// original cube's face phi^-1(g), where phi is the colour renaming.

import { FACES } from './cube.mjs';

// Position (x, y, z) and outward normal of facelet (face, row, col). Faces
// are read row by row as seen from outside, U up for the side faces, F at
// the bottom of U's picture and at the top of D's.
function faceletGeom(face, r, c) {
  switch (face) {
    case 'U': return { p: [c - 1, 1, r - 1], n: [0, 1, 0] };
    case 'R': return { p: [1, 1 - r, 1 - c], n: [1, 0, 0] };
    case 'F': return { p: [c - 1, 1 - r, 1], n: [0, 0, 1] };
    case 'D': return { p: [c - 1, -1, 1 - r], n: [0, -1, 0] };
    case 'L': return { p: [-1, 1 - r, c - 1], n: [-1, 0, 0] };
    case 'B': return { p: [1 - c, 1 - r, -1], n: [0, 0, -1] };
  }
}

const key = (v) => v.join(',');
const geomByKey = new Map();
for (let f = 0; f < 6; f++)
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 3; c++) {
      const g = faceletGeom(FACES[f], r, c);
      geomByKey.set(key(g.p) + '|' + key(g.n), f * 9 + r * 3 + c);
    }

// Right-hand-rule quarter turns about each axis.
const ROT = {
  x: ([x, y, z]) => [x, -z, y],
  y: ([x, y, z]) => [z, y, -x],
  z: ([x, y, z]) => [-y, x, z],
};

/** The facelet string of the cube rotated `k` quarter turns about `axis`. */
export function rotateFacelets(s, axis, k = 1) {
  const out = new Array(54);
  for (let f = 0; f < 6; f++)
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 3; c++) {
        const g = faceletGeom(FACES[f], r, c);
        let p = g.p, n = g.n;
        for (let i = 0; i < k; i++) { p = ROT[axis](p); n = ROT[axis](n); }
        out[f * 9 + r * 3 + c] = s[geomByKey.get(key(p) + '|' + key(n))];
      }
  return out.join('');
}

const NORMALS = { U: [0, 1, 0], R: [1, 0, 0], F: [0, 0, 1], D: [0, -1, 0], L: [-1, 0, 0], B: [0, 0, -1] };
const BY_NORMAL = {};
for (const [f, n] of Object.entries(NORMALS)) BY_NORMAL[key(n)] = f;

/** Original face -> rotated face, for the same rotation. */
function faceRotMap(axis, k = 1) {
  const map = {};
  for (const [f, n] of Object.entries(NORMALS)) {
    let v = n;
    for (let i = 0; i < k; i++) v = ROT[axis](v);
    map[f] = BY_NORMAL[key(v)];
  }
  return map;
}

const invMap = (m) => { const o = {}; for (const [a, b] of Object.entries(m)) o[b] = a; return o; };

/**
 * The cube `s` reoriented by the rotation, with colours renamed so the
 * centres are standard again. Returns {oriented, back}: `oriented` is the
 * reoriented facelet string, and `back` maps a move face on the reoriented
 * cube back to the face on the original cube.
 */
export function reorient(s, axis, k = 1) {
  const sr = rotateFacelets(s, axis, k);
  const phi = {}; // centre letter -> position face
  for (let f = 0; f < 6; f++) phi[sr[9 * f + 4]] = FACES[f];
  const oriented = [...sr].map((ch) => phi[ch]).join('');
  // The renaming phi and the face rotation agree on the move mapping: a
  // move on the reoriented face g is a move on the original face phi^-1(g).
  return { oriented, back: invMap(phi) };
}

/** Maps moves solved on a reoriented cube back to the original cube. */
export function mapMovesBack(moves, back) {
  return moves.map((m) => back[m[0]] + m.slice(1));
}

export { faceRotMap };
