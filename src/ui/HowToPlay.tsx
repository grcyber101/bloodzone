import type { ReactNode } from "react";
import { mechanicIcons } from "./pixi/mechanicIcons";
import { ACTIONS } from "../engine/cardDefinitions";
import { RULES } from "../engine/config";
import { CORE_DECK_SIZE } from "../engine/coreSet";
import { DRAFT_SERIES_TARGET } from "../engine/draftSeries";

// Mirror the four symbols on the Pixi Player print.
const marks = {
  Attack: <><path fill="#ff4026" d="M12 0l2 6 6-4-2 7 6 1-5 4 4 6-7-2-1 6-4-5-5 4 1-7-7-1 5-4-4-6 7 2z" /><path fill="#ffd322" d="M12 6l2 4 4 2-4 2-2 4-2-4-4-2 4-2z" /></>,
  Movement: <path fill="#ffda19" d="M0 4h8l5 8-7 8h-6l6-8zm11 0h8l5 8-7 8h-6l6-8z" />,
  Range: <g stroke="#30ecec" strokeWidth="2.3" fill="none"><circle cx="12" cy="12" r="8" /><path d="M12 0v8m0 8v8M0 12h8m8 0h8" /></g>,
  Defence: <><path fill="#60bfff" d="M3 5l9-3 9 3-1 9-8 8-8-8z" /><path fill="#b3eaff" d="M12 4l7 2-1 7-6 6z" /></>,
};

function Stat({ name, pixi }: { name: keyof typeof marks; pixi: boolean }) {
  return pixi ? <span className="stat-term">
    <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20">{marks[name]}</svg>{name}
  </span> : name;
}

function Ability({ id }: { id: keyof typeof mechanicIcons }) {
  return <svg aria-hidden="true" viewBox="0 0 16 16" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6">
    {mechanicIcons[id].strokes.map((points, i) => <polyline key={i} points={points.join(" ")} />)}
  </svg>;
}

function Topic({ title, expanded, pixi, children }: { title: string; expanded?: boolean; pixi: boolean; children: ReactNode }) {
  return pixi ? <details open={expanded}><summary>{title}</summary>{children}</details>
    : <section><h3>{title}</h3>{children}</section>;
}

export function HowToPlay({ pixi = true }: { pixi?: boolean }) {
  return <div className="how-to">
    <Topic pixi={pixi} title="Arena and cards" expanded>
      <p>Eliminate every enemy Player on the {RULES.width} × {RULES.height} board to win. A Player is knocked out at zero Defence. If both sides run out of Players in the same resolution, the match is a draw.</p>
      <p>Player Cards deploy on your home row. <Stat name="Attack" pixi={pixi} /> is the power of a hit, <Stat name="Movement" pixi={pixi} /> is how many tiles the Player can move, <Stat name="Range" pixi={pixi} /> is how far they can attack, and <Stat name="Defence" pixi={pixi} /> is how much damage they can take.</p>
      <p>Arena Cards occupy the shown fixed footprint. Core Set Arena Cards block movement and shots. During setup the full footprint must fit in your three home-end rows. Special Cards apply the effects printed on them to eligible targets.</p>
    </Topic>
    <Topic pixi={pixi} title="Setup and turns">
      <p>Each Coach starts with {ACTIONS.starting} Actions. Privately deploy at least one Player before you commit setup. Formations appear together. The first Coach gains {ACTIONS.income} Action on their opening combat turn and the other gains {ACTIONS.secondTeamFirstTurn}. Later turns each grant {ACTIONS.income}. Unspent Actions carry over up to {ACTIONS.cap}.</p>
      <p>On your turn, play affordable cards and activate ready Players in any order. Each Player can activate once per turn. Regular reinforcements wait until your next turn. A ready Player can move or hold, then attack or skip. Diagonal movement costs one tile. Range&nbsp;1 reaches all eight adjacent tiles. Intervening Players and solid obstacles block shots, including when the shot clips a corner of their tile.</p>
      <p>Cyan corners mark ready Players. Select one to see reachable ground. Yellow shows your plan. Red brackets mark enemy targets. Move alongside an enemy to engage in melee, or pick a target in clear range.</p>
      <p>Check the marked Attack and Defence numbers before confirming. They predict the whole exchange, including retaliation. Cancel to see current values again. A shield marks Shield, an ice crystal marks Freeze and a chain marks Ensnared.</p>
    </Topic>
    <Topic pixi={pixi} title="Core Set abilities">
      <ul>
        <li>{pixi && <Ability id="shield" />}<strong>Shield</strong> absorbs the next positive damage event, then breaks. Ensnare, Counter and Retreat can still trigger.</li>
        <li>{pixi && <Ability id="ensnare" />}<strong>Ensnare</strong> limits movement and Retreat to one tile through the target’s next turn when Gill Brass hits.</li>
        <li>{pixi && <Ability id="counter" />}<strong>Counter</strong> deals 2 damage back to the attacker if Bront survives the hit.</li>
        <li>{pixi && <Ability id="retreat" />}<strong>Retreat</strong> lets Luma Lag move up to two tiles after attacking or choose Stay.</li>
        <li>{pixi && <Ability id="cover" />}<strong>Cover</strong> blocks direct attacks on adjacent teammates unless they also have Cover. Indirect damage still gets through.</li>
        <li>{pixi && <Ability id="inspire" />}<strong>Inspire</strong> gives adjacent teammates the printed bonus.</li>
        <li>{pixi && <Ability id="enrage" />}<strong>Enrage</strong> gives the printed bonus while Defence is below its maximum.</li>
        <li>{pixi && <Ability id="rally" />}<strong>Rally</strong> takes effect on deployment. Choose an eligible teammate if the card calls for a target.</li>
        <li>{pixi && <Ability id="freeze" />}<strong>Cryo Blast</strong> stops an enemy Player from moving or attacking through the end of their next full team turn. Passive abilities still work.</li>
      </ul>
    </Topic>
    <Topic pixi={pixi} title="Controls and inspection">
      <p>{pixi ? "Hold a card or Player to inspect it. Drag a card up from your hand, or tap the card and then its target. Confirm the preview to make the play. Tap a ready Player, then a destination or a highlighted target to plan its activation. Tap the ready count to cycle Players. Use Cancel or Escape to clear a plan. Undo takes back the last setup card. For a list of cards, tiles and commands, choose Accessible match controls in the Game Menu or use Tab." :
        "Select a card and an eligible target to preview a play. Select a ready Player, then a destination or Hold, followed by an attack or Skip attack. Confirm the preview or cancel it."}</p>
    </Topic>
    <Topic pixi={pixi} title="Qualifying and professional teams">
      <p>Hold to inspect, slide across the hand to compare and tap an offer to keep it. Try to fit two Players into five starting Actions. Mix speed and ranged fire with protection.</p>
      <p>Choose Draft New Team to start Qualifying. Build a temporary roster of {CORE_DECK_SIZE} cards, one pick from four at a time. Your first three picks are Standard Players. Later offers mix Standard Players, Arena and Special Cards. Review your roster at Draft Complete, then choose Begin Qualifying to see your Qualifying record. Use Continue Draft during recruitment and roster review, then Continue Qualifying for matches and Continue Registration after qualification. Win {DRAFT_SERIES_TARGET.victories} matches before {DRAFT_SERIES_TARGET.defeats} defeats to qualify. Draws count toward neither threshold.</p>
      <p>You have three team slots and can develop one new team at a time. Register This Team reveals four Elite offers after the studio broadcast, or immediately if broadcasts are off. Make a permanent trade for one of them by giving up one roster card, then create your identity. Choose a name of up to 20 characters, two different colours and a logo. Confirm Registration makes them permanent. Original two-Elite campaigns go straight to identity.</p>
      <p>Choose a registered team on the Main Menu to enter its Locker Room. Choose Trade Packs to change the roster or Compete to start or resume a match. Scrims are free practice and do not affect your record. In Skirmish, risk one to three unopened Trade Packs against stronger tiers. A win pays double, a draw returns your stake and a defeat or abandonment costs the stake.</p>
      <p>Teams start with one Core Trade Pack. Daily Sponsorship checks each team once per UTC day at the Main Menu. A team gets one pack only if it has no unopened packs and no unsettled Skirmish at that check. Finishing a match or spending the last pack later that day does not trigger another check.</p>
      <p>Opening spends the pack. Hold a Trade Offer to inspect it. Tap to choose it, then tap or drag a roster card into Outgoing. Hold to inspect either card. Press Trade, then Confirm to permanently replace that card. Decline Transfer discards all four without a refund. Offers wait for you between matches.</p>
      <p>Keep ten cards including at least one Player and at most one copy of each Elite. Surrendered cards are lost. Disbanding frees a slot and permanently removes that team, its packs and offers.</p>
    </Topic>
  </div>;
}
