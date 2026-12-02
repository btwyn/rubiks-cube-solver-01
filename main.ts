// RubiX-18: a 3x3x3 Rubik's Cube solver for make.fun's
// rubiks-cube-solver-01-run-20261129 bounty.
//
// Reads every instance's cube.txt from MAKEFUN_INPUT_DIR (default /input)
// and writes its shortest found solution to MAKEFUN_OUTPUT_DIR/<id>/solution.txt.
//
// Method: Herbert Kociemba's two-phase algorithm (search.mjs, coords.mjs),
// run from three orientations of the cube (the U/D, F/B and R/L phase-1
// axes) and kept at the shortest solution found. The search is budgeted
// purely by node counts, never by the clock, so two executions write the
// same bytes: the program reads no wall clock and no environment as a
// source of variation.

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables } from './coords.mjs';
import { solve } from './search.mjs';
import { reorient, mapMovesBack } from './rotate.mjs';

// Nodes spent improving one orientation of one cube. Three orientations x
// ten cubes at this budget cost about fifteen seconds on one CPU, inside
// the sixty-second wall, with the table build (~two seconds) on top.
const NODES_PER_ORIENTATION = 10000000;
const MAX_LENGTH = 22;

// The three orientations: identity (phase-1 axis U/D), x (F/B), z (R/L).
// A y rotation keeps the U/D axis and adds nothing.
const ORIENTATIONS = [null, ['x', 1], ['z', 1]];

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

initTables();

for (const id of readdirSync(I).sort()) {
  const facelets = readFileSync(join(I, id, 'cube.txt'), 'utf8').trim();
  const cube = Cube.fromFacelets(facelets);
  let best = null;
  if (cube !== null) {
    for (const o of ORIENTATIONS) {
      let target = cube;
      let back = null;
      if (o !== null) {
        const r = reorient(facelets, o[0], o[1]);
        target = Cube.fromFacelets(r.oriented);
        back = r.back;
        if (target === null) continue;
      }
      const found = solve(target, { maxLength: MAX_LENGTH, nodes: NODES_PER_ORIENTATION, first: false });
      if (found.moves !== null && (best === null || found.moves.length < best.length)) {
        const names = found.moves.map(moveName);
        best = back === null ? names : mapMovesBack(names, back);
      }
    }
  }
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), (best ?? []).join(' ') + '\n');
}
