# 0001 — Projected 3D Canvas 2D engine over Three.js / WebGL

We render our 3D figure using a purpose-built, zero-dependency 3D projection and shading engine on HTML5 Canvas 2D instead of bundling Three.js / WebGL.

## Context

The earlier trial shipped 567 KB of bundled Three.js (144 KB gzip) to draw a simple six-shape figure, required a WebGL 2 context (which hits browser context limits when rendering multiple figures side by side and runs slowly in headless software rendering), and still struggled to draw crisp uniform-pixel ink outlines on rounded solids.

## Decision

Keep all figure kinematics, grounding, and two-bone IK in true 3D space (right-handed Y-up metres, matching Desk Break's 15-bone skeleton), and project each look's 3D solids (bevelled boxes, rounded capsules, spheres, chair prop, perspective floor grid) onto a 2D Canvas using a perspective camera, backface culling, and depth sorting.

## Considered Options

- **Three.js + WebGL**: Mature 3D pipeline, but ~567 KB raw runtime weight, WebGL context limits on comparison pages, and fragile inverted-hull outlines.
- **Pure 2D stick/flat poses**: Tiny, but loses true 3D camera angles, foreshortening, and direct compatibility with Desk Break's 3D joint-angle data.
- **Projected 3D on Canvas 2D (chosen)** kept crisp ink outlines and deterministic headless rendering, supported all 435 Desk Break moves and required no runtime dependencies. The estimate at the time was about 87 KB raw and 23.5 KB gzip. `npm run build` reports the current sizes for the player, including the solver, checker and both looks. Multiple figures can share a page without competing for WebGL contexts. Canvas memory and frame time still limit how many can play together.

## Consequences

- Each look draws explicit 3D primitives (boxes, capsules, spheres) sorted by camera depth, which gives clean silhouette outlines at 360 CSS px and desktop widths.
- Complex intersecting non-convex meshes (such as skinned human avatars) are out of scope; if a future look ever needs a high-poly skinned GLB, the `Look` seam allows adding a WebGL look adapter without changing moves, skeleton, or solver.
