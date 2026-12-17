# TP.1 — Team-centric Progression

The owner formally accepted TP.1 Team-centric Progression at `f641c13668523b6db152d716a354fb0bdd22cd3e` on 17 December 2026 after all 12/12 checks passed.

Three numbered slots exist per local Coach. Vacancies are implicit. One campaign reserves the first available slot during the opening broadcast, recruitment, review, Qualifying and registration. Defeat releases it even while the result is pending. Disbanding removes the team's resources. No transfers or refunds. In My Teams, use the three-press control for a professional team or incomplete draft. The stadium retains the campaign control.

## Save and trade contract

The existing Coach key now writes v9. The campaign owns its slot and stable ID. For new promotions the ID becomes the professional team ID. Each professional record retains immutable founding history and original roster separately from its ten active cards. A matching club record holds the slot, unopened inventory, processed victory receipts, reward counter and optional outstanding offer.

The tenth win stores four distinct Elite offers with the result. Acknowledge the result and choose Register This Team! to enter Reveal the Elites!. A confirmed exchange stores only the incoming Elite and outgoing position until identity registration promotes the resulting roster in the same slot. No extra signing follows.

Every three professional wins by one team earn one Core Trade Pack. Opening spends one and creates four distinct Core Set offers excluding roster Elites. An insufficient pool leaves the inventory intact. Decline Transfer → Really decline? → Confirm discards all four without refund. Only optional packs allow this. Both signing and pack recruitment use [teamProgress](../src/engine/teamProgress.ts) and the Core roster validator. Selections are local until explicit confirmation. Only the current offer object and owner can commit. The other nine positions stay unchanged.

The [session](../src/ui/draft/draftNightSession.ts) checks the durable match checkpoint for the earning team and eligibility. Receipts suppress duplicate credit. A suspended match or pending result blocks trading and disbanding for its team. Finish or abandon the match and resolve the result first. Coach writes compare the expected raw value and replace one record. Separate browser keys and simultaneous tabs do not provide transactional locking. Use one tab. Storage remains browser-local.

## CA.7F.3 — Universal Trade Experience

[Recruitment](../src/ui/teams/Recruitment.tsx) takes the owning roster and saved opportunity. The studio and My Teams both enter Trade Offers with the same four saved choices. Future physical Trade Pack opening can hand off here too. Hold an offer to inspect it or press I when focused. Tap to move it straight into Incoming. Tap a Team Roster card to deal it into Outgoing, hold to inspect or drag it to the slot. The fan closes to nine and Trade appears once both slots are filled. Tap Outgoing to return that exact card to its original position. Back restores the four offers. Release outside to cancel. The Trade Table keeps both indices local. Trade arms the button. Confirm validates and saves before the celebration. The completed fan links to Create Team Identity! or Return to Team.

The optional v9 registrationStep marks broadcast before the finale and review after the signed exchange. The automatic hand-off durably clears broadcast. An open offer then resumes at selection. Create Team Identity! clears review. Existing signed saves without a marker resume identity. Dialogue, tentative choices and animation clocks are transient. Interrupted professional celebrations leave the updated team in My Teams. A failed confirmation keeps the unresolved opportunity for retry.

## Migration and decisions for owner review

Versions 1–8 use the previous validators. Stable registration order assigns existing slots, then the campaign. Active rosters survive independently even if archived quantities differ. Pre-editor saves use their single roster for both roles. The first successful mutation writes v9. Original two-Elite campaigns proceed directly to identity because only three other Elites exist. Older qualified Foundations campaigns prepare offers once on signing entry, retaining any identity draft.

Former quantities, five-card opening receipts, unclaimed signings, global packs and global reward history remain in the read-only legacy payload. No allocation or conversion is assumed. Old processed wins remain deduplicated. Unprocessed eligible victories belong to the saved match team. The owner must decide the future disposition of archived resources and partial global progress.

For excess occupancy the Coach explicitly selects active professionals. Keep the current campaign and any team with a saved match. The same write stores the entire original save string in archive. No rotation or recovery UI for inactive teams is commissioned. If storage cannot hold the archive the original remains unchanged.

## Diagnostics

Use Qualified! for the live studio route, Mandatory Elite trade for direct selection, Trade Table for duplicate positions 4 and 9, completed signing for review and failed save for a one-shot retry. Resume a saved offer from My Teams or open a Core Trade Pack there. Run node scripts/check-trade.cjs against Vite on port 5173 with playwright-core available and CHROME_PATH pointing to Chromium.

Open [?dev=progression](https://grcyber101.github.io/bloodzone/?dev=progression). Try Qualified!, Mandatory Elite trade, registration in progress, all three slots, two independent open packs and pending or processed victory. Use My Teams for team inventory. Replacing fixtures resets the isolated match slot. Simulate reward failure and retry with the switch off. Production saves remain separate.
