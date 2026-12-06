// Entry for rubiks-cube-solver-01: a two-phase solver (twophase.ts) run
// over several views of each cube, with a fixed work budget counted in
// search nodes so two executions are byte-identical.
//
// Strategy:
//   Pass A - every cube, identity view, 6M nodes, tighten from 22 down.
//   Pass B - worst cubes first: each cube still above 17 is searched
//            again in every distinct two-phase view - the identity view
//            with a full 25M-node budget, its inverse, and for each of
//            the two other phase-1 axes (F as the up face, R as the up
//            face) both the rotated cube and its inverse - 25M nodes
//            per view, only looking for strictly shorter solutions.
//            Rotations about one phase-1 axis are near-equivalent as
//            searches, so one rotation per axis is enough; the inverse
//            of a view is a genuinely different search.
//   Phase 1 is capped at depth 12 inside solveCube (its coset diameter),
//   which bounds every view's work: a view either exhausts its depth-12
//   tree or spends its 25M nodes, never more. A global node cap bounds
//   pass B as a whole, so the total work stays bounded whatever the set
//   looks like. No clock is ever read.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, FACES, moveName } from './cubie.ts';
import { initTables, solveCube } from './twophase.ts';

// Work budgets, in search nodes.
const NODES_PASS_A = 6_000_000;
const NODES_PASS_B = 25_000_000;
const NODES_EXTRA_CAP = 320_000_000;
const TARGET_STOP = 17; // pass B starts no new view at or below this

// ---------------------------------------------------------------- rotations

// Facelet geometry in Kociemba order. A facelet's position is the cubie
// corner it sits on; its normal is the face it belongs to.
const NORMALS = [
  [0, 1, 0],
  [1, 0, 0],
  [0, 0, 1],
  [0, -1, 0],
  [-1, 0, 0],
  [0, 0, -1],
];
function faceletPosition(face, i) {
  const r = (i / 3) | 0;
  const c = i % 3;
  switch (face) {
    case 0:
      return [c - 1, 1, r - 1]; // U: row 0 is the back edge
    case 1:
      return [1, 1 - r, 1 - c]; // R: column 0 is the front edge
    case 2:
      return [c - 1, 1 - r, 1]; // F
    case 3:
      return [c - 1, -1, 1 - r]; // D: row 0 is the front edge
    case 4:
      return [-1, 1 - r, c - 1]; // L: column 0 is the back edge
    default:
      return [1 - c, 1 - r, -1]; // B: column 0 is the right edge
  }
}
const FACELET_INDEX = new Map();
for (let f = 0; f < 6; f++) {
  for (let i = 0; i < 9; i++) {
    FACELET_INDEX.set([...faceletPosition(f, i), ...NORMALS[f]].join(','), f * 9 + i);
  }
}
const applyMatrix = (m, v) => m.map((row) => row[0] * v[0] + row[1] * v[1] + row[2] * v[2]);

// One representative whole-cube rotation per phase-1 axis: which face is
// brought to the top. Rotations about the same axis are near-equivalent,
// so one per axis is enough.
const AXIS_ROTATIONS = [
  {
    name: 'UD',
    matrix: [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ],
  },
  {
    name: 'FB',
    // Turn about the x axis so F becomes U.
    matrix: [
      [1, 0, 0],
      [0, 0, 1],
      [0, -1, 0],
    ],
  },
  {
    name: 'RL',
    // Turn about the z axis so R becomes U.
    matrix: [
      [0, -1, 0],
      [1, 0, 0],
      [0, 0, 1],
    ],
  },
];

function buildView(matrix) {
  const perm = new Array(54);
  const faceMap = new Array(6);
  for (let f = 0; f < 6; f++) {
    const newNormal = applyMatrix(matrix, NORMALS[f]);
    for (let nf = 0; nf < 6; nf++) {
      if (NORMALS[nf].join() === newNormal.join()) faceMap[f] = nf;
    }
    for (let i = 0; i < 9; i++) {
      const newPos = applyMatrix(matrix, faceletPosition(f, i));
      perm[f * 9 + i] = FACELET_INDEX.get([...newPos, ...newNormal].join(','));
    }
  }
  // inv[newFace] = oldFace: a move on the rotated cube's face g was a
  // move on the original cube's face inv[g].
  const inv = new Array(6);
  for (let f = 0; f < 6; f++) inv[faceMap[f]] = f;
  return { perm, faceMap, inv };
}
const VIEWS = AXIS_ROTATIONS.map((r) => ({ name: r.name, ...buildView(r.matrix) }));

// Rotate a facelet string by a whole-cube rotation, then rename the
// colours so the centres match their face names again: a sticker whose
// colour belonged to old face f now sits where face faceMap[f]'s centre
// is, so its letter becomes faceMap[f]. Without the rename the rotated
// string names no cube at all.
function rotateFacelets(s, view) {
  const moved = new Array(54);
  for (let i = 0; i < 54; i++) moved[view.perm[i]] = s[i];
  return moved.map((ch) => FACES[view.faceMap[FACES.indexOf(ch)]]).join('');
}

// Map a move list found on the rotated cube back to the original cube.
function unmapMoves(moves, view) {
  return moves.map((m) => view.inv[(m / 3) | 0] * 3 + (m % 3));
}

// Combine adjacent turns of the same face (U U -> U2, U U' -> nothing,
// and so on through the stack, so chains collapse fully).
function mergeMoves(moves) {
  const powerOf = (p) => [1, 2, 3][p];
  const stack = [];
  for (const m of moves) {
    const face = (m / 3) | 0;
    const quarters = powerOf(m % 3);
    if (stack.length && ((stack[stack.length - 1] / 3) | 0) === face) {
      const prev = powerOf(stack.pop() % 3);
      const total = (prev + quarters) % 4;
      if (total) stack.push(face * 3 + [1, 2, 3].indexOf(total));
    } else {
      stack.push(m);
    }
  }
  return stack;
}

// The reverse-inverse of a move list: the list that undoes it.
function reverseInverse(moves) {
  const invPower = [2, 1, 0];
  return moves
    .slice()
    .reverse()
    .map((m) => ((m / 3) | 0) * 3 + invPower[m % 3]);
}

// ---------------------------------------------------------------- main

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

initTables();
// Worst cubes first in passes B/C: solve the easy ones cheaply, then
// spend the work budget where it can still shorten something. Pass A
// runs in input order so the result does not depend on the ordering.
const ids = readdirSync(I).sort();
const faceletsById = new Map();
for (const id of ids) {
  faceletsById.set(id, readFileSync(join(I, id, 'cube.txt'), 'utf8').trim());
}

// Pass A for every cube first (cheap), then B/C per cube worst-first.
const results = new Map();
for (const id of ids) {
  const cube = Cube.fromFacelets(faceletsById.get(id));
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);
  const { moves, nodes } = solveCube(cube, { maxLength: 22, nodes: NODES_PASS_A, first: false });
  results.set(id, { moves: moves ? mergeMoves(moves) : null, nodes });
}
const order = [...ids].sort((a, b) => {
  const la = results.get(a).moves?.length ?? 99;
  const lb = results.get(b).moves?.length ?? 99;
  return lb - la;
});
let extraSpent = 0;
for (const id of order) {
  const facelets = faceletsById.get(id);
  const cube = Cube.fromFacelets(facelets);
  const entry = results.get(id);
  if (!entry.moves) {
    // Safety net only: pass A solves every valid cube in practice. The
    // depth cap is lifted here so this fallback keeps the original
    // solver's reach whatever the set holds.
    const r = solveCube(cube, { maxLength: 22, nodes: 50_000_000, first: true, d1max: 99 });
    entry.moves = r.moves ? mergeMoves(r.moves) : null;
    entry.nodes += r.nodes;
    continue;
  }
  const consider = (candidate) => {
    if (candidate && candidate.length < entry.moves.length) entry.moves = candidate;
  };
  // One pass-B view: solve `viewCube` looking only for a solution
  // shorter than the current best, then map a found solution back to
  // the original cube's moves (`back` does that mapping).
  const tryView = (viewCube, back) => {
    if (entry.moves.length <= TARGET_STOP) return;
    if (extraSpent > NODES_EXTRA_CAP) return;
    const r = solveCube(viewCube, { maxLength: entry.moves.length - 1, nodes: NODES_PASS_B, first: false });
    extraSpent += r.nodes;
    entry.nodes += r.nodes;
    if (r.moves) consider(back(r.moves));
  };
  // Identity view with a full budget (pass A only had 6M nodes), then
  // its inverse, then each other axis and its inverse.
  tryView(cube, (moves) => mergeMoves(moves));
  tryView(cube.inverted(), (moves) => mergeMoves(reverseInverse(moves)));
  for (const view of VIEWS.slice(1)) {
    const rcube = Cube.fromFacelets(rotateFacelets(facelets, view));
    if (rcube === null) continue;
    tryView(rcube, (moves) => mergeMoves(unmapMoves(moves, view)));
    tryView(rcube.inverted(), (moves) => mergeMoves(unmapMoves(reverseInverse(moves), view)));
  }
}

for (const id of ids) {
  const entry = results.get(id);
  const moves = entry.moves ?? [];
  // Safety net: never ship a solution that does not solve the cube.
  const check = Cube.fromFacelets(faceletsById.get(id));
  check.applyMoves(moves);
  const text = check.solved() ? moves.map(moveName).join(' ') + '\n' : '\n';
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), text);
}
