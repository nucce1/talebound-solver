// Tetromino shapes as [row, col]. Pieces rotate but never flip in the game, so L/J and S/Z are separate pieces.
export const PIECES = {
  T: { name: 'T', cells: [[0, 0], [0, 1], [0, 2], [1, 1]] },
  O: { name: 'Square', cells: [[0, 0], [0, 1], [1, 0], [1, 1]] },
  L: { name: 'L', cells: [[0, 0], [1, 0], [2, 0], [2, 1]] },
  J: { name: 'Backwards L', cells: [[0, 1], [1, 1], [2, 0], [2, 1]] },
  S: { name: 'S', cells: [[0, 1], [0, 2], [1, 0], [1, 1]] },
  Z: { name: 'Reverse S', cells: [[0, 0], [0, 1], [1, 1], [1, 2]] },
  I: { name: 'Line', cells: [[0, 0], [1, 0], [2, 0], [3, 0]] },
};

export const normalize = cells => {
  const r0 = Math.min(...cells.map(p => p[0])), c0 = Math.min(...cells.map(p => p[1]));
  return cells.map(([r, c]) => [r - r0, c - c0]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
};

export function rotations(cells) {
  const out = [], seen = new Set();
  for (let i = 0; i < 4; i++) {
    cells = normalize(cells.map(([r, c]) => [c, -r]));
    const key = cells.join(';');
    if (!seen.has(key)) seen.add(key), out.push(cells);
  }
  return out;
}

// grid: boolean[rows][cols] of squares to fill. counts: { T: 4, O: 1, ... }.
// Returns { status: 'solved', placements } | { status: 'invalid', message } | { status: 'none' } | { status: 'timeout' }.
export function solve(grid, counts, timeLimit = 5000) {
  const rows = grid.length, cols = grid[0].length, N = rows * cols;
  const types = Object.keys(PIECES).filter(t => counts[t] > 0);
  const left = types.map(t => counts[t]);
  const pieces = left.reduce((a, b) => a + b, 0);
  const free = new Uint8Array(N);
  let area = 0, balance = 0;
  grid.forEach((row, r) => row.forEach((on, c) => {
    if (on) free[r * cols + c] = 1, area++, balance += (r + c) % 2 ? -1 : 1;
  }));
  if (!area) return { status: 'invalid', message: 'Paint the board first.' };
  if (area !== pieces * 4) return { status: 'invalid', message: `The board has ${area} squares but the pieces cover ${pieces * 4}.` };

  // Checkerboard colouring: every piece except T covers 2 dark + 2 light squares, a T covers 3 + 1.
  // So the T pieces alone must make up the board's dark/light imbalance, two squares at a time.
  const t = counts.T || 0, need = balance / 2;
  if (Math.abs(need) > t || (t - need) % 2 !== 0) return { status: 'none' };

  // Every legal spot for every piece, indexed by each square it covers.
  const spots = [], byCell = Array.from({ length: N }, () => []);
  types.forEach((k, type) => {
    for (const rot of rotations(PIECES[k].cells)) {
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const idx = rot.map(([dr, dc]) => r + dr < rows && c + dc < cols && free[(r + dr) * cols + c + dc] ? (r + dr) * cols + c + dc : -1);
        if (idx.includes(-1)) continue;
        for (const i of idx) byCell[i].push(spots.length);
        spots.push({ type, idx });
      }
    }
  });
  const fits = s => left[spots[s].type] > 0 && spots[s].idx.every(i => free[i]);
  const rnd = () => (Math.random() * 2 ** 32) >>> 0;
  const z1 = Uint32Array.from({ length: N }, rnd), z2 = Uint32Array.from({ length: N }, rnd);
  const stack = new Int32Array(N), seen = new Uint8Array(N);
  const placed = [], dead = new Set(), deadline = Date.now() + timeLimit;
  let h1 = 0, h2 = 0, nodes = 0, empty = area, timedOut = false;
  const flip = (idx, v) => { for (const i of idx) free[i] = v, h1 ^= z1[i], h2 ^= z2[i]; };

  // A piece can't cross a filled square, so every separate empty pocket needs a multiple of four squares.
  function pocketsOk() {
    seen.fill(0);
    for (let s = 0; s < N; s++) {
      if (!free[s] || seen[s]) continue;
      let size = 0, top = 0;
      stack[top++] = s, seen[s] = 1;
      while (top) {
        const i = stack[--top], c = i % cols;
        size++;
        for (const j of [i - cols, i + cols, c > 0 ? i - 1 : -1, c < cols - 1 ? i + 1 : -1]) {
          if (j >= 0 && j < N && free[j] && !seen[j]) seen[j] = 1, stack[top++] = j;
        }
      }
      if (size % 4) return false;
    }
    return true;
  }

  function search() {
    if (!empty) return true;
    if ((++nodes & 1023) === 0 && Date.now() > deadline) {
      timedOut = true;
      return false;
    }
    // Same empty squares + same pieces left = same outcome, so remember positions that failed.
    const key = h1 + ',' + h2 + ',' + left.join('.');
    if (dead.has(key) || !pocketsOk()) return false;
    // Fill the square with the fewest options first; a square with none means this branch is dead.
    let best = -1, fewest = Infinity;
    for (let e = 0; e < N && fewest > 1; e++) {
      if (!free[e]) continue;
      let n = 0;
      for (const s of byCell[e]) if (fits(s) && ++n >= fewest) break;
      if (!n) { dead.add(key); return false; }
      if (n < fewest) fewest = n, best = e;
    }
    for (const s of byCell[best]) {
      if (!fits(s)) continue;
      const { type, idx } = spots[s];
      flip(idx, 0); left[type]--; empty -= 4; placed.push(s);
      if (search()) return true;
      flip(idx, 1); left[type]++; empty += 4; placed.pop();
      if (timedOut) return false;
    }
    dead.add(key);
    return false;
  }

  if (!search()) return { status: timedOut ? 'timeout' : 'none' };
  // Number pieces in reading order of their first square, whatever order the search placed them in.
  const placements = placed.map(s => spots[s]).sort((a, b) => a.idx[0] - b.idx[0])
    .map(({ type, idx }) => ({ piece: types[type], cells: idx.map(i => [(i / cols) | 0, i % cols]) }));
  return { status: 'solved', placements };
}
