# Release checklist

[Posable on GitHub](https://github.com/thatmike1/posable) is public under the [MIT licence](../LICENSE). The [live demo](https://posable.thatmike1.dev/) is a separate static deployment. Pushing to `main` updates the source on GitHub. To update the demo, build and stage the same revision.

## Build and verify

Use Node.js 22.15 or later, Git, Chromium and FFmpeg with ffprobe. The browser checks run headlessly. Set `POSABLE_CHROME` if Chromium is outside the standard search paths.

```sh
npm ci
npm run build
npm run typecheck
npm test
npm run test:browser
node cli/audit.mjs --strict --details
node cli/audit.mjs --strict --substeps 4
node cli/audit-order.mjs
node cli/render.mjs --all --strict
```

Check the generated files in `dist/` for unexpected differences. For motion changes, repeat the move audit with `--fps 15`, `--fps 60` and `--fps 120`. The draw-order audit checks the attachment of each upper arm and thigh in both looks through a full turn. It does not evaluate how the movement reads. Watch a complete cycle of each changed move in both looks, including transitions and the loop seam.

Open [the examples](../pages/index.html) and [the library](../pages/demo.html) from disk. Check a downloaded script and a standalone exercise in a fresh directory. On a physical phone, open [the device check](../dist/device.html), measure both looks and switch tabs while playing. Check that the clock pauses while hidden. Headless results cannot establish phone performance.

## Publish the static demo

After building, run `node cli/stage-site.mjs .check/site` with an existing parent directory and a fresh destination. The [staging command](../cli/stage-site.mjs) copies an explicit list of files and prints the path to the index. Serve the contents of that directory at the site root. The [live demo](https://posable.thatmike1.dev/) shows the expected layout.

Verify the main page, exercise links, drag controls and downloads over HTTPS. Follow the source and authoring links while signed out of GitHub. Check that the licence and notices open locally. Keep the previous static directory until verification passes. The [portfolio example](../portfolio/README.md) is a separate integration.

## Notices to ship

- Include the [MIT licence](../LICENSE) with Posable. The hosted demo serves a copy as `LICENSE.txt`. The player carries the full text so exported scripts and standalone HTML retain it.
- Preserve the [Desk Break notice](../THIRD_PARTY_NOTICES.md) with the joint layout, pose conventions and adapted exercises. The catalog and player builds include the notice. Keep the attribution when editing or exporting a Desk Break move.
- Ship [Figtree’s OFL](../pages/assets/figtree-OFL.txt) with the demo font. The offline portfolio preview also includes the [Sora and Martian Mono notices](../pages/assets/portfolio-OFL.txt).
