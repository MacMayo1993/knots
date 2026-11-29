# Twisted Toroids
Interactive knot and topology visualizations by Mac Mayo.

[Browse all visualizations](index.html) · [Four lenses on the real projective plane](atlas/rp2.html)

## Projects

- [Twisted Toroids](twisted-toroids/) — twist, cut, and trace painted surfaces, inspect linked flat maps, and solve construction challenges. Draw closed braids by word or in a diagram editor, name them from a table of knots up to 10 crossings by their Jones polynomial (handedness included), see their Seifert surfaces, and relax them into smooth knots. Cut a torus or a Klein bottle along loops you draw, and download any model as an STL for 3D printing. Six paint palettes and light/dark backgrounds let you customize the view.

- [Quotient Space](twisted-toroids/quotient.html) — construct compact surfaces from a polygon, transport a handed key across its seams, and cut and reglue a Klein bottle. Includes a sandbox and sixteen puzzles.

- [Pierced Trefoil Cube](pierced-trefoil-cube.html) — follow a trefoil through the six face centers of a cube and compare it with three intersecting equators.

- [Antipodal Sticker Pairs](pierced-trefoil-cube.html?view=stickers) — select a sticker to find its opposite and follow their trefoil route on a standard 3×3 cube.

- [Scramble Threads](scramble-threads.html) — follow each original pair or its closed trefoil through a 3×3 WORM³ move history. Enter face and middle-slice notation, paste a game move list, or generate the 20-turn free-play opening.

The cube state, permanent manifold partners, move notation and scramble generator come from the pure functions in WORM³. The static bundle carries the upstream MIT license. [WORM³ source at the pinned revision](https://github.com/MacMayo1993/WORM-3/tree/c7f7820af4e48a1c6ba009472348b8fcdda0c6b6/src)

The history view assigns successive turns to expanding cubic shells. Sticker slots at completed turns come directly from the game. Between them the display rotates along square cross-sections to keep surface paths on the shell. An invertible angular map on each shell carries the selected trefoil through the same sticker visits. The geometry records a chosen history, so a word and its inverse can restore all pairs while leaving a visible trace. The travel readout sums actual rigid-turn arc lengths for the 54 sticker centers in cube widths.

### How the sticker routes work

The sticker picker and the scramble replay light the physical sticker squares touched by the rendered trefoil tube. Gold identifies the chosen pair. Cyan includes both the other marked visits and incidental contacts near a tile edge or corner. The contact list in a replay uses each sticker’s solved label, so the same sticker can be followed through a turn.

With cube half-width 1, sticker centers on the right face are `(1,u,v)` with each offset in `{−2/3, 0, 2/3}`. Cyclically permute coordinates to reach the other two positive faces, then negate all coordinates for the three opposites. The nine offset choices partition the 54 sticker centers into nine sets of six. There are 3 center pairs, 12 edge-sticker pairs and 12 corner-sticker pairs. These are spatial positions. A face turn can move the sticker occupying one end of a pair while its opposite stays in place.

For each route, split every square face into four triangles from its center to its sides. Slide the shared center to the chosen sticker, fix the perimeter and map each triangle affinely. The new triangles still cover the face exactly once. Extend this transformation radially to every concentric cube and fix the origin. Sliding the centers continuously gives an ambient isotopy, so the deformed curve retains the original trefoil’s knot type and handedness. The middle offset leaves every point fixed.

The visualization directory is served at `/knots/`. The original knot lab is still served at `/knots/twisted-toroids/`, or serve the `twisted-toroids/` folder locally (see its README). Previous app links redirect to the new address, including shared construction parameters.


## Course framework

Seven units span eleven chapters. Covering spaces (8) leads to the projective plane (9), compact surface classification (10) and the knots capstone (11). The directory groups individual visualization links by topic. Short theorem notes cover foundations, Tychonoff, Urysohn metrization and Arzelà–Ascoli.

Edit `atlas/course.mjs` to change the sequence. Run `node scripts/render-atlas.mjs` to regenerate the static hub, navigation, chapter shells and mathematical cover illustration. The checked-in pages work on GitHub Pages without a build step. Serve the repository root with `python -m http.server 8000` to follow links between the hub and existing labs.

Run `node scripts/render-atlas.mjs --check`, `node --test twisted-toroids/test/atlas-math.test.cjs` and `node twisted-toroids/test/atlas-browser.test.cjs` from the repository root. The browser test uses the project's existing Playwright installation. The algebraic-topology chapter shares the polygon lab's projective-plane parametrizations. It computes based loop classes from lift endpoints, contracts even loops on the universal cover, and keeps the immersion’s intersecting sheets distinct.
