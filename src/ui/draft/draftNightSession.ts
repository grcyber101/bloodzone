import { coreCardDefinition, type CoreCard } from "../../engine/coreSet";
import { createTeamDraft, selectDraftCard, type TeamDraftState } from "../../engine/teamDraft";

export type DraftCardId = CoreCard["id"];
export type PickProposal = Readonly<{ draft: TeamDraftState; cardId: DraftCardId }>;

export function proposePick(draft: TeamDraftState, cardId: DraftCardId): PickProposal | undefined {
  if (draft.offer?.includes(cardId)) return { draft, cardId };
}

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
    confirm(proposal: PickProposal) {
      if (draft !== proposal.draft) return;
      const result = selectDraftCard(draft, proposal.cardId, random);
      if (result.accepted) {
        publish(result.state);
        return result.state;
      }
    },
  };
}

export type DraftNightSession = ReturnType<typeof createDraftNightSession>;
