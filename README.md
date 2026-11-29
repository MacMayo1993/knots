# Twisted Toroids
Interactive knot and topology visualizations by Mac Mayo.

[Browse all visualizations](index.html) · [Four lenses on the real projective plane](atlas/rp2.html)

## Projects

- [Twisted Toroids](twisted-toroids/) — twist, cut, and trace painted surfaces, inspect linked flat maps, and solve construction challenges. Draw closed braids by word or in a diagram editor, name them from a table of knots up to 10 crossings by their Jones polynomial (handedness included), see their Seifert surfaces, and relax them into smooth knots. Cut a torus or a Klein bottle along loops you draw, and download any model as an STL for 3D printing. Six paint palettes and light/dark backgrounds let you customize the view.

- [Quotient Space](twisted-toroids/quotient.html) — construct compact surfaces from a polygon, transport a handed key across its seams, and cut and reglue a Klein bottle. Includes a sandbox and sixteen puzzles.

- [Pierced Trefoil Cube](pierced-trefoil-cube.html) — follow a trefoil through the six face centers of a cube and compare it with three intersecting equators.

The visualization directory is served at `/knots/`. The original knot lab is still served at `/knots/twisted-toroids/`, or serve the `twisted-toroids/` folder locally (see its README). Previous app links redirect to the new address, including shared construction parameters.


## Course framework

Seven units span eleven chapters. Covering spaces (8) leads to the projective plane (9), compact surface classification (10) and the knots capstone (11). The directory groups individual visualization links by topic. Short theorem notes cover foundations, Tychonoff, Urysohn metrization and Arzelà–Ascoli.

Edit `atlas/course.mjs` to change the sequence. Run `node scripts/render-atlas.mjs` to regenerate the static hub, navigation, chapter shells and mathematical cover illustration. The checked-in pages work on GitHub Pages without a build step. Serve the repository root with `python -m http.server 8000` to follow links between the hub and existing labs.

Run `node scripts/render-atlas.mjs --check`, `node --test twisted-toroids/test/atlas-math.test.cjs` and `node twisted-toroids/test/atlas-browser.test.cjs` from the repository root. The browser test uses the project's existing Playwright installation. The algebraic-topology chapter shares the polygon lab's projective-plane parametrizations. It computes based loop classes from lift endpoints, contracts even loops on the universal cover, and keeps the immersion’s intersecting sheets distinct.
