# CA.7G.4B.1 · Founding franchise register

The owner approved the names, Coaches, ordered colours, personalities, tactical philosophies and initial tiers. Logo combinations await visual approval. The [typed catalogue](../src/engine/franchises.ts) is the single runtime source. Permanent IDs exclude competitive standing. The [Franchise Lab](https://grcyber101.github.io/bloodzone/?dev=franchises) is independent of Coach storage and competition assignment.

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

These are creative briefs only. G.4B.2 requires separate approval to attach provisional ten-card squads. Revisit detailed roster building and competitive balancing during or after Stage 3 once the Core Set stabilises. Current opponents remain the temporary G.4A squads.

## Review notes

- Cinder City Kings uses gold alien laurels around a roaring sabre cat. The library lacks a separate crown. Meat Market's commercial mascot uses the squid and pincers. Bad Company uses the existing armoured skull and blades without extra scarring.
- Dead Air suggests broadcast interference with a circular dial, bolts and spectral sorcerer. Heavy Industry is an orange gear and exhaust silhouette. Iron Borough uses the inverse palette with a dark helmet and crossed chain links. The Last Colony carries a steel raptor on a protective shield.
- The Lab uses the same four-ink renderer, poster colour matrix, printed artwork, fitted names and navigation geometry as My Teams. The diagnostic replaces records and inventory with Coach and design notes. At 32px prioritise silhouette and contrast over fine laurel or machinery detail.

## Owner checklist

- [ ] Check all three tiers, Coaches and ordered swatches against the register.
- [ ] Compare silhouettes with the 32px switch, especially the two industrial teams and two skeletal teams.
- [ ] Select each team and check the full poster, name, Coach and philosophy. Use the arrows or keyboard to compare neighbours.
- [ ] Review the Kings' laurel substitute and Dead Air's signal motif. Identify any combinations to revise.
- [ ] Approve the twelve logos explicitly before commissioning G.4B.2.

Run `node scripts/check-franchises.cjs` with CHROME_PATH and playwright-core against local Vite or BASE_URL. Optional CAPTURE outside Git and sharp produce one combined sheet, three tier sheets and twelve WebP posters from 390 × 844 Chromium at DPR 2. The test checks rendered ink, navigation, labels and isolated storage.
