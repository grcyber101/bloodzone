# TP.1 — Team-centric Progression

Three numbered slots exist per local Coach. Vacancies are implicit. One campaign reserves the first available slot during the opening broadcast, recruitment, review, Qualifying and registration. Defeat releases it even while the result is pending. Disbanding removes the team's resources. No transfers or refunds. In My Teams, use the three-press control for a professional team or incomplete draft. The stadium retains the campaign control.

## Save and trade contract

The existing Coach key now writes v9. The campaign owns its slot and stable ID. For new promotions the ID becomes the professional team ID. Each professional record retains immutable founding history and original roster separately from its ten active cards. A matching club record holds the slot, unopened inventory, processed victory receipts, reward counter and optional outstanding offer.

The tenth win stores four distinct Elite offers with the result. Acknowledgement opens signing. A confirmed exchange stores only the incoming Elite and outgoing position until identity registration promotes the resulting roster in the same slot. No extra signing follows. CA.7F.2 remains in performance diagnostics until CA.7F.3 connects the studio to this step.

Every three professional wins by one team earn one Core Pack. Opening spends one and creates four distinct Core Set offers excluding roster Elites. An insufficient pool leaves the inventory intact. Rejection discards all four. Both signing and pack recruitment use [teamProgress](../src/engine/teamProgress.ts) and the Core roster validator. Selections are local until explicit confirmation. Only the current offer object and owner can commit. The other nine positions stay unchanged.

The [session](../src/ui/draft/draftNightSession.ts) checks the durable match checkpoint for the earning team and eligibility. Receipts suppress duplicate credit. A suspended match or pending result blocks trading and disbanding for its team. Finish or abandon the match and resolve the result first. Coach writes compare the expected raw value and replace one record. Separate browser keys and simultaneous tabs do not provide transactional locking. Use one tab. Storage remains browser-local.

## Migration and decisions for owner review

Versions 1–8 use the previous validators. Stable registration order assigns existing slots, then the campaign. Active rosters survive independently even if archived quantities differ. Pre-editor saves use their single roster for both roles. The first successful mutation writes v9. Original two-Elite campaigns proceed directly to identity because only three other Elites exist. Older qualified Foundations campaigns prepare offers once on signing entry, retaining any identity draft.

Former quantities, five-card opening receipts, unclaimed signings, global packs and global reward history remain in the read-only legacy payload. No allocation or conversion is assumed. Old processed wins remain deduplicated. Unprocessed eligible victories belong to the saved match team. The owner must decide the future disposition of archived resources and partial global progress.

For excess occupancy the Coach explicitly selects active professionals. Keep the current campaign and any team with a saved match. The same write stores the entire original save string in archive. No rotation or recovery UI for inactive teams is commissioned. If storage cannot hold the archive the original remains unchanged.

## Diagnostics

Open [?dev=progression](https://grcyber101.github.io/bloodzone/?dev=progression). Try Qualified!, Mandatory Elite trade, registration in progress, all three slots, two independent open packs and pending or processed victory. Use My Teams for team inventory. Replacing fixtures resets the isolated match slot. Simulate reward failure and retry with the switch off. Production saves remain separate.
