// Leaky Pipes: rotate pipe pieces so water runs from the source to the drain without leaking.
// A piece's openings are a 4-bit mask, bit d = opening towards DIRS[d] (N, E, S, W).
export const DIRS = [[-1, 0], [0, 1], [1, 0], [0, -1]];
export const SHAPES = {
  L: 0b0011, // elbow, N + E
  T: 0b1011, // T, W + N + E
  I: 0b0101, // straight, N + S
  S: 0b0001, // water source, one opening (towards its pipe)
  D: 0b0001, // drain, one opening
};
export const turn = m => ((m << 1) | (m >> 3)) & 15; // 90° clockwise
export function rotations(m) {
  const out = [];
  for (let i = 0; i < 4; i++, m = turn(m)) if (!out.includes(m)) out.push(m);
  return out;
}

// Source and drain can't be turned in game. They face into the board (down from the top row, up from the
// bottom row, in from a side), or towards a neighbouring pipe when there is none that way.
export function facing(grid, r, c) {
  const inward = r === 0 ? 2 : r === grid.length - 1 ? 0 : c === 0 ? 1 : 3;
  const pipe = d => 'LTI'.includes(grid[r + DIRS[d][0]]?.[c + DIRS[d][1]] || '.');
  return pipe(inward) ? inward : [0, 1, 2, 3].find(pipe) ?? inward;
}

// grid: rows of '.', 'L', 'T', 'I', 'S' (source), 'D' (drain). Pipes may be rotated, never moved.
// Pieces the water never reaches don't matter, only the network fed by the source must be sealed.
// Returns { status: 'solved', masks } (masks[r][c] = openings, or -1 for a piece the water doesn't use)
//       | { status: 'invalid', message } | { status: 'none' } | { status: 'timeout' }.
export function solvePipes(grid, timeLimit = 4000) {
  const rows = grid.length, cols = Math.max(...grid.map(r => r.length)), N = rows * cols;
  const type = Array.from({ length: N }, (_, i) => grid[(i / cols) | 0][i % cols] || '.');
  const find = t => type.flatMap((x, i) => (x === t ? [i] : []));
  const [src, ...moreSrc] = find('S'), [drain = -1, ...moreDrains] = find('D');
  if (src === undefined) return { status: 'invalid', message: 'Place the water source first.' };
  if (moreSrc.length) return { status: 'invalid', message: 'Only one water source, please.' };
  if (moreDrains.length) return { status: 'invalid', message: 'Only one drain, please.' };

  const nb = (i, d) => {
    const r = ((i / cols) | 0) + DIRS[d][0], c = (i % cols) + DIRS[d][1];
    return r < 0 || c < 0 || r >= rows || c >= cols || type[r * cols + c] === '.' ? -1 : r * cols + c;
  };
  const turns = type.map((t, i) => (t === 'S' || t === 'D' ? [1 << facing(grid, (i / cols) | 0, i % cols)] : t === '.' ? [] : rotations(SHAPES[t])));
  const mask = new Int8Array(N).fill(-1), net = [];
  // Every opening must face a pipe that opens back, and no pipe of the network may open onto a closed side.
  const fits = (i, m) => {
    for (let d = 0; d < 4; d++) {
      const k = nb(i, d), open = (m >> d) & 1;
      if (open && k < 0) return false;
      if (k >= 0 && mask[k] >= 0 && ((mask[k] >> ((d + 2) % 4)) & 1) !== open) return false;
    }
    return true;
  };
  const rnd = () => (Math.random() * 2 ** 32) >>> 0;
  const z1 = Uint32Array.from({ length: N * 16 }, rnd), z2 = Uint32Array.from({ length: N * 16 }, rnd);
  let h1 = 0, h2 = 0, nodes = 0, timedOut = false;
  const dead = new Set(), deadline = Date.now() + timeLimit;
  const set = (i, m) => { mask[i] = m; h1 ^= z1[i * 16 + m]; h2 ^= z2[i * 16 + m]; };
  const place = (i, m) => { set(i, m); net.push(i); };
  const unplace = i => { h1 ^= z1[i * 16 + mask[i]]; h2 ^= z2[i * 16 + mask[i]]; mask[i] = -1; net.pop(); };

  function search() {
    if ((++nodes & 1023) === 0 && Date.now() > deadline) return !(timedOut = true);
    // The placed pieces alone decide what can still follow, so a failed set never needs trying twice.
    const key = h1 + ',' + h2;
    if (dead.has(key)) return false;
    // Open ends point at pieces not yet turned. Turn the one with the fewest ways to fit first.
    let best = -1, opts = null;
    for (const i of net) for (let d = 0; d < 4; d++) {
      if (!((mask[i] >> d) & 1)) continue;
      const k = nb(i, d);
      if (mask[k] >= 0) continue;
      const o = turns[k].filter(m => fits(k, m));
      if (!o.length) return dead.add(key), false;
      if (!opts || o.length < opts.length) best = k, opts = o;
    }
    if (best < 0) return drain < 0 || mask[drain] >= 0; // sealed: done if the water also reaches the drain
    for (const m of opts) {
      place(best, m);
      if (search()) return true;
      unplace(best);
      if (timedOut) return false;
    }
    dead.add(key);
    return false;
  }

  for (const m of turns[src]) {
    if (!fits(src, m)) continue;
    place(src, m);
    if (search()) {
      const masks = Array.from({ length: rows }, (_, r) => Array.from(mask.subarray(r * cols, r * cols + cols)));
      return { status: 'solved', masks };
    }
    unplace(src);
    if (timedOut) break;
  }
  return { status: timedOut ? 'timeout' : 'none' };
}
