# TP.1 — Team-centric Progression

The owner formally accepted TP.1 Team-centric Progression at `f641c13668523b6db152d716a354fb0bdd22cd3e` on 17 December 2026 after all 12/12 checks passed.

Three numbered slots exist per local Coach. Vacancies are implicit. One campaign reserves the first available slot during the opening broadcast, recruitment, review, Qualifying and registration. Defeat releases it even while the result is pending. Disbanding removes the team's resources. No transfers or refunds. Use the three-press Disband control in the professional team’s Locker Room. The stadium retains the campaign control.

## Save and trade contract

A legacy exhibition victory can lose its original owner if the two browser records diverge. Offer **Archive** only for a stranded result after confirming the team and its receipt are absent. Require three deliberate presses. Verify both stored snapshots again and preserve an exact copy under `bloodzone.exhibition.recovery.<timestamp>` before clearing the active result. A write failure, changed snapshot, unreadable Coach save or current contest blocks the action. No packs or record entries transfer to a replacement team.

The existing Coach key now writes v10. The campaign owns its slot and stable ID. For new promotions the ID becomes the professional team ID. Each professional record retains immutable founding history and original roster separately from its ten active cards. A matching club record holds the slot, unopened inventory, processed victory receipts, historical reward counter, UTC sponsorship day and optional outstanding offer.

The tenth win stores four distinct Elite offers with the result. Acknowledge the result and choose **Register This Team!** to enter the **Register Your Team** broadcast. A confirmed exchange stores only the incoming Elite and outgoing position until identity registration promotes the resulting roster in the same slot. No extra signing follows.

Registration grants one Core Trade Pack. [Daily Sponsorship and Skirmish payouts](PROFESSIONAL_COMPETITION.md) replace the old three-win award. Scrims leave records and packs unchanged. Opening spends one and creates four distinct Core Set offers excluding roster Elites. An insufficient pool leaves the inventory intact. Decline Transfer → Really decline? → Confirm discards all four without refund. Only optional packs allow this. Both signing and pack recruitment use [teamProgress](../src/engine/teamProgress.ts) and the Core roster validator. Selections are local until explicit confirmation. Only the current offer object and owner can commit. The other nine positions stay unchanged.

The [session](../src/ui/draft/draftNightSession.ts) checks the durable match checkpoint for the earning team and eligibility. Receipts suppress duplicate credit. A suspended match or pending result blocks trading and disbanding for its team. Finish or abandon the match and resolve the result first. Coach writes compare the expected raw value and replace one record. Separate browser keys and simultaneous tabs do not provide transactional locking. Use one tab. Storage remains browser-local.

## CA.7F.3 — Universal Trade Experience

[Recruitment](../src/ui/teams/Recruitment.tsx) takes the owning roster and saved opportunity. Elite signing and physical Trade Packs use the same four-offer layout and exchange controls. Hold an offer to inspect it or press I when focused. Tap to move it straight into Incoming. Tap a Team Roster card to deal it into Outgoing, hold to inspect or drag it to the slot. The fan closes to nine and Trade appears once both slots are filled. Tap Outgoing to return that exact card to its original position. Back restores the four offers. Release outside to cancel. The Trade Table keeps both indices local. Trade arms the button. Confirm validates and saves before the celebration. The mandatory trade leads straight to team identity. Optional trades retain their celebration and Return to Team action.

The optional v9 registrationStep marks broadcast before the finale and review after the signed exchange. The automatic hand-off durably clears broadcast. An open offer then resumes at selection. The review marker now resumes directly in identity, as do signed saves without a marker. Dialogue, tentative choices and animation clocks are transient. Interrupted professional celebrations leave the updated team on the Main Menu. A failed confirmation keeps the unresolved opportunity for retry.

## Main Menu team access

[Team buttons](../src/ui/teams/MenuTeams.tsx) follow saved club slots, including gaps. Only registered teams appear. The campaign action handles all reserved states and locks when all three teams are registered. The buttons share a bounded logo renderer, the Locker Room name fitting and both authentic team colours. Older teams retain their original symbols. A failed logo request leaves the team name and a fallback initial usable.

Choose a team to open its Locker Room directly. The shell checks the saved team ID again before opening. Back restores focus to that team. Disband removes its button. Compete still prioritises the outstanding match owner. Legacy archive access and recovery for a match without a registered owner remain available on the menu.

[Preview three teams](https://grcyber101.github.io/bloodzone/?dev=progression&fixture=proReview) with Load fixture → Replace development save. [Browser checks](../scripts/check-menu-teams.cjs) exercise zero to three teams, campaign continuity, direct touch and keyboard access, colours, save isolation and recovery.

## Franchise Showcase

This carousel is retained only in the showcase diagnostics. The following records its accepted implementation.

CA.7F.5 passed 9/9 owner checks. CA.7G.1A artwork direction is accepted. CA.7G.1B passed 10/10 owner checks. The accepted baseline includes the refinements through 4148f14.

[Showcase](../src/ui/teams/Showcase.tsx) joins each fixed slot to the club and then the team ID. Swipes, arrow buttons, keyboard arrows and numbered selectors change only the viewed slot. Back from management preserves that selection. A new campaign still takes the first free slot. Empty slots disable drafting during a campaign. Empty, Draft in Progress, Qualifying... and Qualified! share the neutral palette. Only registered franchises use team inks. A reserved slot resumes the existing campaign. No roster is rendered in the carousel.

The generated portrait illustration is a single 900 × 1599 WebP coverage plate (~581 KiB). The red, green and blue channels encode primary, secondary and ivory coverage over black. A live sRGB matrix recolours the print behind the separate logo, name ribbon, record and controls. The scene loads on demand. Up to three custom marks share one bounded emblem renderer, with separate fitted canvases to prevent stale paints. Legacy teams keep their original symbols. The graphic wipe and logo impact last 320–360 ms and use the effects bus. Reduced motion removes them.

Victories count the team's persisted professional victory receipts, independent of unopened inventory. Qualifying matches and Scrims never contribute. Skirmish forfeits count as defeats. Older saves lack loss and draw history. A dash means unknown and a plus means a lower bound since tracking began. New registrations start at zero. Optional v9 club record fields hold defeats, draws, a partial-history flag and the last counted non-victory match ID. Only the current competitive match can update its own club. Settlement and the terminal checkpoint share one write. Legacy checkpoints retain their retry path.

Use the [isolated preview](https://grcyber101.github.io/bloodzone/?dev=progression&fixture=showcase) and confirm fixture replacement. Other fixture IDs are `showcaseGap`, `showcaseDraft`, `showcaseQualifying`, `showcaseRegistration`, `showcaseEmpty` and `showcaseLegacy`. The [Chromium check](../scripts/check-showcase.cjs) exercises all seven fixtures, input, return paths, reduced motion and mute, plus 320×568, 360×640, 390×844 and 430×932 layouts. Set CAPTURE to a local screenshot directory to inspect the rendered posters.

CA.7G.1B verification passed 486 automated tests, the production build and the showcase and trade Chromium checks. Inspection covered simulated portrait screens and safe-area spacing. Physical devices, every emblem permutation and subjective audio quality still need owner review.

## CA.7F.5 • Elimination

The third defeat releases the slot in the result write. Only the final receipt retains the eliminated roster for inspection. Acknowledging it clears the campaign before the optional farewell. No club, card, pack or reward is created or transferred. See [Qualifying](DRAFT_SERIES.md#elimination).

## CA.7F.4B • Permanent identity

The local Coach save owns the team. No named human profile exists yet. Inherit that local ownership and the existing Coach display fallback. Never ask for a second name or store a Coach name on a franchise.

The v9 identity union accepts the original four emblem IDs or **custom**. New registrations use custom. Store name, primary, secondary, foundation, background, decoration and insignia as flat fields. The [catalogue](../src/engine/emblem.ts) validates the six stable design IDs. The [renderer](../src/ui/emblems/renderEmblem.ts) reads those same two colours. None is legal only for background and decoration. Randomise preserves name and colours. Competitive contrast and opponent colour assignment remain separate work.

Use 1–20 Unicode code points after trimming outer whitespace. Internal spaces count. Punctuation and international letters are welcome. Exclude control, format, surrogate and line separator characters. Render as text. Invalid input remains visible for correction without replacing the last valid saved name. Registered legacy names up to 24 characters, their palettes and SVGs survive. Unfinished legacy names are prefilled for review with the reference design. An overlength name requires explicit correction.

Continue Registration restores the signed roster and saved identity. Every valid edit uses the conflict-checked Coach write. Retry transient failures or reopen from Menu after a conflict. Register Team → Confirm Registration uses the shared 400ms quiet interval and cancels on outside interaction. One write retires the series, preserves its ID, slot, founding record and initial roster, and establishes the signed active roster and club. Identity stays fixed across later trades. Only a successful commit cues the team-coloured reveal and original effects-bus fanfare. Scene exit cuts effects and reduced motion suppresses reveal animation. Continue returns to the Main Menu. The new team button remains available after reload without replaying registration.

## Migration and decisions for owner review

Versions 1–8 use the previous validators. Stable registration order assigns existing slots, then the campaign. Active rosters survive independently even if archived quantities differ. Pre-editor saves use their single roster for both roles. The first successful mutation writes v10. Original two-Elite campaigns proceed directly to identity because only three other Elites exist. Older qualified Foundations campaigns prepare offers once on signing entry, retaining any identity draft.

Former quantities, five-card opening receipts, unclaimed signings, global packs and global reward history remain in the read-only legacy payload. No allocation or conversion is assumed. Old processed wins remain deduplicated. Unprocessed eligible victories belong to the saved match team. The owner must decide the future disposition of archived resources and partial global progress.

For excess occupancy the Coach explicitly selects active professionals. Keep the current campaign and any team with a saved match. The same write stores the entire original save string in archive. No rotation or recovery UI for inactive teams is commissioned. If storage cannot hold the archive the original remains unchanged.

## Personalised Locker Room

CA.7G.2A accepted The War Room. CA.7G.2B passed 10/10 owner checks at a1ebd4627f3d9574b294105600aeb740bc0eb7d2. The selected slot resolves to the saved team ID and club. Back returns to the Main Menu in normal play. The room reuses the fitted name, custom emblem renderer or original legacy mark, professional tally and inspectable ten-card fan. Trade Packs resumes an offer before opening another pack. Compete opens the existing professional match route. A checkpoint or result locks trading and disbandment for its team. The shared three-press control asks about permanent disbandment on its second step.

The locker scene decodes the [approved J.4E.1 painting](../design/references/ca7/locker-j4e1/README.md) as AVIF with a WebP fallback. Both lossless masks must also decode before entry. CSS supplies the live inks on banners, locker stripes, floor lanes and towel trim. Warm cabinet light stays independent. Reused steam and coloured light spill pause on visibility changes and remain static or absent with reduced motion. No honours are displayed. The owner retired CA.7G.3 Team History and Statistics. The Showcase and Locker Room retain the professional record. Qualifying records remain saved. The archive icon on the Main Menu opens the legacy notice independently of team selection. Trade Packs and Compete sit side by side above the bottom-aligned roster.

Use [?dev=progression&fixture=showcase&locker=1](https://grcyber101.github.io/bloodzone/?dev=progression&fixture=showcase&locker=1) and confirm development save replacement. Slots 1–3 exercise inventory, pending offers and a wide international logo respectively. Use showcaseLocker or showcaseSuspended with locker=1 for a new team or a saved match. Use showcaseLegacy with locker=2 for a long name and legacy symbol. Only the development shell accepts this shortcut.

Run node scripts/check-locker.cjs with the Chromium setup below. It checks four portrait sizes, marks, names, colours, fan inspection, navigation, match locks, confirmation, reduced motion, simulated visibility changes and isolated saves. Validation passed across 490 automated tests, the production build and Chromium Locker Room, Showcase and trade checks at the review gate. Physical devices and exhaustive logo combinations remain owner playtest work.

## Physical Trade Packs

CA.7H.1 art direction accepted. Owner accepted CA.7H.2 and CA.7H.2R at `baa5c71ec471653e4396e3ab4905b89c53a56295` following 8/8 refined opening checks. CA.7G.4 is deferred. Team History remains retired. Live Arena and Match Results remain deferred.

Trade Packs opens the existing recruitment bay without spending inventory. For a sealed pack the foil scene preloads the shared bay, both transparent WebPs and all 25 possible faces through the bounded Pixi print cache. A single generated cyan wrapper painting is separated along a ragged seam into sleeve.webp and seal.webp. The official logo remains independent. Tap, Enter or Space invokes the existing openPack write. Only a successful write reveals the saved cards. Entry with an unresolved offer skips the wrapper entirely. No new save fields or rewards.

CA.7H.2R plays a single 2.5-second opening after the offer is saved. The wrapper lifts and reflects the light, the seal tears at half a second and four card backs emerge at 0.9–1.2 seconds. The sleeve drops in front of them. The fan turns over from 1.58 seconds and lands on the measured, temporarily inert offer grid. The card faces come from the saved opportunity. Resizing remeasures the grid at the current playback time.

The effects bus plays one synthesised score with a rising pickup, foil rip, drum impact, four notes timed to the deal and a short brass chord. Animation and audio pause off air and stop on exit. Reduced motion goes straight to the offers. The first visit may take longer to prepare all possible faces. Back before opening preserves inventory. After the write, leaving or refreshing preserves the offer. Declining returns directly to the room. A successful trade uses Return to Team after the celebration.

At [?dev=progression](https://grcyber101.github.io/bloodzone/?dev=progression), select singlePack, severalPacks, pendingPackReceipt, packFailure (one failed write), packInterrupted (saved reveal), packAccepted or packDeclined, then choose the registered team on the Main Menu. Use showcaseSuspended with locker=1 for a match lock. Run scripts/check-foil.cjs and scripts/check-trade.cjs with the Chromium setup above.

## Diagnostics

Use Qualified! for the live studio route, Mandatory Elite trade for direct selection, Trade Table for duplicate positions 4 and 9, completed signing for identity and failed save for a one-shot retry. Resume a saved offer from the Locker Room or open a Core Trade Pack there. Run node scripts/check-trade.cjs against Vite on port 5173 with playwright-core available and CHROME_PATH pointing to Chromium.

Open [?dev=progression](https://grcyber101.github.io/bloodzone/?dev=progression). Try Qualified!, Mandatory Elite trade, registration in progress, all three slots, two independent open packs and pending or processed victory. Open each team’s Locker Room for its inventory. Replacing fixtures resets the isolated match slot. Simulate reward failure and retry with the switch off. Production saves remain separate.
