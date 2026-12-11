# Before a public release

What the first real use (the stretching page, 11 Dec 2026) left open. Nothing here blocks the page.

## From Sol's review (`REVIEW-sol.md`), still open

- **#6 detached limbs pass the checker.** Any known bone accepts a `.pos` offset, FK adds it and the checker skips that joint, so a translated elbow reads `PASS, stretch=0cm` with the arm visibly split. Limit offsets to the root and the bounded shoulder and neck translations the imported library uses, and reject the rest as a schema error.
- **#7 a misspelt contact silently disables the planted check** (`"footl"` exits 0 with no contact metrics). Validate contact names at move and pose level and name the field that failed.
- **#8 the contact sheet hides transitions.** Crowded schedules drop the midpoints, the loop's return is never drawn and the depth row stops before the second side. Wrap tiles onto more rows, include the return, show both sides in the depth row.
- **#9 re-importing Desk Break reverts the local knee-hug angles.** Keep local adaptations as explicit importer overrides.

## Licence

- `posable` has no `LICENSE` file, while the bundle header says MIT. Pick a licence and make the header match.
- `dist/demo-moves.js` carries Desk Break's copyright line but not its permission notice. Ship `THIRD_PARTY_NOTICES.md` with any redistributed catalog, or put the full notice in the generated data script, as the stretching page's `figure/moves.js` now does.

## Found while dogfooding

- **Clock-driven playback is the main use and has no helper.** The stretching page maps its timer onto the move itself (`figureTime()` in `life/stretching/index.html`: ease into a pose and hold it, one rep per N seconds, loop with a start pose or reversed). A `timeAt({ hold | rep | loop }, elapsed, length)` helper on the solved move would save every page from re-deriving it from `poseTimes`.
- **The seated figure cannot lift its hips off the seat.** `seated: true` pins the pelvis to the chair, so a seated hip lift or frog lift cannot be authored; three couch exercises on the page have no figure for this reason. Supporting the body on the hands (leaning back on the couch) needs the same work.
- **The chair prop always has a backrest.** A couch-edge or stool prop would fit the moves done on the front edge of a seat.
- **No hands or fingers.** Tendon glides and other hand work cannot be shown.
- **The default look is still `blocky`** while the first real page chose `round` (cleaner silhouette at phone size, and with its smiley face it shows where the head faces). Decide the default.
- **No DOM tests.** The custom-element fixes (#4 late move autoplays, reconnect keeps the move) and the auto view at mount (#5) were checked in headless Chrome by hand; the test suite runs in Node only.
- **Phone frame rate and real tab suspension** are still unmeasured on a real phone; headless Chrome with a fake clock was used.
- **Library moves the new checks flag.** `contact-hover` warns on 72 imported moves, mostly supine ones whose arms rest about 11 cm above the floor (the same fault as the glute bridge hands); `self-collision` leaves 15, mostly planted hands near a thigh, which the solver's push-out does not move. Fix the poses (declare the resting hands, angle the arms down, see AUTHORING's lying-arm row) or narrow the checks before the catalog is public.
- **No shoulder blade.** An arm reaching across the chest can only clear it by lifting (the far hand in knee-to-chest lands on top of the knee). A clavicle or protraction offset would let it pass closer.
