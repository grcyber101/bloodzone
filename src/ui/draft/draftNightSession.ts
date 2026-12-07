import { coreCardDefinition, type CoreCard } from "../../engine/coreSet";
import { createTeamDraft, selectDraftCard, type TeamDraftState } from "../../engine/teamDraft";

export type DraftCardId = CoreCard["id"];

export function draftedRoster(draft: TeamDraftState) {
  return draft.picks.map((id, index) => ({ card: coreCardDefinition(id)!, position: index + 1 }));
}

export function createDraftNightSession(random: () => number) {
  let draft: TeamDraftState | null = null;
  const listeners = new Set<() => void>();

  function publish(state: TeamDraftState) {
    draft = state;
    listeners.forEach((listener) => listener());
  }

  return {
    getDraft: () => draft,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    start() {
      if (!draft) publish(createTeamDraft(random));
    },
    pick(shown: TeamDraftState, cardId: DraftCardId) {
      if (draft !== shown) return;
      const result = selectDraftCard(draft, cardId, random);
      if (result.accepted) {
        publish(result.state);
        return result.state;
      }
    },
  };
}

export type DraftNightSession = ReturnType<typeof createDraftNightSession>;
