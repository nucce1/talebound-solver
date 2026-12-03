// Run: node pipes.test.mjs
import assert from 'node:assert/strict';
import { DIRS, SHAPES, rotations, solvePipes } from './pipes.js';

// A solution must keep every piece's shape, seal every opening the water reaches, and reach the drain.
function check(rows) {
  const res = solvePipes(rows);
  assert.equal(res.status, 'solved', `${res.status} for\n${rows.join('\n')}`);
  const at = (r, c) => res.masks[r]?.[c] ?? -1;
  let drainHit = !rows.join('').includes('D');
  rows.forEach((row, r) => [...row].forEach((t, c) => {
    const m = at(r, c);
    if (m < 0) return assert.ok(t !== 'S' && t !== 'D', 'source and drain must carry water');
    assert.ok(rotations(SHAPES[t]).includes(m), `bad rotation at ${r},${c}`);
    if (t === 'D') drainHit = true;
    for (let d = 0; d < 4; d++) {
      const back = at(r + DIRS[d][0], c + DIRS[d][1]);
      if ((m >> d) & 1) assert.ok(back >= 0 && (back >> ((d + 2) % 4)) & 1, `leak at ${r},${c} dir ${d}`);
    }
  }));
  assert.ok(drainHit, 'water never reaches the drain');
  return res;
}
const show = masks => masks.map(row => row.map(m => (m < 0 ? '·' : ' ╵╶└╷│┌├╴┘─┴┐┤┬┼'[m])).join('')).join('\n');

assert.deepEqual(rotations(SHAPES.L).length, 4);
assert.deepEqual(rotations(SHAPES.I).length, 2);

const t = Date.now();
// Greywake's Expedition, Leaky Pipe 1 (pieces as listed on the US forums, thread 2435737).
const greywake1 = [
  '..S..',
  'LLTTL',
  'LLLLL',
  'I.I.I',
  'LLTTL',
  '.LTL.',
  '..D..',
];
const res = check(greywake1);
// A solved board from a gameplay video: two loops, five pieces left over pointing anywhere.
check([
  'L.S..',
  'I.LTL',
  'LTITI',
  'TL.LL',
  'I.I.I',
  'LIL.L',
  'L.D..',
]);
// A big 7x9 board with purple pipes (from a player's screenshot), 23 T-pieces.
check([
  '...S...',
  'LILTTIL',
  'LTTTILI',
  'TLILTTL',
  'LTITTLL',
  'TTTTILL',
  'LTLILLI',
  'LTITTIL',
  'LTLIIIT',
  'ILITITL',
  '...D...',
]);
check(['S', 'I', 'I', 'D']);
check(['S', 'D']);
check(['SLD', '.LL']);
check(['.S', 'LL', 'D.']);
check(['.S.', 'LTL', 'LLL']); // no drain: a sealed loop is enough

assert.equal(solvePipes(['S', 'I']).status, 'none'); // straight pointing off the board leaks
assert.equal(solvePipes(['S', 'T', 'D']).status, 'none'); // a T always leaks its third end here
assert.equal(solvePipes(['S', 'L', 'D']).status, 'none'); // an elbow can't run straight
assert.equal(solvePipes(['LS.', 'LID']).status, 'none'); // the source can't turn away from the pipe below it
assert.equal(solvePipes(['L', 'D']).status, 'invalid');
assert.equal(solvePipes(['S.S', 'III', 'D.D']).status, 'invalid');
console.log(`all pipe checks passed in ${Date.now() - t} ms\nGreywake 1:\n${show(res.masks)}`);
