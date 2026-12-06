// Cube model for rubiks-cube-solver-01, written for this entry.
// A cube is kept as cubies: corner permutation + orientation (cp, co) and
// edge permutation + orientation (ep, eo). Facelet strings use Kociemba's
// order: faces U, R, F, D, L, B, nine facelets each, read row by row as the
// face is seen from outside, U up for the side faces, F at the bottom of
// U's picture and at the top of D's. A solved cube is therefore
// U*9 R*9 F*9 D*9 L*9 B*9. A move is a face letter, optionally followed by
// 2 (half turn) or ' (counter-clockwise quarter); each counts one move.

export const FACES = 'URFDLB';

// Corner slots, in the order used by the permutation tables below.
const CORNER_SLOTS = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
const EDGE_SLOTS = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];

// Facelet index (0..53) of each cubie's stickers, slot-major, in the order
// the slot's colour letters are listed. E.g. corner URF shows its U sticker
// at facelet 9 of U (index 8), its R sticker at facelet 1 of R (index 9)
// and its F sticker at facelet 3 of F (index 20).
const facelet = (face, n) => FACES.indexOf(face) * 9 + (n - 1);
const CORNER_FACELETS = [
  [facelet('U', 9), facelet('R', 1), facelet('F', 3)],
  [facelet('U', 7), facelet('F', 1), facelet('L', 3)],
  [facelet('U', 1), facelet('L', 1), facelet('B', 3)],
  [facelet('U', 3), facelet('B', 1), facelet('R', 3)],
  [facelet('D', 3), facelet('F', 9), facelet('R', 7)],
  [facelet('D', 1), facelet('L', 9), facelet('F', 7)],
  [facelet('D', 7), facelet('B', 9), facelet('L', 7)],
  [facelet('D', 9), facelet('R', 9), facelet('B', 7)],
];
const EDGE_FACELETS = [
  [facelet('U', 6), facelet('R', 2)],
  [facelet('U', 8), facelet('F', 2)],
  [facelet('U', 4), facelet('L', 2)],
  [facelet('U', 2), facelet('B', 2)],
  [facelet('D', 6), facelet('R', 8)],
  [facelet('D', 2), facelet('F', 8)],
  [facelet('D', 4), facelet('L', 8)],
  [facelet('D', 8), facelet('B', 8)],
  [facelet('F', 6), facelet('R', 4)],
  [facelet('F', 4), facelet('L', 6)],
  [facelet('B', 6), facelet('L', 4)],
  [facelet('B', 4), facelet('R', 6)],
];

// One clockwise quarter turn of each face, as a permutation of the cubies
// that occupy the slots plus the orientation change it causes. Written
// with cubie names so each row can be checked against a physical cube:
// e.g. a U turn cycles URF->UBR->ULB->UFL (slot 0 takes the cubie that
// was in slot 3, and so on) and twists no corner.
const nameToCorner = (s) => CORNER_SLOTS.indexOf(s);
const nameToEdge = (s) => EDGE_SLOTS.indexOf(s);
const QUARTER_TURNS = [
  {
    // U
    cp: ['UBR', 'URF', 'UFL', 'ULB', 'DFR', 'DLF', 'DBL', 'DRB'].map(nameToCorner),
    co: [0, 0, 0, 0, 0, 0, 0, 0],
    ep: ['UB', 'UR', 'UF', 'UL', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'].map(nameToEdge),
    eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  {
    // R
    cp: ['DFR', 'UFL', 'ULB', 'URF', 'DRB', 'DLF', 'DBL', 'UBR'].map(nameToCorner),
    co: [2, 0, 0, 1, 1, 0, 0, 2],
    ep: ['FR', 'UF', 'UL', 'UB', 'BR', 'DF', 'DL', 'DB', 'DR', 'FL', 'BL', 'UR'].map(nameToEdge),
    eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  {
    // F
    cp: ['UFL', 'DLF', 'ULB', 'UBR', 'URF', 'DFR', 'DBL', 'DRB'].map(nameToCorner),
    co: [1, 2, 0, 0, 2, 1, 0, 0],
    ep: ['UR', 'FL', 'UL', 'UB', 'DR', 'FR', 'DL', 'DB', 'UF', 'DF', 'BL', 'BR'].map(nameToEdge),
    eo: [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0],
  },
  {
    // D
    cp: ['URF', 'UFL', 'ULB', 'UBR', 'DLF', 'DBL', 'DRB', 'DFR'].map(nameToCorner),
    co: [0, 0, 0, 0, 0, 0, 0, 0],
    ep: ['UR', 'UF', 'UL', 'UB', 'DF', 'DL', 'DB', 'DR', 'FR', 'FL', 'BL', 'BR'].map(nameToEdge),
    eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  {
    // L
    cp: ['URF', 'ULB', 'DBL', 'UBR', 'DFR', 'UFL', 'DLF', 'DRB'].map(nameToCorner),
    co: [0, 1, 2, 0, 0, 2, 1, 0],
    ep: ['UR', 'UF', 'BL', 'UB', 'DR', 'DF', 'FL', 'DB', 'FR', 'UL', 'DL', 'BR'].map(nameToEdge),
    eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  {
    // B
    cp: ['URF', 'UFL', 'UBR', 'DRB', 'DFR', 'DLF', 'ULB', 'DBL'].map(nameToCorner),
    co: [0, 0, 1, 2, 0, 0, 2, 1],
    ep: ['UR', 'UF', 'UL', 'BR', 'DR', 'DF', 'DL', 'BL', 'FR', 'FL', 'UB', 'DB'].map(nameToEdge),
    eo: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1],
  },
];

// Move numbers: face * 3 + power, power 0 = quarter clockwise, 1 = half,
// 2 = quarter counter-clockwise.
export const moveName = (m) => FACES[(m / 3) | 0] + ['', '2', "'"][m % 3];

export function parseMoves(text) {
  const out = [];
  for (const tok of text.split(/\s+/)) {
    if (tok === '') continue;
    const m = /^([URFDLB])([2']?)$/.exec(tok);
    if (m === null) return null;
    out.push(FACES.indexOf(m[1]) * 3 + (m[2] === '' ? 0 : m[2] === '2' ? 1 : 2));
  }
  return out;
}

export class Cube {
  constructor(src) {
    this.cp = src ? src.cp.slice() : [0, 1, 2, 3, 4, 5, 6, 7];
    this.co = src ? src.co.slice() : [0, 0, 0, 0, 0, 0, 0, 0];
    this.ep = src ? src.ep.slice() : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    this.eo = src ? src.eo.slice() : [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  }

  clone() {
    return new Cube(this);
  }

  multiplyCorners(t) {
    const cp = new Array(8);
    const co = new Array(8);
    for (let slot = 0; slot < 8; slot++) {
      const from = t.cp[slot];
      cp[slot] = this.cp[from];
      co[slot] = (this.co[from] + t.co[slot]) % 3;
    }
    this.cp = cp;
    this.co = co;
  }

  multiplyEdges(t) {
    const ep = new Array(12);
    const eo = new Array(12);
    for (let slot = 0; slot < 12; slot++) {
      const from = t.ep[slot];
      ep[slot] = this.ep[from];
      eo[slot] = (this.eo[from] + t.eo[slot]) % 2;
    }
    this.ep = ep;
    this.eo = eo;
  }

  // Apply one move number (a face turn repeated power+1 times).
  turn(m) {
    const t = QUARTER_TURNS[(m / 3) | 0];
    for (let k = 0; k <= m % 3; k++) {
      this.multiplyCorners(t);
      this.multiplyEdges(t);
    }
    return this;
  }

  applyMoves(moves) {
    for (const m of moves) this.turn(m);
    return this;
  }

  solved() {
    for (let i = 0; i < 8; i++) if (this.cp[i] !== i || this.co[i] !== 0) return false;
    for (let i = 0; i < 12; i++) if (this.ep[i] !== i || this.eo[i] !== 0) return false;
    return true;
  }

  // The cube that undoes this one: if moves M solve this cube
  // (this * M = solved), then the reverse-inverse of M solves the inverse
  // cube, and vice versa. Corner orientation flips sign; edge orientation
  // is its own inverse.
  inverted() {
    const inv = new Cube();
    for (let slot = 0; slot < 8; slot++) {
      inv.cp[this.cp[slot]] = slot;
      inv.co[this.cp[slot]] = (3 - this.co[slot]) % 3;
    }
    for (let slot = 0; slot < 12; slot++) {
      inv.ep[this.ep[slot]] = slot;
      inv.eo[this.ep[slot]] = this.eo[slot];
    }
    return inv;
  }

  toFacelets() {
    const out = new Array(54);
    for (let i = 0; i < 6; i++) out[9 * i + 4] = FACES[i];
    for (let slot = 0; slot < 8; slot++) {
      for (let n = 0; n < 3; n++) {
        out[CORNER_FACELETS[slot][(n + this.co[slot]) % 3]] = CORNER_SLOTS[this.cp[slot]][n];
      }
    }
    for (let slot = 0; slot < 12; slot++) {
      for (let n = 0; n < 2; n++) {
        out[EDGE_FACELETS[slot][(n + this.eo[slot]) % 2]] = EDGE_SLOTS[this.ep[slot]][n];
      }
    }
    return out.join('');
  }

  // The cube a facelet string names, or null when no cube can have it
  // (wrong length/letters, centres not matching their faces, a cubie
  // repeated or missing, or the string not round-tripping).
  static fromFacelets(s) {
    if (typeof s !== 'string' || !/^[URFDLB]{54}$/.test(s)) return null;
    for (let i = 0; i < 6; i++) if (s[9 * i + 4] !== FACES[i]) return null;
    const c = new Cube();
    const seenCorners = new Set();
    for (let slot = 0; slot < 8; slot++) {
      // A corner's orientation is read off the sticker that carries a
      // U or D colour (every corner has exactly one).
      let ori = 0;
      while (ori < 3 && s[CORNER_FACELETS[slot][ori]] !== 'U' && s[CORNER_FACELETS[slot][ori]] !== 'D') ori++;
      if (ori === 3) return null;
      const first = s[CORNER_FACELETS[slot][ori]];
      const second = s[CORNER_FACELETS[slot][(ori + 1) % 3]];
      const third = s[CORNER_FACELETS[slot][(ori + 2) % 3]];
      const which = CORNER_SLOTS.findIndex((cc) => cc[0] === first && cc[1] === second && cc[2] === third);
      if (which < 0 || seenCorners.has(which)) return null;
      seenCorners.add(which);
      c.cp[slot] = which;
      c.co[slot] = ori;
    }
    const seenEdges = new Set();
    for (let slot = 0; slot < 12; slot++) {
      const a = s[EDGE_FACELETS[slot][0]];
      const b = s[EDGE_FACELETS[slot][1]];
      let which = EDGE_SLOTS.findIndex((ec) => ec[0] === a && ec[1] === b);
      let ori = 0;
      if (which < 0) {
        which = EDGE_SLOTS.findIndex((ec) => ec[0] === b && ec[1] === a);
        ori = 1;
      }
      if (which < 0 || seenEdges.has(which)) return null;
      seenEdges.add(which);
      c.ep[slot] = which;
      c.eo[slot] = ori;
    }
    if (c.toFacelets() !== s) return null;
    return c;
  }
}

// Expose the quarter turns for the coordinate tables.
export const QUARTER_TURNS_EXPORT = QUARTER_TURNS;
