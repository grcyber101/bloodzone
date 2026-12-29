# BLOODZONE · RC2 audit follow-up

The [original review](RC2_END_TO_END_AUDIT.md) describes build 47b4566. This pass addresses R1–R3 and the most visible breaks in broadcast continuity. Keep the game in owner playtest. Hardware, human difficulty and casting decisions remain open.

## Protect the Coach

| Finding | Change | Regression check |
|---|---|---|
| R1 · Unreadable Coach save | Explain the loss of teams, rosters, records, packs, trades, campaign, competition and archives before reset. Focus Keep save, offer the original text for download and guard the second press. Reset only after saving and verifying the exact record locally under `<key>.recovery.<timestamp>` and rechecking the source. Stop on failure or changed data. | Storage tests plus an isolated malformed three-team record on Edge. Checked the 14,682-character download against the source, cancellation, stale data, a failed write and successful backup/reset. Incompatible data stays protected. |
| R2 · Entry module fails | The HTML can offer Retry on an entry failure, or after 12 seconds without a mount. A late successful mount clears it. There is no automatic reload loop. | [Boot check](../scripts/check-boot.cjs) exercised a blocked production bundle and a delayed bundle. The existing draft and preference survived. |
| R3 · Dock covers inspected stats | Clamp the bottom pivot above the dock while keeping the original fan and horizontal tracking. Restore the held preview on resize. | [Live pit check](../scripts/check-live-pit.cjs) verified the visible crests and digits during hold and skim on four phone sizes. The old placement failed this check. Layout tests exercise one, five and ten cards. |

The recovery copy lives on the same browser origin. Keep the downloaded file separately. Storage eviction can remove both copies. The backup does not repair the save or add an import service. A new load still needs the initial HTML. The checks do not prove atomicity across all concurrent tabs.

Settings and How to Play return focus to the invoking control, including with all slots occupied. Game Menu exposes the accessible Pixi match controls by touch. The revised colour grid leaves about 24 CSS pixels per swatch at 320 px. Check with a real thumb. Help clarifies Cover, Ensnared and the once-per-UTC-day sponsorship check. The public description places the sport in its interstellar future.

## Bring the broadcast through the final whistle

- **Contact.** An ivory slash and directional red spray mark damage. A blue fracture distinguishes a broken Shield. Each defeated Player has an independent illustrated ink burst and live KO! lettering. The blow follows the resolved attack direction when known. Reduced motion omits the throw and holds the mark steady. One shared 256 × 256 transparent WebP (34,848 bytes) loads with the arena. The additional physical crack, thud and glass sounds are mixed into existing cached effects, within their existing playback windows.
- **Result.** The professional receipt reuses Collision's team rendering, stadium and colours. Names and Logos come from the match, including the stored opponent snapshot when available. Historic matches with missing opponents use the single-sided layout. Scrim states its lack of consequences. Settled Skirmish shows stake, gross payout and net change. Return to Locker Room is primary. The owner can also choose My Teams, Play Scrim or Main Menu. An outstanding reward keeps the retry path. The result stripe clears the lower team name in the bundled build.
- **Casting.** Three original generated and optimised paintings test distinct species and silhouettes using the same Pixi frames and compact crops as the rest of the league. They add 805,194 bytes if all three are requested. [Character Bible](../design/CHARACTER_BIBLE.md) records the proposals. Normal play retains the existing cast. No rules, AI, balance, economy, save format or approved VIPER artwork changed.

## Review on Pages

1. [Normal match lab](https://grcyber101.github.io/bloodzone/?dev=1) and [alternate cast](https://grcyber101.github.io/bloodzone/?dev=1&cast=interstellar). Hold the first, third and seventh cards. Compare Runner, Brawler and Enforcer. Slide between them without spending a card. Check the bottom row against the dock.
2. [Dense arena](https://grcyber101.github.io/bloodzone/?dev=arena&tactic=dense&cast=interstellar). Check the silhouette and tactical legibility on the back row. At this scale the visor, crest, jaw and lens matter more than the finer ink.
3. [Alternate draft](https://grcyber101.github.io/bloodzone/?dev=progression&fixture=fresh&cast=interstellar) or [three teams](https://grcyber101.github.io/bloodzone/?dev=progression&fixture=proReview&cast=interstellar). **Load fixture → Replace development save** replaces only the development record. Draft picks and pack offers vary. For a result, enter a team's locker and compete. After the whistle, verify the same teams, pack change and return route. Try a second team and a free Scrim.
4. On a real phone, compare damage, absorption and a knockout first muted, then with sound. Try reduced motion, backgrounding, a slow load and a second match after resuming. Use disposable profiles for destructive recovery checks.

## Verification and limits

- Full suite passed **592 tests in 52 files**. Production build passed with the existing Vite chunk warning (about 521 kB entry, 217 kB gzip). Two timed simulations that exceeded their test timeout during parallel browser work passed on the full isolated rerun.
- Windows Edge in disposable Chromium automation contexts, with emulated touch and portrait viewports. Reviewed held cards, the normal and alternative cast, a ten-pick draft and the resulting fan, pack opening, combat and professional receipts. Compared bundled Scrim and Skirmish results at 320 × 568, 360 × 640, 390 × 844 and 430 × 932. A check for the lower name crossing the diagonal outcome banner caught a production CSS transform problem. Combining translation and rotation fixed it.
- [Professional check](../scripts/check-professional.cjs) used the three-team development fixture, actual matches against AI and deliberate passes. Verified Scrim, two-pack defeat, trade, decline, interruption, reload, return to the selected slot and three-pack abandonment. Win, draw and legacy presentations were additionally checked with staged data. Normal progress was separate.
- [Release check](../scripts/check-release.cjs) used a fresh profile, made ten actual picks and deployed through accessible controls. Verified context recovery, interruption during playback, terminal loss to the AI, acknowledgement and return to Qualifying. The recording harness attaches to the resumed document when interruption is enabled. The visual excerpt is silent because the capture codec reported an Opus packet error. Check the mix on hardware.
- [RC2 recovery](../scripts/check-rc2.cjs) passed WebGL and forced Pixi Canvas, failed assets and three re-entries per backend. One match sample measured 16.7 ms median and 16.8 ms p95 frame intervals on this workstation. One canvas remained in play. Heap rose over short repeated entries. This evidence cannot establish sustained mobile performance or absence of leaks.

Use the external Playwright Core setup described by the browser scripts. Run the live pit check against Vite source, and boot, release, professional and RC2 recovery against the production preview. Keep captures outside the repository.

**Owner decisions outstanding.** Approve, revise or decline each casting study. Check physical iOS and Android touch, speech output, audio interruption, slow network, tab eviction and sustained play. Observe first-time and experienced Coaches through qualification and paid matches before deciding on further balance work or general release.
