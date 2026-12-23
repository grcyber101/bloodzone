# CA.7J.5 — Integrated visual review

The owner formally accepted J.5, completing CA.7J. The owner accepted J.4F at 0504717518c98a915374ea5d6cdb9751c72f9c27 with 6/6 checks. All 44 [refinements](../design/VISUAL_REFINEMENTS.md) have individual acceptance. Independent verification remains limited to sampled Chromium captures and silent timing evidence. Physical-device checks, subjective audio review and the intermittent outgoing-card return timeout remain documented limitations.

## Reproduction

Use isolated Chromium contexts against local Vite on port 5173. Supply CHROME_PATH, playwright-core and sharp (external NODE_PATH), AUDIT pointing to an empty external directory and BASELINE pointing to the extracted J.1 inventory at baa5c71ec471653e4396e3ab4905b89c53a56295.

1. Run `node scripts/visual-audit.cjs` with J5_WIDTH set successively to 390, 320, 360 and 430. Then run `node scripts/visual-audit.cjs more extra overflow errors` with J5_WIDTH=390 and J5_RESIZE=1.
2. Run `node scripts/check-integrated.cjs`. Set CAPTURE to the created 08-MOTION/Inspection directory (create it first), run `node scripts/check-hand-motion.cjs` and `node scripts/check-bay-popup.cjs`.
3. Run `node scripts/visual-review.cjs` for the comparison viewer, manifests and sheets. Add the manual review reports and this matrix before packaging BLOODZONE-J5-Integrated-Visual-Review.zip outside Git.

## Evidence matrix

IDs refer to the archive index. Motion means 08-MOTION, Artwork means 05-ARTWORK-INVENTORY. Sampled denotes representative sheet review only. Exercised adds an interaction run. Neither implies exhaustive visual or listening approval. B includes B.2 replacing B.1. E denotes E.2 integration of master 4c8de65. Live Arena and Match Results composition, G.4 Professional Match Entry and uncommissioned work are excluded.

Refinement | Implementation | Accepted commit | Evidence | Outcome | Observation
---|---|---|---|---|---
MM.01 | J.4A | c376b8e | A01–05,15 | Sampled | Dark My Teams remains distinct beside the yellow or locked draft action.
MM.02 | J.4A | c376b8e | A01,13–16 | Sampled | Resume labels retain the main action silhouette.
MM.03 | J.4A | c376b8e | A05–07 | Sampled | Utilities read as one group below the modes.
MM.04 | J.4A | c376b8e | A01–04 | Sampled | Right-side actions leave the rotating cast visible.
BC.01 | J.4C | 297cd68 | A10,C01,B10 | Sampled | Supporting logo stays between paired controls.
BC.02 | J.4C | 297cd68 | A10–11,C01–02,B10–11 | Sampled | Speaker plates change hue above a stable advance region.
BC.03 | J.4C | 297cd68 | C01–02,Motion/A | Exercised | Faces remain clear in the sample. Check line endings on device.
BC.04 | J.4C | 297cd68 | A12,C03,B12,Motion/A+C | Exercised | Angled finale and automatic exit in three episodes.
RB.01 | J.4B | 9de405d | B01–02,16 | Sampled | Ivory separates the pick rail from the bay.
RB.02 | J.4B | 9de405d | B02,16 | Sampled | No redundant lower counter.
RB.03 | J.4B | 9de405d | B01,C04,E07 | Sampled | Common four-offer footprint across all three contexts.
RB.04 | J.4B | 9de405d | B04,17 | Sampled | Begin sits above the review fan.
RB.05 | J.4B.2 | 9de405d | B03,D07,G10,Inspection | Exercised | Hold, skim and dismissal sampled. See retry note.
QL.01 | J.4C | 297cd68 | B05,13–15 | Sampled | Neutral functional edges frame both tracks.
QL.02 | J.4C | 297cd68 | B05–07 | Sampled | Neutral, warning and final stages at fixed position.
QL.03 | J.4C | 297cd68 | B05,08–09 | Sampled | Same stadium anchors. Primary width varies with copy.
QL.04 | J.4C | 297cd68 | B05,08–09,Motion/A+C | Exercised | Warm victory and dim defeat retain architectural detail.
PR.01 | J.4B + J.4D | 9de405d + 01ae2d7 | C04,08–12 | Sampled | Restrained headings leave space for cards and identity.
PR.02 | J.4B | 9de405d | C05–07,E11–13 | Sampled | Same incoming and outgoing sequence. Touch retry noted.
PR.03 | J.4D | 01ae2d7 | C08–12 | Sampled | Yellow selection survives all five category changes.
PR.04 | J.4D | 01ae2d7 | C13–15,Motion/A | Exercised | Logo remains large through registration. Verify local font fallback.
PR.05 | J.4D | 01ae2d7 | C07,15,Motion/A | Exercised | Registration holds the larger reveal. Sound balance pending.
MT.01 | J.4D | 01ae2d7 | D01–03 | Sampled | Only lower slot numbers remain.
MT.02 | J.4D | 01ae2d7 | D01–03,14 | Sampled | Arrows flank contrasting marks and long names.
MT.03 | J.4D | 01ae2d7 | D01–06 | Sampled | Same green, red and ivory record in both locations.
MT.04 | J.4D | 01ae2d7 | D01–03 | Sampled | Header and yellow entry leave the graphic centre open.
MT.05 | J.4D | 01ae2d7 | D10–13,18 | Sampled | Neutral states retain slot navigation and locked drafting.
MT.06 | J.4D | 01ae2d7 | D01,04,E01 | Sampled | Sealed foil reads across scales. Check smallest count.
LR.01 | J.4E.2 | b7a26dc | D04–06,Artwork/locker | Sampled | Revised cabinet and architecture compared with old room.
LR.02 | J.4D | 01ae2d7 | D04,15–17 | Sampled | Two actions above fan with unavailable and pending states.
LR.03 | J.4D | 01ae2d7 | D04–06 | Sampled | Record sits below cabinet in sampled layouts.
LR.04 | J.4D | 01ae2d7 | D01–06 | Sampled | Record repeats without duplicate inventory.
LR.05 | J.4D | 01ae2d7 | D04,08–09 | Sampled | Back and staged Disband frame the supporting mark.
TP.01 | J.4B + J.4D | 9de405d + 01ae2d7 | E01–07,10,16 | Sampled | Count remains above fan during opening and return.
TP.02 | J.4B | 9de405d | E07,16,C04 | Sampled | Same offer geometry on resume.
TP.03 | J.4B | 9de405d | E07–09,Motion/B | Exercised | Three stages followed by discard without refund.
TP.04 | J.4B | 9de405d | E11–13,Motion/B | Exercised | First offer replaces the selected roster slot.
TP.05 | J.4B | 9de405d | E02–06,14–15,Motion/B | Exercised | Sought foil frames supplemented by real-time sampling.
SH.01 | J.4F | 0504717 | A07,F08 | Sampled | Settings controls match across entry points.
SH.02 | J.4F | 0504717 | A08–09,G01,Motion/D | Exercised | CRT interruption, rotation and retry restore access.
SH.03 | J.4F | 0504717 | B03,D07,G10,Inspection | Exercised | Moving origin-relative preview in thirteen contexts.
SH.04 | J.4F | 0504717 | G04–08,13–19 | Sampled | Recovery frames sampled. Corrupt save survived cancellation.
SH.05 | J.4F | 0504717 | A06,F09,G11–12 | Sampled | Topic navigation and corrected progression copy.
SH.06 | J.4F | 0504717 | Responsive,Motion/D | Partial | Four viewport captures and keyboard, mute and reduced motion checks. Physical validation open.
