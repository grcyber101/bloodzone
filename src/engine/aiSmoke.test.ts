import { expect, it } from "vitest";
import { playAIMatchTurn, playAISetup } from "./ai";
import { assertValidBattle, createBattle } from "./battle";
import { attackTargets } from "./combat";
import { same } from "./config";
import { resolveAction } from "./resolve";
import type { Battle, Deck, Player } from "./types";

function openMatch(deck: Deck, first: Player, flanks: boolean): Battle {
  let state = createBattle(8, 12, deck);
  for (const team of ["blue", "red"] as const) {
    if (!flanks) {
      state = playAISetup(state, () => first).state;
      continue;
    }
    const y = team === "blue" ? 11 : 0;
    const x = team === "blue" ? 0 : 5;
    for (const [offset, card] of ["enforcer", "runner"].entries()) {
      const slot = state.resources[team].hand.find(({ definitionId }) => definitionId === card)!;
      state = resolveAction(state, { type: "play-card", cardId: slot.id, target: { x: x + offset, y } }).state;
    }
    state = resolveAction(state, { type: "commit-setup" }, () => first).state;
  }
  return state;
}

it("completes eight deterministic AI matches across both decks, first teams and opening formations", () => {
  const bound = 80;
  const results: string[] = [];
  for (const deck of ["prototype", "mechanics"] as const) {
    for (const first of ["blue", "red"] as const) {
      for (const flanks of [false, true]) {
        let state = openMatch(deck, first, flanks);
        const name = `${deck}/${first}/${flanks ? "flanks" : "AI opening"}`;
        expect(state.phase, name).toBe("combat");
        let turns = 0;
        while (!state.winner && turns < bound) {
          const result = playAIMatchTurn(state);
          expect(result.error, name).toBeUndefined();
          expect(result.state.activation, name).toBeNull();
          if (!result.state.winner) expect(result.state.activeTeam, name).not.toBe(state.activeTeam);
          for (const event of result.events) {
            assertValidBattle(event.state);
            if (event.kind !== "shot") continue;
            const shot = event.actions[0];
            const attacker = event.state.units.find(({ id }) => id === shot.unitId)!;
            expect(attackTargets(event.state, attacker).some((unit) => same(unit, shot.to)), name).toBe(true);
          }
          state = result.state;
          assertValidBattle(state);
          turns += 1;
        }
        expect(state.winner, `${name} within ${bound} team turns`).toBeTruthy();
        results.push(`${name}: ${state.winner} in ${turns}`);
      }
    }
  }
  console.info(results.join(" | "));
}, 15_000);
