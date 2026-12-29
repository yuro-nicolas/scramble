# Scramble

A twisty puzzle trainer. It starts with the 3x3 Rubik's cube and the CFOP method.

- **Learn**: 41 F2L, 57 OLL and 21 PLL cases, a 16-algorithm starter set and cross practice. The 3D cube holds the case still for three seconds, then plays it on a loop.
- **Moves**: press or type any move (R, R', U2, r, M, x and so on) and watch it on the cube.
- **Timer**: random scrambles shown on the cube, averages of 5, 12, 50 and 100, +2, DNF, inspection and sessions.
- **Scan**: read a real cube with a camera, photos or by hand, find its exact case, and follow a step-by-step CFOP solve.

## Run it

There is no build step. Serve the folder and open it:

```
python3 -m http.server 8000
```

Then go to http://localhost:8000. Live camera needs `localhost` or https.

Some features only work when the page is published as a Claude artifact: syncing between phone and computer, and asking Claude about a step or to read photos. Elsewhere those parts stay hidden or idle, and solves are kept in the browser.

## Files

| File | What it does |
| --- | --- |
| `cube.js` | Cube state, moves, move parser, validity check, scrambles |
| `algs.js` | The algorithms |
| `solver.js` | Finds the CFOP stage and solves from there |
| `read.js` | Turns camera colours into a cube |
| `view.js`, `cases.js` | 3D cube, player and case diagrams |
| `learn.js`, `timer.js`, `scan.js`, `app.js` | The four tabs |
| `store.js` | Saved data |
| `link.js` | Address and QR code for the phone link, empty until set with `tools/make-link.js` |
| `three.min.js` | three.js r160 (MIT) |

## Test

```
node --test
```
