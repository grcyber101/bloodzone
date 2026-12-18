import { ACTIONS } from "../engine/cardDefinitions";
import { RULES } from "../engine/config";
import { CORE_DECK_SIZE } from "../engine/coreSet";
import { DRAFT_SERIES_TARGET } from "../engine/draftSeries";
import { EXHIBITION_REWARD } from "../engine/exhibitionRewards";

export function HowToPlay({ pixi = true }: { pixi?: boolean }) {
  return <div className="how-to">
    <section>
      <h3>Arena and cards</h3>
      <p>Eliminate every enemy Player on the {RULES.width} × {RULES.height} board to win. A Player is knocked out at zero Defence. If both sides run out of Players in the same resolution, the match is a draw.</p>
      <p>Player Cards deploy on your home row. Attack is the power of a hit, Movement is how many tiles the Player can move, Range is how far they can attack, and Defence is how much damage they can take.</p>
      <p>Arena Cards occupy the shown fixed footprint. Core Set Arena Cards block movement and shots. During setup the full footprint must fit in your three home-end rows. Special Cards apply the effects printed on them to eligible targets.</p>
    </section>
    <section>
      <h3>Setup and turns</h3>
      <p>Each Coach starts with {ACTIONS.starting} Actions. Privately deploy at least one Player before you commit setup. Formations appear together. The first Coach gains {ACTIONS.income} Action on their opening combat turn and the other gains {ACTIONS.secondTeamFirstTurn}. Later turns each grant {ACTIONS.income}. Unspent Actions carry over up to {ACTIONS.cap}.</p>
      <p>On your turn, play affordable cards and activate ready Players in any order. Each Player can activate once per turn. Regular reinforcements wait until your next turn. A ready Player can move or hold, then attack or skip. Diagonal movement costs one tile. Range&nbsp;1 reaches all eight adjacent tiles. Intervening Players and solid obstacles block shots, including when the shot clips a corner of their tile.</p>
      <p>Confirm each plan or cancel it before ending your turn.</p>
    </section>
    <section>
      <h3>Core Set abilities</h3>
      <ul>
        <li><strong>Shield</strong> absorbs the next positive damage event, then breaks.</li>
        <li><strong>Cover</strong> protects adjacent teammates from direct attacks. Players with Cover cannot receive it.</li>
        <li><strong>Inspire</strong> gives adjacent teammates the printed bonus.</li>
        <li><strong>Enrage</strong> gives the printed bonus while Defence is below its maximum.</li>
        <li><strong>Rally</strong> takes effect on deployment. Choose an eligible teammate if the card calls for a target.</li>
        <li><strong>Cryo Blast</strong> stops an enemy Player from moving or attacking through the end of their next full team turn. Passive abilities still work.</li>
      </ul>
    </section>
    <section>
      <h3>Controls and inspection</h3>
      <p>{pixi ? "Hold a card or Player to inspect it. Drag a card up from your hand, or tap the card and then its target. Confirm the preview to make the play. Tap a ready Player, then a destination or a highlighted target to plan its activation. Tap your team nameplate to cycle ready Players. Accessible match controls are available by keyboard." :
        "Select a card and an eligible target to preview a play. Select a ready Player, then a destination or Hold, followed by an attack or Skip attack. Confirm the preview or cancel it."}</p>
    </section>
    <section>
      <h3>Qualifying and My Teams</h3>
      <p>Choose Draft New Team to start Qualifying. Build a temporary roster of {CORE_DECK_SIZE} cards, one pick from four at a time. New drafts start with three Standard Players, then mix Standard Players, Arena and Special Cards. Review your roster at Draft Complete, then choose Begin Qualifying to see your Qualifying record. Use Continue Draft during recruitment and roster review, then Continue Qualifying for matches and Continue Registration after qualification. Win {DRAFT_SERIES_TARGET.victories} matches before {DRAFT_SERIES_TARGET.defeats} defeats to qualify. Draws count toward neither threshold.</p>
      <p>You have three team slots and can develop one new team at a time. Register This Team opens the studio, then automatically reveals four Elite offers. Make a permanent trade for one of them by giving up one roster card, then create your identity. Choose a name of up to 20 characters, two different colours and an emblem. Confirm Registration makes them permanent. Original two-Elite campaigns go straight to identity.</p>
      <p>Choose My Teams, then Play Match to start or resume a saved match. Every {EXHIBITION_REWARD.victoriesPerPack} victories by the same team earn a Core Trade Pack. Opening spends the pack. Hold a Trade Offer to inspect it. Tap to choose it, then tap or drag a roster card into Outgoing. Hold to inspect either card. Press Trade, then Confirm to permanently replace that card. Decline Transfer discards all four without a refund. Offers wait for you between matches.</p>
      <p>Keep ten cards including at least one Player and at most one copy of each Elite. Surrendered cards are lost. Disbanding frees a slot and permanently removes that team, its packs and offers.</p>
    </section>
  </div>;
}
