# CA.7G.4B.1 · Founding franchise register

The owner approved the names, Coaches, ordered colours, personalities, tactical philosophies and initial tiers. The owner formally accepted all twelve logos and G.4B.1 at `75a27e0f53e9c3d995853c1fe487d24b131b4830` with 8/8 checks. The [typed catalogue](../src/engine/franchises.ts) is the single runtime source. Permanent IDs exclude competitive standing. The [Franchise Lab](https://grcyber101.github.io/bloodzone/?dev=franchises) is independent of Coach storage and competition assignment.

## Identity and logo plates

Colours run primary then secondary. Components run foundation, background, decoration and insignia using the [Coach library](../docs/EMBLEM_LAB.md).

Tier | Franchise | Coach | Colours | Components
---|---|---|---|---
1 | Bad Company | Rex Black | crimson / navy | shield · hazard · blades · skull
1 | Meat Market | Benny Butcher | pink / lime | ring · burst · pincers · squid
1 | Orion Comets | Johnny Nova | cobalt / gold | diamond · stripes · orbits · comet
1 | Public Enemy | Zero | crimson / glacier | triangle · burst · bolts · fist
2 | Cinder City Kings | Cassian Gold | crimson / gold | kite · quarters · laurels · cat
2 | Heavy Industry | Director K-9 | orange / navy | cog · hazard · exhaust · worker
2 | Neon Saints | Lux Valentine | turquoise / pink | badge · rings · wings · seer
2 | Iron Borough | Marta Forge | navy / orange | hex · chevrons · chains · helmet
3 | Dead Air | The Operator | violet / glacier | ring · rings · bolts · lich
3 | Vesper Vipers | Silas Venom | lime / violet | diamond · split · none · serpent
3 | The Congregation | Father Malachi | navy / gold | kite · cosmos · rays · eye
3 | The Last Colony | Commander Vale | glacier / navy | shield · stripes · none · raptor

## Character and future playing style

- **Bad Company** — Disgraced professionals, mercenaries and athletes nobody else will sign. Aggressive close combat.
- **Meat Market** — A grotesque commercial enterprise that treats its Players as disposable merchandise. Relentless offensive pressure.
- **Orion Comets** — A hugely popular traditional franchise celebrated for spectacular sporting performances. Fast attacking play.
- **Public Enemy** — An anarchic, anti-establishment team with a fiercely loyal underground following. Disruption and unpredictable tactical combinations.
- **Cinder City Kings** — The glamorous sporting establishment. Wealthy, arrogant and accustomed to winning. Balanced sporting excellence.
- **Heavy Industry** — A corporation's team of industrial machines repurposed for arena combat. Heavy armour and brute force.
- **Neon Saints** — Extravagant media personalities who approach arena combat as performance art. Technical ranged combat.
- **Iron Borough** — A working-class franchise representing a sprawling industrial settlement. Resilience and counterattacks.
- **Dead Air** — An enigmatic franchise associated with pirate broadcasts and unexplained disappearances. Battlefield disruption and control.
- **Vesper Vipers** — Flashy, calculating sporting celebrities with a reputation for humiliating opponents. Mobility and precision.
- **The Congregation** — A mysterious religious order that considers arena combat an act of devotion. Defensive synergy and protective formations.
- **The Last Colony** — A resourceful team representing a remote settlement fighting for recognition. Adaptability and efficient play.

These are creative briefs only. G.4B.2 uses provisional squads and existing tier AI profiles. Revisit detailed roster building and competitive balancing during or after Stage 3 once the Core Set stabilises. Only suspended G.4A matches keep temporary opponents.

## Review notes

- Cinder City Kings uses gold alien laurels around a roaring sabre cat. The library lacks a separate crown. Meat Market's commercial mascot uses the squid and pincers. Bad Company uses the existing armoured skull and blades without extra scarring.
- Dead Air suggests broadcast interference with a circular dial, bolts and spectral sorcerer. Heavy Industry is an orange gear and exhaust silhouette. Iron Borough uses the inverse palette with a dark helmet and crossed chain links. The Last Colony carries a steel raptor on a protective shield.
- The Lab uses the same four-ink renderer, poster colour matrix, printed artwork, fitted names and navigation geometry as My Teams. The diagnostic replaces records and inventory with Coach and design notes. At 32px prioritise silhouette and contrast over fine laurel or machinery detail.

## G.4B.2 · Provisional roster register

[Canonical compositions](../src/engine/franchiseRosters.ts) use Core Set IDs independently of the permanent identity catalogue. Open a team link to initialise a development test. Load fixture → Replace development save → My Teams → Enter Locker Room → Compete. Use the first club for three available packs. Choose Play Scrim or confirm the indicated stake. Each fixture replacement resets only the isolated playtest save.

Franchise diagnostic | Tier | Ten cards
---|---|---
[Bad Company](https://grcyber101.github.io/bloodzone/?dev=progression&fixture=competition&sponsor=1&opponent=bad-company) | 1 · Easy | Rogue ×2, Brawler ×2, Berserker, Gunner, Runner, Firepower, Armour, Medkit
[Meat Market](https://grcyber101.github.io/bloodzone/?dev=progression&fixture=competition&sponsor=1&opponent=meat-market) | 1 · Easy | Rogue ×2, Runner ×2, Brawler ×2, Berserker, Spook, Firepower, Armour
[Orion Comets](https://grcyber101.github.io/bloodzone/?dev=progression&fixture=competition&sponsor=1&opponent=orion-comets) | 1 · Easy | Runner ×2, Spook ×2, Gunner, Brawler, SHOWTIME, Firepower, Energy Shield, Medkit
[Public Enemy](https://grcyber101.github.io/bloodzone/?dev=progression&fixture=competition&sponsor=1&opponent=public-enemy) | 1 · Easy | Rogue, Runner, Spook ×2, Gunner, Brawler, Cryo Blast ×2, Gambit, Firepower
[Cinder City Kings](https://grcyber101.github.io/bloodzone/?dev=progression&fixture=competition&sponsor=1&opponent=cinder-city-kings) | 2 · Normal | SHOWTIME, Captain, Runner, Gunner, Brawler, Enforcer, Medic, Armour, Firepower, Medkit
[Heavy Industry](https://grcyber101.github.io/bloodzone/?dev=progression&fixture=competition&sponsor=1&opponent=heavy-industry) | 2 · Normal | OVERKILL, Juggernaut, Enforcer, Brawler, Rogue ×2, Armour ×2, Energy Shield, Blast Wall
[Neon Saints](https://grcyber101.github.io/bloodzone/?dev=progression&fixture=competition&sponsor=1&opponent=neon-saints) | 2 · Normal | WIDOWMAKER, Sniper, Gunner ×2, Spook, Runner, Bodyguard, Firepower, Energy Shield, Cryo Blast
[Iron Borough](https://grcyber101.github.io/bloodzone/?dev=progression&fixture=competition&sponsor=1&opponent=iron-borough) | 2 · Normal | DEADLOCK, Bodyguard, Brawler ×2, Rogue, Medic, Enforcer, Armour, Medkit, Bunker
[Dead Air](https://grcyber101.github.io/bloodzone/?dev=progression&fixture=competition&sponsor=1&opponent=dead-air) | 3 · Hard | WIDOWMAKER, DEADLOCK, Spook, Gunner, Runner, Rogue, Cryo Blast ×2, Gambit, Firepower
[Vesper Vipers](https://grcyber101.github.io/bloodzone/?dev=progression&fixture=competition&sponsor=1&opponent=vesper-vipers) | 3 · Hard | VIPER, SHOWTIME, Spook ×2, Runner, Rogue, Gunner, Firepower ×2, Energy Shield
[The Congregation](https://grcyber101.github.io/bloodzone/?dev=progression&fixture=competition&sponsor=1&opponent=the-congregation) | 3 · Hard | DEADLOCK, OVERKILL, Captain, Bodyguard, Medic, Rogue ×2, Armour, Medkit, Energy Shield
[The Last Colony](https://grcyber101.github.io/bloodzone/?dev=progression&fixture=competition&sponsor=1&opponent=the-last-colony) | 3 · Hard | VIPER, WIDOWMAKER, Captain, Gunner, Brawler, Medic, Rogue, Armour, Cryo Blast, Medkit

Use [Franchise Lab](https://grcyber101.github.io/bloodzone/?dev=franchises) → select logo → Roster to inspect the same ten cards in register order. Profile returns to the original poster. Matches shuffle the order at commitment. The Lab has no Coach save access.

## G.4B.2 owner checklist

Owner accepted G.4B.2 at `5f888e013dcde48ad2d0cdeb06ae520628ab6426` with all eight checks passed.

- [x] Review each roster, including duplicates, and skim the fan. Return to Profile.
- [x] Try a targeted Scrim and verify the opponent name, Coach, colours and mark. Check the record and packs stay unchanged.
- [x] Check one wager per tier. Reload without replacing the fixture, then resume. Verify opponent and stake remain fixed.
- [x] Finish or forfeit and check exactly one settlement. Verify an existing G.4A suspension if available.
- [x] Confirm normal entry has no opponent selection. Approve the integration before G.4C.

Run `node scripts/check-franchises.cjs` with CHROME_PATH and playwright-core against local Vite or BASE_URL. Optional CAPTURE outside Git and sharp produce review sheets and posters. The check covers all twelve posters and inspectable hands, navigation and storage isolation.
