// Run: node solver.test.mjs
import assert from 'node:assert/strict';
import { PIECES, normalize, rotations, solve } from './solver.js';

const board = (rows, cols, on = () => true) => Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) => on(r, c)));
const cross = board(8, 8, (r, c) => (r > 1 && r < 6) || (c > 1 && c < 6));

// A solution must cover every painted square exactly once, use exactly the given pieces, and only rotate them.
function check(grid, counts) {
  const res = solve(grid, counts);
  assert.equal(res.status, 'solved', JSON.stringify(res));
  const used = {}, covered = new Set();
  for (const { piece, cells } of res.placements) {
    used[piece] = (used[piece] || 0) + 1;
    assert.ok(rotations(PIECES[piece].cells).some(rot => rot.join(';') === normalize(cells).join(';')), `bad shape for ${piece}`);
    for (const [r, c] of cells) {
      assert.ok(grid[r][c], 'piece outside board');
      assert.ok(!covered.has(r * 99 + c), 'overlap');
      covered.add(r * 99 + c);
    }
  }
  assert.equal(covered.size, grid.flat().filter(Boolean).length);
  for (const k in counts) assert.equal(used[k] || 0, counts[k], `count of ${k}`);
}

assert.deepEqual(rotations(PIECES.O.cells).length, 1);
assert.deepEqual(rotations(PIECES.I.cells).length, 2);
assert.deepEqual(rotations(PIECES.T.cells).length, 4);

let t = Date.now();
check(cross, { T: 4, O: 1, L: 1, J: 2, S: 2, Z: 2, I: 0 }); // the in-game cross example
check(cross, { T: 2, O: 2, L: 2, J: 2, S: 1, Z: 1, I: 2 });
check(board(4, 8), { T: 2, O: 1, L: 1, J: 1, S: 1, Z: 1, I: 1 });
check(board(8, 8), { T: 4, O: 2, L: 2, J: 2, S: 2, Z: 2, I: 2 });
check(board(10, 10, (r, c) => !(r === 0 && c < 4) && r * 10 + c < 100), { T: 6, O: 3, L: 3, J: 3, S: 3, Z: 3, I: 3 });

assert.equal(solve(board(2, 2), { T: 1 }).status, 'none');
assert.equal(solve(board(4, 8), { T: 1, O: 7 }).status, 'none'); // odd T count on a balanced board
assert.equal(solve(board(4, 4), { S: 4 }).status, 'none'); // S can't fill a corner
assert.equal(solve(board(4, 8), { O: 7 }).status, 'invalid');
assert.equal(solve(board(3, 3, () => false), {}).status, 'invalid');
// A wide unsolvable search should still finish (memo + pocket pruning), not hang.
const hard = solve(board(8, 8), { S: 8, Z: 8 });
assert.ok(['none', 'timeout'].includes(hard.status), hard.status);

console.log(`all solver checks passed in ${Date.now() - t} ms (S/Z 8x8: ${hard.status})`);
