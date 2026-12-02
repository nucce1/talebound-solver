# Talebound Puzzle Solvers

3D solvers for two puzzles in World of Warcraft's Talebound mode:

- **Block puzzle**: paint the board, set your tetromino pieces, press Solve. https://nucce1.github.io/talebound-solver/
- **Leaky pipes**: copy the pipe board, press Solve, see which way every pipe must face so the water runs from the source to the drain without leaking. Pipes the water doesn't reach don't matter. https://nucce1.github.io/talebound-solver/pipes.html

Plain static site: `index.html`, `pipes.html`, `style.css`, `solver.js`, `pipes.js`. Three.js comes from a CDN and there is no build step.
Run it locally with any static server (e.g. `python -m http.server`). Test the solvers with `node solver.test.mjs` and `node pipes.test.mjs`.

The block solver is inspired by [Talebound Tetris Solver](https://talebound-tetris-solver.vercel.app/) and
[depthbomb/talebound-puzzle-solver](https://github.com/depthbomb/talebound-puzzle-solver). Not affiliated with Blizzard Entertainment.
