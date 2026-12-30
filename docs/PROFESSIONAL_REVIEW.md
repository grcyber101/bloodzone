# CA.7G.4D · Integrated Professional Competition Playtest

CA.7G.4D was accepted by the owner at `86263b238d6e85aa89d9881c564a527713c7c1ba` with 8/8 checks passed. Professional Competition is complete. The owner accepted G.4C.3 at `73f7c73f4d8e14955304bf769287631986aa1bd2` with all eight checks passed. All preceding Professional Competition milestones are accepted. This review uses the [existing rules and transaction boundaries](PROFESSIONAL_COMPETITION.md).

## Owner playtest

1. Open [three stocked franchises](https://grcyber101.github.io/bloodzone/?dev=progression&fixture=proReview&sponsor=1). Select **Load fixture**, then **Replace development save**. This replaces the isolated progression and match slots only. It does erase earlier development playtest progress.
2. Choose a registered team on the Main Menu, then Compete in its Locker Room. Each club has a distinct ten-card roster with an Elite. The records below are fixture data.
3. Use [resume development play](https://grcyber101.github.io/bloodzone/?dev=progression&sponsor=1) in the same browser and origin between sessions. Keep the sponsor parameter for daily checks. To reset, repeat step 1. For a quick empty-inventory check use [the sponsorship fixture](https://grcyber101.github.io/bloodzone/?dev=progression&fixture=competition&sponsor=1), which replaces the stocked fixture.

| Slot | Franchise | Victories / defeats / draws | Packs |
|---|---|---|---:|
| 1 | Void Reapers | 8 / 2 / 0 | 16 |
| 2 | Iron Vipers | 6 / 3 / 1 | 14 |
| 3 | 星雲 Midnight Raiders | 2 / 4 / 2 | 12 |

## Evidence and findings

**Browser gameplay.** In Edge mobile emulation, automation selected a Player, deployed and committed through the arena’s accessible controls. It passed turns until the assigned AI defeated the lone Player. The engine determined both outcomes. This exercises actual gameplay but does not evaluate competitive strategy or balance.

- At 320 × 568 the Void Reapers played a Scrim. The defeat left all records and inventory unchanged. One accepted trade and one decline took the club from 16 to 14 packs.
- At 430 × 932 the Iron Vipers traded, then fielded the changed roster in a two-pack Skirmish. The defeat left 11 packs and added one loss. Both runs reloaded after deployment, on a human combat turn and at the result, then recovered through another team's Locker Room.
- The Midnight Raiders opened a pack, recovered its offers, traded and checked the new lineup on commitment. Reopening an armed confirmation left the wager uncommitted. A subsequently confirmed three-pack wager followed by abandonment left eight packs and one additional loss.
- Each accepted trade survived an immediate reload. Inspection, four offers, permanent replacement, decline without refund and unchanged neighbouring clubs were checked against the development save.

**Controlled simulation.** One in-memory Coach document passed 45 consecutive commitments and repeated storage restores. Three rounds rotated all three clubs through every stake. Each club played three free Scrims and twelve Skirmishes. The test selected matchmaking rolls covering all twelve franchises. It used real setup and settlement code with staged survivor lists to force victories, defeats and draws, plus explicit abandonment. These are controlled outcomes, not 45 manual matches.

| Across all clubs | Verified effect |
|---|---|
| 9 Scrims | No inventory, reward or record change, repeatable without a stake |
| 9 Skirmish wins | One debit each, gross returns of 2, 4 and 6 by tier |
| 9 draws | Full stake returned once and one draw recorded |
| 9 defeats and 9 abandonments | No refund, one defeat each |
| 18 opened packs | Nine accepted replacements and nine declines. Four valid distinct offers per opening. No rerolls on restore |

With sponsorship excluded from this ledger, each club spent six packs on openings and lost six net through wagers. Final balances were 4, 2 and 0. Each following match used the current roster. Identity, Elite uniqueness, independent clubs and duplicate callback rejection were checked throughout.

**Recovery and economy.** A controlled clock crossed midnight UTC with three outstanding offers, one active stake, one empty eligible club and one stocked club. Only the eligible team gained a pack. Repeated checks, clock rollback, later forfeiture and next-day eligibility preserved the offers and day markers. Existing tests cover missed days, unaffordable wagers, blocked settlement and dismissal writes, stale saves, full slots, disband locks and legacy checkpoints. A failed payout write leaves the preceding checkpoint available for retry. Results and rewards persist together.

Browser interruption tests blocked a commitment write, stalled Collision artwork before reload, reloaded during playback, simulated a hidden document, muted audio and injected preparation and animation failures. An unsuccessful commitment stayed out of the arena. All post-commit paths retained the original opponent, stake and battle. Resumption bypassed Collision. Production storage sentinels were unchanged.

**Functional defect corrected.** Recovering slot 1’s result via slot 2 then choosing My Teams selected slot 2. GameShell now gives the outstanding match owner priority when opening competition. The browser regression checks the selected slot after acknowledgement in both directions. No saved record or inventory correction was needed.

**Presentation.** The short and tall Locker Rooms kept the cabinet clear, actions readable and fan accessible. The carousel, team colours and two-sided Collision art remained recognisable through arena entry. Motion, reduced motion, immediate skip and natural handoff were exercised across 320 × 568, 360 × 640, 390 × 844 and 430 × 932. No critical defect or presentation regression was observed. The earlier extra My Teams step has since been removed. Results offer return to the Locker Room or Main Menu.

## Reproduction and limits

Run `npm test` and `npm run build` (535 tests passed and build succeeded). With Vite on port 5173 and Playwright Core available, set CHROME_PATH to Chromium or Edge. BASE optionally selects the deployed site. EVIDENCE optionally points outside Git.

```text
node scripts/check-professional.cjs
node scripts/check-compete.cjs
node scripts/check-collision-entry.cjs
node scripts/check-locker.cjs
```

Physical device performance, speaker timing, browser process eviction and simultaneous multi-tab writes remain unverified. Local saves depend on browser storage and device time. Hidden-tab simulation and injected write failures cannot reproduce every OS interruption. Browser opponents and offers can vary.

**Deferred development.** Live Arena artwork, tactical effects, combat spectacle, Living Arena presentation, Match Results artwork, persistent Coach profiles and human names, Core Set design and balance, franchise roster balancing, multiplayer, leagues and tournaments remain separate commissions.

## Owner acceptance checklist

- [x] Switch among all three teams and check identities, rosters, records and stock.
- [x] Repeat Scrim including at zero packs. Confirm no consequences.
- [x] Check stake availability, tier, one deduction and the correct Collision caption.
- [x] Compare skip and automatic entry, sound, pacing and the arena identities.
- [x] Interrupt deployment and combat. Resume the same match without Collision.
- [x] Check result acknowledgement, returns, forfeiture, records and return to the owning franchise.
- [x] Open, interrupt, decline and accept trades. Field the changed roster and check the other clubs.
- [x] Check daily sponsorship, suspended team locks, portrait readability and normal save isolation.
