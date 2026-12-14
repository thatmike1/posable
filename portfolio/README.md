# The [portfolio section](https://thatmike1.dev/#posable)

[Try the section offline](../pages/portfolio.html). The [arm controls](../pages/src/dance.ts) and [side step](../pages/src/choreography.ts) belong to the [portfolio](https://thatmike1.dev/#posable). Its link opens the [exercise player](https://posable.thatmike1.dev/). The preview includes the portfolio’s type and paper texture and leaves out the rest of the site.

The preview opens the local landing page. The board patch opens the [live demo](https://posable.thatmike1.dev/). Both link to [the source on GitHub](https://github.com/thatmike1/posable). The [static site](../docs/before-public-release.md) and portfolio deploy separately.

The integration adds Posable to **different itches**, between Powder Lab and the smaller rooms. Its story and live window are in [the board patch](board.patch). The [React component](posable-window.tsx) loads through the board’s existing lazy window. It mounts an isolated [ES module](../pages/src/portfolio.ts) and releases the observers, clock and markup on unmount. It needs no new packages, player globals, exercise catalogue or network access.

## Reproduce the integration

The public portfolio shipped this integration in [1c21953](https://github.com/thatmike1/portfolio/commit/1c219534c3440efbc7c7ffe1469b504905556f4a). Pushing its main branch deploys via Vercel. For later toy updates, regenerate the patch and extract its generated files in a disposable copy. Compare those with the live module and notice, then port the changes. The board already contains the entry.

The steps below apply the current integration to its original base, `thatmike1/portfolio` at `da214efe44ca66f280f5a89b79efe0c4c8947940`. Use a disposable copy at that revision.

From the Posable root, after `npm ci` and `npm run build`, set `COPY` to the absolute path of that copy. The generator writes one patch to standard output. It includes the compiled module, its declaration and a separate file with the Posable and Desk Break notices because the production build strips comments.

```sh
mkdir -p .check
node cli/portfolio.mjs > .check/posable.patch
git -C "$COPY" apply --check "$PWD/.check/posable.patch"
git -C "$COPY" apply "$PWD/.check/posable.patch"
```

In the copy, run `pnpm install --frozen-lockfile`, `pnpm exec tsc --noEmit`, `pnpm test --maxWorkers=1` and `pnpm run build`. Check the section at `#posable` on a phone-sized screen and a wide one. Drag either ring, press **dance**, drag the stage while they dance, then pause and move a hand with the keyboard. Reset returns the pose and the angle to the start. Loading the module should leave the next row in place. Regenerate the patch from the same Posable revision as the preview whenever the toy changes.
