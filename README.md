# RubiX-18 — a 3×3×3 Rubik's Cube solver

[![make.fun · rubiks-cube-solver-01-run-20261129](https://make.fun/badge/rubiks-cube-solver-01-run-20261129.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261129)
[![rank](https://make.fun/badge/rubiks-cube-solver-01-run-20261129/btwyn/rubiks-cube-solver-01/rank.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261129)
[![reward](https://make.fun/badge/rubiks-cube-solver-01-run-20261129/btwyn/rubiks-cube-solver-01/reward.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261129)

A 3×3×3 Rubik's Cube solver for make.fun's "Build the best Rubik's Cube
solver, 29 November 2026" bounty ($175). One program answers all ten
scrambled cubes of a set, as short as it can, in the half-turn metric.

Method: Herbert Kociemba's two-phase algorithm, implemented from scratch
in this repository (`cube.mjs` the cubie model, `coords.mjs` the
coordinates and pruning tables, `search.mjs` the iterative-deepening
search), run from three orientations of the cube — the U/D, F/B and R/L
phase-1 axes (`rotate.mjs`) — keeping the shortest solution found. The
search is budgeted purely by node counts, never by the clock, so two
executions write the same bytes: deterministic, no randomness, no model
calls, no network.

Practice set (the kit's ten 16–18-move scrambles), scored with the kit's
own checker: **706,888 of 1,000,000** — solutions of 16, 19, 16, 20, 17,
20, 20, 19, 20, 20 moves against pars of 14–16. The house baseline
(make.fun's two-phase 1.0.0, first solution ≤ 22 moves) scores 565,000
on the same set. Whole-set wall time about 26 seconds on one CPU, inside
the 60-second budget.

Run locally on the practice set:

```sh
mkdir -p out
MAKEFUN_INPUT_DIR=<kit>/practice/input MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` reads `cube.txt` (Kociemba's 54-letter facelet string) from each
instance directory and writes `solution.txt` (space-separated moves, e.g.
`U R2 F'`) for it. Node 22 runs `node main.ts` directly (plain
JavaScript, no dependencies, nothing installed).
