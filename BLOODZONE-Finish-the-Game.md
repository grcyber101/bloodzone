# BLOODZONE — Finish the game

**One commission for Codex · Single-player v1.0 release candidate · grcyber101/bloodzone**

When I give you this brief, start work in the BLOODZONE repository. Take responsibility for design, implementation, playtesting, fixes and delivery. Bring me back a game I can sit down and play from the main menu. I want my next playtest to be of the whole game.

## Change the working agreement

This is my commission for all remaining work described here, including supporting artwork, sound, UI, balance and release verification. For this commission it supersedes the requirements in AGENTS.md, the roadmap and milestone documents for separate briefs, concept selection, owner playtests and approval between stages. Treat those stages as internal checks. Keep all other safeguards. Record this limited exception in the project's working guidance so a resumed session can follow it. Preserve historical decisions and distinguish Codex verification from owner acceptance.

I confirm **CA.7E.2C passed all nine owner checks** at `3a0717558936175170498db8f48f70aa69a7c095`. Record that and close CA.7E.2 overall alongside 2A (8/8) and 2B (9/9). This is the last owner sign-off before the release candidate.

- Decide routine creative, technical, tuning and QA questions yourself. Try alternatives in the running game, choose the strongest, fix weak results and continue. No more option sheets or requests to type “proceed”. Never stop at an audit, plan, mock-up, one completed milestone or green unit tests.
- Interrupt me only for an indispensable permission, credential or irreversible decision outside this brief that has no safe alternative. Exhaust available approaches and continue independent work first. Ambiguity inside scope is yours to resolve. Prefer the smallest change that creates a complete experience and respects accepted work.
- Keep this mandate and a concise release record in `docs/RELEASE_CANDIDATE.md`, or use the existing release record if one exists. Track verified baseline, remaining work, evidence, decisions, known issues and the next executable step. Commit coherent, tested changes along the way. If a hard session limit intervenes, leave a resumable checkpoint. On resumption read it, check Git and continue without asking me to reconstruct context. Retire the temporary workflow exception at delivery.
- Preserve my changes, secrets, existing saves and unrelated projects. Follow the established validated main/Pages development workflow, subject to granted permissions. Only publish a coherent tested build. No force-push, paid services, new public destinations, store submission or commercial launch. Keep release acceptance with me.

## The finish line

A new Coach can learn the game, draft a credible team, play a thrilling and intelligible match, understand the result and know what to do next. Elimination invites another attempt. Qualification feels like a breakthrough. A returning Coach recognises their franchise, has reasons to risk or spend Trade Packs and can put a changed team straight back into the pit. Every route survives interruption at its supported checkpoints. It feels like one deliberately produced interstellar sports broadcast from the first frame to the last.

Deliver the complete current single-player game. Include presentation, the existing Core Set, AI, balance, onboarding, performance and recovery. Keep Stage 4 expansion for later. No online multiplayer, accounts, backend, monetisation, new currencies, extra leagues, additional card sets, management simulation or revived Team History screen. Keep Labs and supported fallback routes working. Keep reserved modes out of the way of normal play.

## Establish the truth once

Start from current `main`, checking status, remotes, divergence and local work. Use the latest compatible code, tests and accepted decisions. Do not reset to the commit above. Run the baseline, play the actual game and identify which work is already good enough to keep.

| Question | Starting points |
| --- | --- |
| What has been accepted? | AGENTS.md, design/FEATURE_COMPLETENESS.md, design/CREATIVE_BIBLE_CA7.md, docs/GAME_STRUCTURE.md |
| What must it look and feel like? | design/VISUAL_STANDARDS.md, design/CHARACTER_BIBLE.md, design/LIVE_ARENA.md, design/TACTICAL_VISUAL_LANGUAGE.md, approved reference masters and the running scenes |
| What governs progression? | docs/TEAM_PROGRESSION.md, docs/PROFESSIONAL_COMPETITION.md, docs/DRAFT_SERIES.md, src/ui/GameShell.tsx and persistence tests |
| What governs play and balance? | src/engine/, docs/CORE_SET.md, docs/MECHANICS_IMPLEMENTATION.md, docs/AI_COACHES.md, design/FRANCHISES.md, src/simulation/ |
| How should it be verified? | docs/PLAYTEST.md, docs/PROFESSIONAL_REVIEW.md, docs/INTEGRATED_REVIEW.md, docs/ASSET_STREAMING.md and existing scripts |

Resolve stale documentation as part of delivery. In particular, older README and rules material describes 8×12 play and shared collection features. The standard arena is 7×7. Preserve supported older checkpoints at their original dimensions. Team-centric progression and professional competitions supersede the old Exhibition economy. Avoid reviving obsolete tasks from earlier roadmaps.

## Protect the game we have built

**Play.** Coaches control Players. Preserve the shared deterministic engine, private opening plans with five Actions, reveal, initiative, early-turn compensation, deployment restrictions, legal movement, line of sight, action economy, victory and draw rules. Follow the engine's timing distinction between opening setup and combat reinforcements. Keep previews, committed outcomes, AI and replay consistent. Preserve tap and drag play, hold-and-slide inspection, cancellation, the fixed End Turn/Confirm dock and accessible alternatives. Never let presentation alter a match, expose hidden information or advance a save.

**Career.** Keep Foundations First, four offers per pick, ten picks and the ten-win qualification race before three defeats. Draws change neither threshold. Preserve the studio welcome, Qualified and Eliminated paths, mandatory Elite exchange for new qualifiers, identity, registration and existing legacy exceptions. One campaign can reserve one of three slots. Keep each professional team's identity, history, roster, offers and inventory independent. Preserve deliberate disband confirmation, one-for-one trades and the option to decline ordinary offers.

**Competition.** Keep all twelve franchises, Collision, free unlimited Scrims, tiered Skirmishes and Daily Sponsorship. Scrims leave inventory and records unchanged. A stake of one to three unopened packs pays twice the stake gross on victory, returns the stake on a draw and is lost on defeat or forfeit. Keep existing registration and sponsorship eligibility. Preserve saved opponents and rosters. A stale tab, retry or reload must never silently change a choice, reroll an opponent or grant a second reward.

**Identity.** PRIME TIME. NO MERCY. A decadent alternate-1980s interstellar blood sport. Underground science-fiction comic illustration, heavy black inks, bone-white lettering, dramatic colour, rough print texture and sharp broadcast graphics. Use the approved wordmark and existing cast, including Max and Nikki. Keep the grand stadium, masthead scoreboard, dangerous recessed steel pit and shallow frontal perspective. The battlefield is the focal point. Keep real interactive layers, crisp type, physical cards, fanned hands and pop-up inspection. Preserve accepted scenes unless a specific defect needs correction. Use approved assets and create original supporting material where needed. Never flatten a concept image into a playable screen.

**Readability.** The arena is physical. Tactical information is digital. Combat is visceral. Preserve cyan possibilities, yellow proposals, red threats, distinct shapes, movement paths, targeting brackets, forecasts in their original stat positions and immediate turn activation. Show every active condition inside its own card, even in a dense formation. No overflow counts, hidden conditions, mandatory inspection or icons spilling onto neighbours. Keep the game legible with identical team colours and with sound off.

## Complete the remaining work

Use the following as one continuous production assignment. Choose the order that minimises rework.

### 1. Make combat feel like BLOODZONE

Give the physical cards weight. A deployment drops onto steel, the shadow tightens and the tile answers with a short metallic impact. Movement follows the actual route with a slight lift and a decisive landing. A melee strike winds up and drives towards the target before settling back. Ranged fire has readable origin, travel, recoil and impact. Preserve the final grid positions.

Make blocked hits, damage, recovery, status changes, abilities, terrain and eliminations instantly distinguishable. A shield cracking should read differently from a Player losing Defence. Let a decisive KO earn a stronger ink burst, a brief crowd reaction and a visibly vacated square. Show the cause and consequence of chains in engine order. Group simultaneous effects without suggesting a false sequence. Keep speed controls, reduced motion and interruption safe. Aim initially for 80–100 ms per step, 350–550 ms per attack and 500–700 ms for a KO. Tune by playing consecutive turns. Avoid cumulative waits and repetitive camera shake.

### 2. Give the venue a pulse and each match an ending

Use restrained, independently animated spectator groups, stadium lighting, machinery and event-driven crowd responses. Let ordinary turns breathe. Save the biggest reaction for the decisive play. Avoid perpetual sweeps, crowd-strip wobble and effects covering cards.

Stay in the live arena for the finish. Settle the real scoreboard, then use hand-inked Victory, Defeat or Draw lettering, lighting and a short original sting. Aim for a skippable one-to-two-second reveal. Give the Coach time to read the consequence and a clear next action. Show the actual Qualifying record, practice outcome or Skirmish stake, payout and net change as appropriate. Respect existing receipts, acknowledgement and return routes. Do not pay on animation completion or stack two celebrations for the same event. Preserve the special tenth-win and third-defeat sequences.

### 3. Finish the Core Set, opponents and balance

Review all 25 active cards individually and in combination. Keep the 12 Standard Players, five Elites, three Arena cards and five Specials, stable IDs, roster legality and zero-or-one innate Player ability. Keep prototypes and reserved designs separate. Check illustrations in hand, inspection and combat. Finish missing or provisional production art where necessary using the Character Bible and VIPER quality benchmark. Each card should be recognisable at phone size. Keep approved identities intact. Match rules text, costs, targeting, icons and previews to actual effects.

Review all twelve franchise lineups for distinctive play, legal openings, counterplay and meaningful difficulty progression. Exercise AI deployment, positioning, use of terrain, abilities, spending, finishing and avoidance of stalls. Never give AI access to private information. Resolve ambiguous live interactions consistently with established mechanics and add regression coverage.

Use the existing seeded simulator on the standard board before tuning. Compare mirrored seats and initiative, representative draft strengths, styles, all franchise tiers and full qualifying runs. Record seeds, sample sizes, first-mover advantage, match length, draws, timeouts, qualification rates, card usage and outliers. Count only completed series when quoting qualification rates. Report interrupted series and simulation timeouts separately from engine draws. Investigate outliers in real matches. Recheck changes against the same seeds and fresh seeds. AI results alone cannot establish human enjoyment.

You may tune card costs, values, AI valuations, tactics and provisional franchise rosters where the evidence supports it. Prefer small reversible changes. Keep a concise before/after rationale. Preserve existing saved matches and validate older saves against any catalogue changes. Do not redesign the rules or economy to force a target win rate.

### 4. Finish sound, music and the first-time experience

Audit existing cues before adding more. Complete the electronic identity with original electro-funk, analogue/FM textures, industrial arena rhythm and quieter team-management music. Carry a recognisable original theme through key moments. Finish presenter vocalisations, card handling, impacts, abilities, crowd, results and transitions. Reuse strong existing stings. Prevent clipping, overlapping loops and repeated one-shots. Preserve captions, independent levels, mute, sound unlock, pause/resume and silent play. Verify actual audio where possible. Record any listening limits honestly.

Walk the normal entry path as a first-time Coach. Teach drafting, Actions, setup, activation, confirmation, forecasts, victory, qualification, risk and trading where the player needs them. Use concise contextual help and accurate How to Play content. Preserve the pace for returning Coaches. Remove dead ends, confusing labels, broken links, dev-only leakage and placeholder copy from the ordinary journey. Preserve skippable broadcasts and the existing portrait/CRT treatment.

### 5. Make it reliable on a phone

Retain PixiJS for new game presentation, React shell, TypeScript engine and maintenance-only HTML fallback. Keep LAN access on 0.0.0.0:5173. Stream assets by scene, preserve readiness and retry behaviour, release unused resources and suspend hidden work. Target smooth 60 fps on capable phones. Measure frame times, memory and retained canvases over repeated matches and scene changes. Investigate leaks and exercise WebGL context loss, restoration and fallback where supported. Check focus, hit areas, safe edges, long names, text contrast and collisions. Preserve local saves, migrations and explicit recovery. Do not clear real player storage to make a test pass.

## Prove it before handing it back

Use Node 24 LTS and the repository lockfile. Run focused checks during development. Run the full suite and production build again on the final revision. Use the production preview as well as development mode. Extend existing automation for new behaviour.

```sh
npm ci
npm test
npm run build
npm run simulate -- --help
npm run simulate -- --experiment core --seed 7781 --matches 48 --mirror yes --summary-only
npm run simulate -- --experiment series --seed 7781 --matches 48 --summary-only
npm run preview
```

Those simulation commands are starting samples. Scale and vary them to support the conclusions. Inspect prerequisites for scripts/check-turns.cjs, scripts/check-tactics.cjs and scripts/check-live-pit.cjs. Adapt paths or use equivalent browser automation when necessary. Use isolated browser profiles and development fixtures. Never confuse a fixture jump with playing through the real route.

| Play through | Required evidence |
| --- | --- |
| Fresh start | Normal URL, help, draft all ten, inspect, reload, commit setup and play a complete live AI match through the result into the next decision. |
| Both campaign endings | Exercise victory ten, defeat three, draw, interrupted registration, mandatory signing, identity and entry to the correct Locker Room. Verify resumption, slot release and exactly-once registration. |
| Professional loop | Play a Scrim and a staked match. Cover all stakes and outcomes, forfeit, sponsor eligibility, empty inventory, pack reveal, reload, trade, decline, three full slots and intentional disband on disposable saves. |
| Match integrity | Dense adjacent Players with multiple effects, blocked attack, ranged and melee, chained KO, rapid input, fast playback, reduced motion and muted play. Compare forecasts and committed state. |
| Recovery | Reload during playback, result, offer and signing. Check stale saves, failed writes, older checkpoints, tab hiding, resize, renderer failure and retry. Check no duplicate costs, credits or lost teams. |
| Presentation | Review actual captures at 320×568, 360×800, 390×844, 430×932 and desktop portrait framing. Check landscape guard, touch and keyboard. Review combat in motion. Separate emulation from real hardware and listening tests. |

Fix failures and rerun affected journeys. A release candidate needs passing tests and build, playable normal routes, working saves and settlement, complete in-scope content, readable mobile presentation and no known progress blockers or high-impact regressions. Never weaken a check to get a pass. Report unavoidable gaps precisely. Do not describe missing required work as finished.

## Bring it back once

Update the running instructions, rules, release record and relevant roadmap entries. Keep evidence concise and reproducible. Check the final Git state and the normal GitHub Actions deployment when permitted. Verify the deployed build identity and smoke-test the public entry if accessible. Distinguish local, pushed and deployed revisions.

Give me one short handover with the playable link or exact local launch command, commit and deployment status, what changed, key tuning decisions, evidence and remaining limitations. Include a short representative gameplay capture if practical. If blocked, state the exact remaining dependency and what is ready. Leave me free to play the game as a Coach. I will make the final release decision.
