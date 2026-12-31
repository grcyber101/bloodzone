import type { CorePlayerId } from "../engine/coreSet";

type Profile = { role: string; code: string; story: string; play: string };

export const profiles: Record<CorePlayerId, Profile> = {
  "core-001": {
    role: "Runner", code: "JETT",
    story: "Three claw marks on the steel. That’s how the turquoise sprinter signs an autograph.",
    play: "Open with Jett. Sprint four tiles on your first turn to strip a Shield, then let the big gun take the shot.",
  },
  "core-002": {
    role: "Rogue", code: "KIP",
    story: "The little glider hands the ref a broken cuff. Gold fang. Big grin. Wrong wrist.",
    play: "Four damage for one Action if you can get close. Leave Kip around a blind corner where speed matters less.",
  },
  "core-003": {
    role: "Gunner", code: "GILL",
    story: "The terraces clap three beats. The old dockside bandleader plays the fourth on a rotary cannon.",
    play: "Hit Luma through Shield to cut her escape to one tile. Keep your distance. Two clean hits of four drop Gill.",
  },
  "core-004": {
    role: "Brawler", code: "BRON",
    story: "Three eyes on the punch. The fourth stays on the camera. Fans count fresh dents in the chrome after every match.",
    play: "Let Bront take the first shot. Counter hits back even through his own Shield. A knockout cuts the reply short.",
  },
  "core-005": {
    role: "Sniper", code: "IRIS",
    story: "The mantis shoots in ivory evening tails. When that cobalt eye closes, even the away end goes quiet.",
    play: "Take a clear lane across the entire pit. Pick Velvet for protection or Rook for the seventh point of damage.",
  },
  "core-006": {
    role: "Juggernaut", code: "MA",
    story: "The basalt veteran clocks in, walks through a sponsor’s hoarding and bills the league for overtime.",
    play: "Eight Attack at full health. Let Ma hold the middle while a cheaper teammate chases anyone outside her reach.",
  },
  "core-007": {
    role: "Bodyguard", code: "VELV",
    story: "Gill’s old doorman still wears the dinner jacket. Six arms, twelve rings, one name on the guest list.",
    play: "Keep Iris beside him to deny direct shots. Freezing Velvet leaves Cover intact. Cryo Blast can still hit Iris.",
  },
  "core-008": {
    role: "Captain", code: "RAYE",
    story: "One red glove goes up. The derby pack breaks. The upper galleries still whistle her old orbital league call.",
    play: "Two Actions let Rook open beside Iris. Inspire turns six damage into a lethal seven against Luma. Both are exposed.",
  },
  "core-009": {
    role: "Berserker", code: "FEED",
    story: "The punk drummer plays a hollow carapace. Each new crack changes the pitch. The crowd drums it back.",
    play: "Take a hit and swing for eight against Gill. Armour keeps the wound. A full heal costs you the extra punch.",
  },
  "core-010": {
    role: "Enforcer", code: "BELL",
    story: "The timekeeper climbed into the pit. Now a hit on that brass gauntlet rings the bell for round one.",
    play: "Lead with Shield against a big gun and return fire from three tiles. A cheap opening hit can waste that protection.",
  },
  "core-026": {
    role: "Spook", code: "LUMA",
    story: "The silk moth lands, turns to the stadium screen and waves at herself still in midair.",
    play: "Borrow a firing lane, shoot and slip two tiles back into Cover. Watch Gill. One hit halves your Retreat.",
  },
  "core-027": {
    role: "Medic", code: "DOC",
    story: "The frills open. The smile widens. The patient smiles back, right up to the moment the injector clicks.",
    play: "Hold Doc until a teammate needs four Defence back. Rally works on arrival, so the patient can act straight away if ready.",
  },
  "core-011": {
    role: "Elite", code: "VIPE",
    story: "The stunt circuit banned that slide. Now she counts the sparks off her Shield and grins down the lens.",
    play: "Spend the Shield to cross a firing lane. After it breaks, a single clean hit from SHOWTIME ends the stunt.",
  },
  "core-012": {
    role: "Elite", code: "SHOW",
    story: "The lionfish in the star jacket takes a bow, then points both cameras at the rookie.",
    play: "Deploy second. Give Iris a permanent seventh point of Attack. Unlike Rook, SHOWTIME can then leave her side.",
  },
  "core-013": {
    role: "Elite", code: "WIDO",
    story: "Eight eyes follow the scoreboard. The kiss goes to the cheap seats just before it blows.",
    play: "Pick off Luma from across the pit without help. An inspired Iris can now answer with a knockout of her own.",
  },
  "core-014": {
    role: "Elite", code: "DEAD",
    story: "The goalie’s battered blue blocker still carries the first rookie’s number under every coat of paint.",
    play: "Open alongside a one-Action teammate. Move the screen three tiles and threaten five damage. Cover providers can’t hide each other.",
  },
  "core-015": {
    role: "Elite", code: "OVER",
    story: "The hammerhead circles until he finds a dent in the advertising boards. That’s where he makes his entrance.",
    play: "Spend all five opening Actions on one threat. A wound raises Attack to ten. A well-timed Freeze can strand your entire opening.",
  },
};
