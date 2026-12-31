import { hasCommand } from "./pixi/turnSignal";
import { predictions, describeProjection } from "./pixi/intelligence";
import { activationMarks, type Tactics } from "./pixi/tactics";
import { observeVisibility, scenePaused, sceneTimeout } from "./sceneVisibility";
import { brandLogo, brandLogoSize } from "./brand";
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { playAIMatchTurn, playAISetup } from "../engine/ai";
import type { AICoachProfile } from "../engine/aiCoach";
import { advanceActivation, type EditableDraft } from "../engine/activationPlan";
import { fighterTraits } from "../engine/auras";
import { createLabBattle, defaultArenaPreset, isArenaPreset, arenaPresets, type ArenaPreset } from "../engine/arenaPresets";
import { cardAllowedInPhase, cardDefinition } from "../engine/cardDefinitions";
import { canCommitSetup, cardTargets, isHomeRow, openingView, planCard } from "../engine/cards";
import { attackTargets, attackVision } from "../engine/combat";
import { coordinate, key, otherTeam, RULES, same, teamName, UNIT_DEFINITIONS as D } from "../engine/config";
import { isReinforcing, movementPaths, retreatPaths } from "../engine/movement";
import { targetsAfterMove, type ActivationCommand } from "../engine/preview";
import { chargeReady, isAvailable, resolveAction } from "../engine/resolve";
import { isEnsnared, isFrozen } from "../engine/statuses";
import type { Battle, Command, Deck, Player, Position, Resolution, ResolutionEvent } from "../engine/types";
import { MatchSide } from "./MatchSide";
import { BroadcastStudio } from "./BroadcastStudio";
import { Symbol } from "./Symbol";
import { UnitActions } from "./UnitActions";
import { MatchScoreboard, type HeaderIdentity } from "./pixi/MatchScoreboard";
import { PixiMatch } from "./pixi/PixiMatch";
import { attackForecast, canConfirm, cancelVibration, knockoutVictimIds, nextReadyFighter, playbackFrame, temporaryStatusDetails, vibrate } from "./pixi/matchFeedback";
import { fighterReadout } from "./pixi/fighterReadout";
import type { MatchTile, SceneControl } from "./pixi/model";
import { arenaCardDefinition } from "../engine/coreSet";
import { entryHazard, footprintTiles, solidTiles, terrainAt } from "../engine/terrain";
import { combatCues } from "./pixi/combatCues";
import { playCombatAudio, useMatchAudio } from "./pixi/useMatchAudio";
import { HowToPlay } from "./HowToPlay";
import { MatchPreferenceControls, useMatchPreferences } from "./matchPreferences";

const eventLabels = { move: "Movement", shot: "Attack", damage: "Damage", knockout: "Knockout", card: "Card", setup: "Opening setup", ability: "Ability" };
const appendLog = (old: ResolutionEvent[], events: ResolutionEvent[]) =>
  [...old, ...events].slice(-160);

type Playback = { result: Resolution; index: number };
type MatchDeck = Deck | "arena-test" | "special-test";
type CardDrag = { cardId: string; x: number; y: number; target?: Position };
type CardPress = { cardId: string; pointerId: number; x: number; y: number; dragging: boolean };
const arenaTestIds = ["core-001", "core-001", "core-003", "core-004", "core-009",
  "core-026", "core-027", "core-016", "core-017", "core-028"];
const specialTestIds = ["core-001", "core-009", "core-010", "core-027", "core-007",
  "core-021", "core-022", "core-023", "core-024", "core-025"];
const isCoreTestDeck = (deck: string): deck is "arena-test" | "special-test" => deck === "arena-test" || deck === "special-test";
const initialDeck: MatchDeck = import.meta.env.DEV && typeof window !== "undefined" &&
  new URLSearchParams(window.location.search).get("arena") === "preview" ? "arena-test" : "prototype";
const matchDeck = (deck: MatchDeck) => {
  if (!isCoreTestDeck(deck)) return deck;
  const ids = deck === "arena-test" ? arenaTestIds : specialTestIds;
  return { core: { blue: ids, red: ids } };
};

function beginPlayback(
  result: Resolution,
  setBattle: (battle: Battle) => void,
  setPlayback: (playback: Playback) => void,
) {
  if (result.events.length) setPlayback({ result, index: -1 });
  else setBattle(result.state);
}

export type ManagedArenaContext = {
  home?: HeaderIdentity;
  away?: HeaderIdentity;
  competition: string;
  playtest?: boolean;
  matchId: string;
  initial: Battle;
  profile: AICoachProfile;
  checkpoint: (previous: Battle, next: Battle) => boolean;
  onExit: () => void;
  coaching?:boolean;
  receipt?: () => string | undefined;
  onResult: () => void;
  resultLabel: "Qualifying Result" | "Match Result" | "How to Play";
};

export type TacticalDemo = {
  battle: Battle;
  draft: EditableDraft | null;
  card?: {cardId:string;target?:Position};
  home: HeaderIdentity;
  away: HeaderIdentity;
  rehearsal?: {step:number; muted:boolean; reduced:boolean};
  menu: () => void;
  replay: () => void;
};

export default function App({ managed, preparing = false, demo }: {
  preparing?: boolean; managed?: ManagedArenaContext; demo?: TacticalDemo;
}) {
  const [battle, setBattle] = useState(() => demo?.battle ?? managed?.initial ?? createLabBattle(defaultArenaPreset, matchDeck(initialDeck)));
  const authoritative = useRef(battle);
  const [deck, setDeck] = useState<MatchDeck>(initialDeck);
  const [arenaPreset, setArenaPreset] = useState<ArenaPreset>(defaultArenaPreset);
  const [activeArena, setActiveArena] = useState<ArenaPreset>(defaultArenaPreset);
  const [activeDeck, setActiveDeck] = useState<MatchDeck>(initialDeck);
  const coreTestActive = !managed && isCoreTestDeck(activeDeck);
  const [cardDraft, setCardDraft] = useState<{ cardId: string; target?: Position; rallyTargetId?: string } | null>(demo?.card ?? null);
  const [resolutionError, setResolutionError] = useState<string>();
  const [cardDrag, setCardDrag] = useState<CardDrag | null>(null);
  const [inspectedUnitId, setInspectedUnitId] = useState<string>();
  const [pendingHandover, setHandover] = useState<{ team: Player; opening: boolean } | null>(null);
  const handover = pendingHandover?.team ?? null;
  const [draft, setDraft] = useState<EditableDraft | null>(demo?.draft ?? null);
  const [editStep, setEditStep] = useState<"move" | number>();
  const [manualPreference, setManual] = useState(false);
  const [pixiPreference, setPixi] = useState(() => !!managed || new URLSearchParams(window.location.search).get("renderer") !== "html");
  const [coreTestFallback, setCoreTestFallback] = useState(false);
  const manual = !managed && (coreTestActive || manualPreference);
  const pixi = coreTestActive ? !coreTestFallback : pixiPreference;
  const preferences = useMatchPreferences(managed?.playtest, !!demo);
  const { speed, setSpeed, haptics } = preferences;
  const [playback, setPlayback] = useState<Playback | null>(null);
  const [pendingSave, setPendingSave] = useState<{ result: Resolution; forcePlayback: boolean } | null>(null);
  const [log, setLog] = useState<ResolutionEvent[]>([]);
  const [overlay, setOverlay] = useState<"menu" | "help" | "lab" | "studio" | "settings" | null>(null);
  const utility = pixi && (overlay === "settings" || overlay === "help");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const tilesRef = useRef<HTMLDivElement>(null);
  const cardPress = useRef<CardPress | null>(null);
  const suppressCardClick = useRef(false);
  const lastConfirmation = useRef<object>(undefined);
  const lastImpactSignal = useRef<ResolutionEvent>(undefined);
  const lastAudioEvent = useRef<ResolutionEvent>(undefined);
  const rehearsal=demo?.rehearsal;
  const audio = useMatchAudio(pixi && !preparing && (!demo || !!rehearsal), managed?.playtest, !!demo, rehearsal?.muted);
  const soundMatch = useRef(battle);

  const presentResolution = useCallback((result: Resolution, forcePlayback = false) => {
    if (result.error || result.state === battle) return;
    if (managed) {
      // Advance the saved board before showing any transient frames. This also
      // rejects callbacks from an older turn before React has repainted.
      if (authoritative.current !== battle) return;
      if (!managed.checkpoint(battle, result.state)) {
        setPendingSave({ result, forcePlayback });
        return;
      }
      authoritative.current = result.state;
    }
    setPendingSave(null);
    if (forcePlayback) setPlayback({ result, index: -1 });
    else beginPlayback(result, setBattle, setPlayback);
  }, [battle, managed]);

  useEffect(() => {
    function onVisibility() {
      if (scenePaused()) cancelVibration();
    }
    const unsubscribe = observeVisibility(onVisibility);
    return () => {
      unsubscribe();
      cancelVibration();
    };
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!overlay || !dialog) return;
    if (dialog.open) dialog.querySelector<HTMLButtonElement>(".dialog-heading button")?.focus();
    else dialog.showModal();
  }, [overlay]);

  const event = playback?.result.events[playback.index];
  const resolving = playback !== null;
  const setup = battle.phase === "setup";
  const viewer = manual ? battle.activeTeam : "blue";
  const opponent = otherTeam(viewer);
  const visible = useMemo(
    () => setup && !handover ? openingView(battle, viewer) : battle,
    [battle, setup, viewer, handover],
  );
  const playbackBoard = useMemo(() => playback ? playbackFrame(playback.result.events, playback.index) : undefined, [playback]);
  const effects = useMemo(() => pixi && event && playback
    ? combatCues(event, playbackFrame(playback.result.events, playback.index - 1) ?? battle,
      playback.result.events[playback.index - 1], playback.result.events.slice(playback.index + 1))
    : [], [pixi, event, playback, battle]);
  const defeatedFighters = playback && event?.kind === "knockout"
    ? knockoutVictimIds(event, playbackFrame(playback.result.events, playback.index - 1)?.units ?? [])
    : [];
  const editIndex = typeof editStep === "number" ? editStep : undefined;
  const editedAttack = editIndex === undefined ? undefined : draft?.attacks?.[editIndex];
  const shown = playbackBoard ?? (draft && (editStep === "move" ? battle : editedAttack?.before ?? draft.state)) ?? visible;
  const counted = playbackBoard ?? visible;
  const cyanCount = counted.units.filter((unit) => unit.player === "blue").length;
  const magentaCount = counted.units.length - cyanCount;
  const aiTurn = !manual && battle.activeTeam === "red" && !battle.winner;
  const frozen = resolving || aiTurn || !!handover || !!battle.winner || !!pendingSave;
  const ownResources = shown.resources[viewer];
  const opponentResources = shown.resources[opponent];
  const activeCard = cardDrag ?? cardDraft;
  const activeCardId = activeCard?.cardId;
  const cardTarget = activeCard?.target;
  const targetX = cardTarget?.x;
  const targetY = cardTarget?.y;
  const selectedCard = ownResources.hand.find((card) => card.id === activeCardId);
  const definition = selectedCard && cardDefinition(selectedCard);
  const rallyTargetId = cardDrag ? undefined : cardDraft?.rallyTargetId;
  const proposal = useMemo(
    () => activeCardId && targetX !== undefined && targetY !== undefined
      ? planCard(battle, { cardId: activeCardId, target: { x: targetX, y: targetY }, rallyTargetId }) : undefined,
    [battle, activeCardId, targetX, targetY, rallyTargetId],
  );
  const hostileCard = definition?.effect.type === "hostile-status";
  const arenaCard = definition?.effect.type === "terrain" ? definition.effect.definition : undefined;
  const terrainPreview = arenaCard && cardTarget && !frozen && !overlay ? {
    anchor: cardTarget, tiles: footprintTiles(arenaCard.footprint, cardTarget),
    valid: !!proposal?.ready && !proposal.error,
  } : undefined;
  const choosingRally = !!cardDraft?.target && !!proposal?.rallyTargets.length;
  const rallyTargets = choosingRally ? proposal?.rallyTargets : undefined;
  const rallyFocus = pixi && choosingRally && !frozen && !overlay;
  const legalCardTiles = useMemo(
    () => !frozen && activeCardId
      ? new Set((rallyTargets ?? cardTargets(battle, activeCardId)).map(key))
      : new Set<string>(),
    [battle, activeCardId, frozen, rallyTargets],
  );
  const setupReady = setup && !frozen && !activeCard && canCommitSetup(battle);
  const activation = shown.activation;
  const stage = editStep === "move" ? "move" : editedAttack ? "attack" : draft?.confirmation ? "review" : activation?.stage;
  const selectedId = draft?.state.activation?.unitId ?? draft?.attacks?.[0]?.before.activation?.unitId ??
    draft?.movement[0]?.actions[0]?.unitId ?? activation?.unitId;
  const origin = draft ? battle.units.find((unit) => unit.id === selectedId) : undefined;
  const shownPlayer = shown.units.find((unit) => unit.id === selectedId);
  const selected = shownPlayer ?? (draft ? origin : undefined);
  const chargeOnly = !!origin && chargeReady(battle, origin);
  const choosingRetreat = !!draft?.retreatFrom && editStep === undefined;
  const retreat = choosingRetreat && selected ? retreatPaths(draft.retreatFrom!, selected) : undefined;
  const ghost = origin && selected && !same(origin, selected) ? origin : undefined;
  const cardGhost = definition?.effect.type === "deploy" && proposal
    ? proposal.state.units.find(({ id }) => id === proposal.unit?.id) ?? proposal.unit : undefined;
  const movement = useMemo(
    () => frozen || choosingRetreat || chargeOnly || editedAttack ? null
      : origin && (pixi || stage === "move") ? movementPaths(battle, origin) : null,
    [battle, origin, pixi, frozen, stage, choosingRetreat, chargeOnly, editedAttack],
  );
  const canAim = !!shownPlayer && !choosingRetreat && editStep !== "move" && !(stage === "review" && (draft?.attacks?.length ?? 0) > 1);
  const targets = useMemo(
    () => !frozen && selected && canAim
      ? new Set(attackTargets(shown, selected).map((unit) => unit.id))
      : new Set<string>(),
    [shown, frozen, selected, canAim],
  );
  const potentialTargets = useMemo(
    () => !pixi && movement && selected ? targetsAfterMove(shown, selected, movement.values()) : new Set<string>(),
    [pixi, shown, movement, selected],
  );
  const firingTiles = useMemo(
    () => pixi && !frozen && selected && canAim
      ? new Set(attackVision(shown, selected).map(key))
      : undefined,
    [pixi, frozen, selected, shown, canAim],
  );
  const plannedAttack = editedAttack ?? draft?.attacks?.at(-1);
  const shot = plannedAttack?.events.find((entry) => entry.kind === "shot")?.actions[0];
  const shotTarget = shot && plannedAttack?.before.units.find((unit) => same(unit, shot.to));
  const forecast = attackForecast(draft, shot, plannedAttack);
  const absorbed = plannedAttack?.events.find((entry) => entry.damage?.kind === "direct-attack")?.damage?.absorbed;
  // Use the already resolved plan. An edit shows only the prefix preceding that step.
  const projected = !pixi || frozen || overlay || draft?.error ? undefined
    : activeCard ? proposal?.ready && !proposal.error ? proposal.state : undefined
    : editStep !== undefined ? editedAttack?.before
    : draft?.confirmation?.state ?? (draft?.choices ? draft.state : undefined);
  const prediction = useMemo(() => predictions(visible,projected),[visible,projected]);
  const eventMs = speed === "fast" ? RULES.fastEventMs : RULES.normalEventMs;
  const playbackMs = pixi && event ? Math.round(({move:96,shot:235,damage:225,knockout:555,card:265,ability:255,setup:340})[event.kind] * eventMs / RULES.normalEventMs) : eventMs;

  useEffect(() => {
    if (!event || lastAudioEvent.current === event) return;
    lastAudioEvent.current = event;
    if(event.kind==="setup") audio.manager.current?.play("deploy",playbackMs*.00044);
    playCombatAudio(audio.manager.current, effects, playbackMs);
  }, [audio.manager, effects, event, playbackMs]);

  useEffect(() => {
    if (preparing || pendingHandover?.opening) return;
    const previous = soundMatch.current;
    soundMatch.current = battle;
    const playerAudio = audio.manager.current;
    if (battle.winner && !previous.winner) {
      if (battle.winner === "draw") playerAudio?.play("draw");
      else {
        playerAudio?.play("elimination");
        playerAudio?.play(battle.winner===viewer ? "victory" : "defeat", .09);
      }
      playerAudio?.play("crowd");
    }
    playerAudio?.setArena(!battle.winner);
  }, [audio.manager, battle, pendingHandover, pixi, preparing]);

  useEffect(() => {
    if (!pixi || !event || lastImpactSignal.current === event) return;
    if (event.kind === "damage" || event.kind === "knockout") {
      lastImpactSignal.current = event;
      vibrate(haptics, event.kind);
    }
  }, [event, pixi, haptics]);

  useEffect(() => {
    if (!playback) return;
    const { result, index } = playback;
    return sceneTimeout(() => {
      if (index >= 0) setLog((old) => appendLog(old, [result.events[index]]));
      if (index + 1 === result.events.length) {
        setBattle(result.state);
        setPlayback(null);
      } else {
        setPlayback({ result, index: index + 1 });
      }
    }, index < 0 ? (pixi && !result.events.length ? 180 : 80) : playbackMs);
  }, [playback, playbackMs, pixi]);

  useEffect(() => {
    if (rehearsal || preparing || !aiTurn || resolving || pendingSave || (managed && overlay)) return;
    return sceneTimeout(() => {
      const result = setup ? playAISetup(battle, undefined, managed?.profile) : playAIMatchTurn(battle, managed?.profile);
      setResolutionError(result.error);
      presentResolution(result);
    }, 250);
  }, [rehearsal, preparing, aiTurn, battle, overlay, pendingSave, presentResolution, resolving, managed, setup]);

  // Only the isolated Arena Lab can request repeated engine handoffs without AI.
  const step=useRef(rehearsal?.step);
  useEffect(()=>{
    if(!rehearsal || step.current===rehearsal.step) return;
    step.current=rehearsal.step;
    if(resolving || battle.winner) return;
    const next=resolveAction(battle,battle.phase==="setup"?{type:"commit-setup"}:{type:"end-turn"},()=>"blue");
    if(next.state===battle || next.error) return;
    setDraft(null);
    setEditStep(undefined);
    setCardDraft(null);
    setCardDrag(null);
    setInspectedUnitId(undefined);
    setBattle(next.state);
  },[rehearsal,battle,resolving]);

  function command(action: ActivationCommand | Extract<Command, { type: "cancel" }>) {
    if (frozen || activeCard || setup || (pixi && overlay)) return;
    setResolutionError(undefined);
    if (action.type === "cancel") setDraft(null);
    else if (action.type === "attack" && editIndex !== undefined)
      setDraft((old) => advanceActivation(battle, old, { type: "edit-attack", index: editIndex, unitId: action.unitId }));
    else setDraft((old) => advanceActivation(battle, old, action));
    setEditStep(undefined);
  }

  function applyMatchCommand(action: Command) {
    if (frozen || draft || (activeCard && action.type !== "play-card")) return;
    const result = resolveAction(battle, action);
    setResolutionError(result.error);
    if (pixi && action.type === "play-card") {
      if (result.error || result.state === battle) audio.manager.current?.play("invalid");
      else if (!result.events.length) audio.manager.current?.play("deploy");
    }
    if (result.error) return;
    if (pixi && action.type === "play-card" && result.state !== battle &&
        battle.resources[battle.activeTeam].hand.some((card) => card.id === action.cardId && cardDefinition(card).effect.type === "deploy")) {
      vibrate(haptics, "deploy");
    }
    if (result.state !== battle) setInspectedUnitId(undefined);
    if (manual && result.state !== battle && (action.type === "commit-setup" || action.type === "end-turn"))
      setHandover({ team: result.state.activeTeam, opening: action.type === "commit-setup" });
    presentResolution(result);
  }

  function startCardPress(event: PointerEvent<HTMLButtonElement>, cardId: string, affordable: boolean) {
    if (frozen || draft || overlay || cardPress.current || !event.isPrimary || event.button !== 0) return;
    suppressCardClick.current = false;
    if (!affordable) return;
    cardPress.current = { cardId, pointerId: event.pointerId, x: event.clientX, y: event.clientY, dragging: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function tileAtPointer({ clientX, clientY }: PointerEvent): Position | undefined {
    const rect = tilesRef.current?.getBoundingClientRect();
    if (!rect || clientX < rect.left || clientX >= rect.right || clientY < rect.top || clientY >= rect.bottom) return;
    return {
      x: Math.floor((clientX - rect.left) * battle.width / rect.width),
      y: Math.floor((clientY - rect.top) * battle.height / rect.height),
    };
  }

  function moveCardPress(event: PointerEvent) {
    const press = cardPress.current;
    if (!press || press.pointerId !== event.pointerId) return;
    if (!press.dragging) {
      if (Math.hypot(event.clientX - press.x, event.clientY - press.y) < 8) return;
      press.dragging = true;
      suppressCardClick.current = true;
      setCardDraft(null);
    }
    setCardDrag({ cardId: press.cardId, x: event.clientX, y: event.clientY, target: tileAtPointer(event) });
  }

  function finishCardPress(event: PointerEvent, drop: boolean) {
    const press = cardPress.current;
    if (!press || press.pointerId !== event.pointerId) return;
    cardPress.current = null;
    if (!press.dragging && (!drop || Math.hypot(event.clientX - press.x, event.clientY - press.y) < 8)) return;
    suppressCardClick.current = true;
    setCardDrag(null);
    setCardDraft(null);
    const target = drop ? tileAtPointer(event) : undefined;
    if (target && !overlay) dropCard(press.cardId, target);
  }

  function dropCard(cardId: string, target: Position) {
    const play = { type: "play-card", cardId, target } as const;
    const plan = planCard(battle, play);
    const card = battle.resources[battle.activeTeam].hand.find(({ id }) => id === cardId);
    const definition = card && cardDefinition(card);
    if (definition?.effect.type === "terrain" || (plan?.rallyTargets.length && !plan.ready) || (plan?.ready && definition?.confirmOnDrop))
      setCardDraft({ cardId, target });
    else applyMatchCommand(play);
  }

  function confirm() {
    if (editStep !== undefined) return;
    const pending = cardDraft?.target && proposal?.ready ? cardDraft : draft?.confirmation;
    if (!pending || !canConfirm(pending, lastConfirmation.current, frozen || (pixi && !!overlay))) return;
    lastConfirmation.current = pending;
    if (cardDraft?.target && proposal?.ready) {
      applyMatchCommand({ type: "play-card", cardId: cardDraft.cardId, target: cardDraft.target, rallyTargetId });
      setCardDraft(null);
    } else if (draft?.confirmation) {
      setDraft(null);
      if (pixi) {
        vibrate(haptics, "confirm");
        audio.manager.current?.play("confirm");
      }
      presentResolution(draft.confirmation, pixi);
    }
  }

  function skip() {
    if (!playback) return;
    audio.manager.current?.clearEffects();
    setLog((old) => appendLog(old, playback.result.events.slice(Math.max(0, playback.index))));
    setBattle(playback.result.state);
    setPlayback(null);
  }

  function restart(nextDeck: MatchDeck, nextArena = activeArena) {
    if (managed) return;
    audio.manager.current?.clearEffects();
    setCardDraft(null);
    setHandover(null);
    setDraft(null);
    setEditStep(undefined);
    setInspectedUnitId(undefined);
    setPlayback(null);
    setResolutionError(undefined);
    setBattle(createLabBattle(nextArena, matchDeck(nextDeck)));
    setActiveArena(nextArena);
    setActiveDeck(nextDeck);
    setCoreTestFallback(false);
    setLog([]);
  }

  const size = 100 / shown.width;
  const position = (p: Position) => ({
    left: `${p.x * size}%`,
    top: `${(p.y * 100) / shown.height}%`,
    width: `${size}%`,
    height: `${100 / shown.height}%`,
  });

  const svgPoint = (p: Position) => `${p.x * 100 + 50},${p.y * 100 + 50}`;
  const obstacles = new Set(solidTiles(shown).map(key));
  const readiness=useMemo(()=>new Set(counted.units.filter(u=>hasCommand(counted,u)).map(u=>u.id)),[counted]);
  const ready = pixi ? readiness.size : shown.units.filter((unit) => isAvailable(shown, unit.id)).length;
  const shownUnit = selected ?? shown.units.find((unit) => unit.id === event?.actions[0]?.unitId);
  const columns = { gridTemplateColumns: `repeat(${shown.width}, 1fr)` };
  const showsDeployment = !frozen && (definition ? definition.effect.type === "deploy" : setup);
  // Before a pick, use a real affordable Player. During Rally the legal set is allies.
  const deploymentArea = useMemo(() => {
    if (!pixi || frozen || choosingRally) return;
    if (activeCardId) return definition?.effect.type === "deploy" || arenaCard || definition?.effect.type === "barricade"
      ? legalCardTiles : undefined;
    if (!setup) return;
    const player = ownResources.hand.find(c => {
      const d = cardDefinition(c);
      return d.effect.type === "deploy" && d.cost <= ownResources.actions;
    });
    return player && new Set(cardTargets(battle, player.id).map(key));
  }, [pixi, frozen, choosingRally, activeCardId, definition?.effect.type, arenaCard, legalCardTiles, setup, ownResources, battle]);
  const tactics: Tactics | undefined = frozen || overlay ? undefined
    : deploymentArea ? { territory: "deploy" }
    : selected ? activationMarks(stage==="review" && !shot && activation?.stage==="attack" ? "attack" : stage, !!movement?.size, !!targets.size, !!retreat?.size)
    : { hostile: hostileCard };
  const cardMessage = proposal?.message ?? definition?.description;
  const resultLabel = battle.winner === "draw" ? "Draw"
    : battle.winner ? `${teamName(battle.winner)} wins` : null;
  const inspectedUnit = (pixi ? !resolving : !frozen && !activeCard && !draft)
    ? shown.units.find((unit) => unit.id === inspectedUnitId) : undefined;
  const unavailableCard = definition && (
    !cardAllowedInPhase(definition, battle.phase) ? "Combat only"
    : definition.cost > ownResources.actions ? "Not enough Actions"
    : !legalCardTiles.size && !proposal?.ready ? "No legal targets" : undefined
  );
  const cardStatus = unavailableCard ?? (definition && (
    terrainPreview && !terrainPreview.valid ? "Illegal footprint"
    : cardDrag ? (proposal?.rallyTargets.length ? "Release to choose a Rally target"
      : proposal?.ready ? definition.confirmOnDrop || arenaCard ? "Release to preview" : "Release to play" : "Drag to a target")
      : choosingRally && !proposal?.ready ? "Choose a friendly Rally target"
      : proposal?.ready ? "Card preview"
      : "Choose a target"
  ));

  const inspectedCover = inspectedUnit && inspectedUnit.player !== viewer && selected
    ? fighterTraits(shown, inspectedUnit).protectedBy : undefined;
  const coverNotice = inspectedCover && `Covered by ${D[inspectedCover.kind].name} ${coordinate(inspectedCover)} · Direct attacks blocked`;
  const planError = proposal?.error ?? draft?.error ?? resolutionError;
  const plannedMovement = (editedAttack ? [] : draft?.movement ?? []).filter(({ kind }) => kind === "move");
  const plannedRetreat = (draft?.retreatMovement ?? []).filter(({ kind }) => kind === "move");
  const terrainHits = [...draft?.movement ?? [], ...draft?.retreatMovement ?? []]
    .flatMap(({ kind, damage }) => kind === "damage" && damage?.kind === "environment" ? [damage] : []);
  const hazardForecast = terrainHits.length ? `${terrainHits[0].source.name.toUpperCase()} · ${terrainHits.reduce((sum, { actual }) => sum + actual, 0)} DEF lost` +
    (terrainHits.some(({ absorbed }) => absorbed > 0) ? " · Shield used" : "") +
    (terrainHits.some(({ knockout }) => knockout) ? " · KO" : "") : undefined;
  const terrainReturns = event?.openingTerrainReturns ?? (!draft && !activeCard && !resolving && battle.turn === 1
    ? log.find(({ openingTerrainReturns }) => openingTerrainReturns)?.openingTerrainReturns : undefined);
  const status = event?.message ?? planError ?? coverNotice ?? draft?.notice ?? hazardForecast ?? terrainReturns?.join(" ") ?? (
    handover ? `Pass to ${teamName(handover)}.`
    : definition ? `${definition.name}. ${cardStatus}. ${cardMessage}`
    : setup ? (aiTurn ? "Opponent is planning privately." : "Plan your opening. Deploy at least one character, then commit setup.")
    : battle.winner === "draw" ? "The match ends in a draw."
    : resultLabel ? `${resultLabel} the match.`
    : aiTurn ? "Magenta is taking its turn."
    : resolving ? "Resolving activation."
    : !selected ? "Select an available character or end your turn."
    : editedAttack ? `Editing attack ${editIndex! + 1}. Tap the same target to remove it, or choose a replacement.`
    : editStep === "move" ? "Choose a new initial destination, or Hold."
    : stage === "momentum" ? "Momentum. Choose another target or finish attacks."
    : stage === "retreat" ? "Retreat. Choose a highlighted tile or Stay."
    : stage === "move" ? (
      (movement?.size ? "Tap a highlighted tile to move, or choose Hold." : "No legal destinations. Choose Hold to continue.") +
      (pixi && targets.size ? " Tap a highlighted enemy to preview an attack from here." : "")
    )
    : stage === "review" && (choosingRetreat || (draft?.attacks?.length ?? 0) > 1)
      ? `${draft?.attacks?.length ?? 0} planned attacks${draft?.choices?.retreat ? ` · Retreat to ${coordinate(draft.choices.retreat)}` : ""}. Confirm to play the sequence.`
    : stage === "review" ? [
        ghost ? `Move to ${coordinate(selected)}` : "Hold position",
        shot && shotTarget
          ? `Attack ${coordinate(shotTarget)} (${absorbed ? `Shield absorbs ${absorbed}` : `Defence ${forecast?.current} to ${forecast?.knockout ? "KO" : forecast?.remaining}`})`
          : "No attack",
      ].join(" · ")
    : chargeOnly ? "Charge. Choose a target or skip the attack."
    : pixi ? "Tap a highlighted opponent to preview an attack."
    : targets.size ? "Tap a highlighted opponent to preview an attack, or choose Skip attack."
    : "No enemies in range with a clear shot. Choose Skip attack to continue."
  );

  const tiles: MatchTile[] = Array.from({ length: shown.width * shown.height }, (_, i) => {
    const p = { x: i % shown.width, y: Math.floor(i / shown.width) };
    const feature = terrainAt(shown, p);
    const surface = feature && arenaCardDefinition(feature.definitionId);
    const unit = shown.units.find((u) => same(p, u));
    const obstacle = obstacles.has(key(p));
    const deployment = pixi ? !!deploymentArea?.has(key(p)) : showsDeployment && !obstacle && isHomeRow(shown.height, viewer, p);
    const move = (!!movement?.has(key(p)) || !!(pixi && ghost && same(p, ghost))) && !(pixi && selected && same(p, selected));
    const targetNow = !!(stage === "move" && unit && targets.has(unit.id));
    const attack = !!(unit && targets.has(unit.id) && (pixi || stage !== "move"));
    const retreatTile = !!retreat?.has(key(p));
    const route = retreat?.get(key(p)) ?? movement?.get(key(p));
    const moveHazard = route?.reduce((sum, step) => sum + (entryHazard(shown, step)?.amount ?? 0), 0) ?? 0;
    const firingTile = firingTiles?.has(key(p)) ?? false;
    const targetLater = !!(stage === "move" && unit && potentialTargets.has(unit.id) && !targetNow);
    const previewHit = !!(shotTarget && unit?.id === shotTarget.id);
    const cardTile = legalCardTiles.has(key(p));
    const cardPreviewTile = !!(proposal && ((cardTarget && same(p, cardTarget)) || (unit && unit.id === rallyTargetId)));
    const charge = !!unit && chargeReady(shown, unit);
    const waiting = !!unit && !isFrozen(unit) && isReinforcing(shown, unit) && !charge && !shown.completed.includes(unit.id);
    const available = !!unit && isAvailable(shown, unit.id);
    const active = !!unit && unit.id === selected?.id;
    const completed = !!unit && shown.completed.includes(unit.id);
    const traits = unit && fighterTraits(shown, unit);
    const readout = unit && fighterReadout(shown, unit, traits);
    return {
      p, unit, obstacle, terrain: surface?.effect.type, moveHazard, deployment, move, retreat: retreatTile, charge, attack, firingTile, targetNow, targetLater, previewHit, cardTile, cardPreviewTile, waiting, available, active, completed,
      traits, readout,
      disabled: frozen || !!cardDrag || (cardDraft ? !cardTile : !(move || retreatTile || attack ||
        (active && choosingRetreat && !!draft?.choices?.retreat) || (available && !draft?.choices && editStep === undefined))),
      label: `${coordinate(p)}${surface ? `, ${surface.name}` : obstacle ? ", solid obstacle" : ""}${unit ? `, ${teamName(unit.player)} ${D[unit.kind].name}, Attack ${traits?.attributes.attack}, Defence ${unit.defence}${pixi && unit.statuses?.some(s=>s.kind==="shield") ? ", Shield" : ""}${isFrozen(unit) ? ", Frozen" : ""}${isEnsnared(unit) ? ", Ensnared" : ""}${traits?.protectedBy ? ", protected from direct attacks" : ""}` : ""}${retreatTile ? ", retreat available" : move ? ", move available" : attack ? ", attack available" : previewHit ? `, proposed attack, ${shot?.amount} damage` : targetNow ? ", in range from here" : targetLater ? ", attack possible after moving" : active ? ", active" : completed ? ", completed" : charge ? ", Charge ready" : available ? ", available" : waiting ? ", ready next turn" : ""}${moveHazard ? `, route crosses up to ${moveHazard} hazard damage` : ""}${cardTile ? ", legal card target" : ""}${unit ? describeProjection(prediction.get(unit.id)) : ""}`,
    };
  });
  function interactTile({ p, unit, move, retreat, attack, cardTile, disabled }: MatchTile) {
    if (disabled) return;
    setInspectedUnitId(undefined);
    if (cardDraft && cardTile) {
      if (choosingRally && unit) setCardDraft({ ...cardDraft, rallyTargetId: unit.id });
      else setCardDraft({ cardId: cardDraft.cardId, target: p });
    }
    else if (retreat) command({ type: "retreat", target: p });
    else if (choosingRetreat && unit?.id === selectedId) command({ type: "pass" });
    else if (move) command({ type: "move", target: p });
    else if (unit) command({ type: attack ? "attack" : "select", unitId: unit.id });
  }
  const banner = resolving ? (event?.kind === "setup" ? "Openings revealed" : "Resolving")
    : handover ? `Pass to ${teamName(handover)}`
    : aiTurn && setup ? "Opponent planning"
    : cardStatus ? cardStatus
    : setup ? (setupReady ? "Opening setup" : "Deploy a character")
    : resultLabel ? resultLabel
    : aiTurn ? "Opponent turn"
    : selected ? (stage === "review" ? "Preview" : stage === "move" ? "Movement" : stage === "momentum" ? "Momentum" : stage === "retreat" ? "Retreat" : "Attack")
    : `${ready} available`;
  const toggleSpeed = () => setSpeed(speed === "normal" ? "fast" : "normal");
  const endOrRestart = () => {
    if (!battle.winner) return applyMatchCommand({ type: "end-turn" });
    if (managed) return managed.onResult();
    if (demo) return demo.replay();
    restart(activeDeck);
  };
  const undo = () => applyMatchCommand({ type: "undo-setup" });
  const commit = () => applyMatchCommand({ type: "commit-setup" });
  const cancelCard = () => setCardDraft(null);
  const hasSetupPlays = battle.setup[battle.activeTeam].plays.length > 0;
  const dismissInspection = () => {
    setCardDraft(null);
    setInspectedUnitId(undefined);
  };
  const resetSceneInteraction = () => {
    dismissInspection();
    setCardDrag(null);
    setDraft(null);
    setEditStep(undefined);
  };
  const plannedCount = draft?.attacks?.length ?? 0;
  const phaseControl: SceneControl = editedAttack
    ? { label: "Back", run: () => setEditStep(undefined) }
    : editStep === "move" ? { label: "Hold", run: () => command({ type: "hold" }) }
    : draft?.confirmation ? { label: "Confirm", run: confirm, emphasis: true }
    : stage === "move" ? { label: "Hold", run: () => command({ type: "hold" }) }
    : { label: stage === "momentum" ? "Finish attacks" : stage === "retreat" ? "Stay" : "Skip attack",
      run: () => command({ type: "pass" }) };
  const unitControls: SceneControl[] = !frozen && selected ? [
    { label: "Cancel", run: () => command({ type: "cancel" }) },
    phaseControl,
  ] : [];
  const cycleTarget = pixi ? nextReadyFighter(battle, draft, frozen || !!activeCard || !!overlay, readiness) : undefined;
  const cycleFighter = cycleTarget ? { label: "Select next fighter", run: () => {
    setInspectedUnitId(undefined);
    command({ type: "select", unitId: cycleTarget.id });
  } } : undefined;
  const turnControl: SceneControl = handover && !resolving
    ? { label: "Ready", run: () => setHandover(null) }
    : battle.winner ? { label: managed?.resultLabel ?? "Rematch", run: endOrRestart, emphasis: true }
    : resolving && pixi ? { label: "Resolving", run: endOrRestart, disabled: true }
    : !frozen && cardDraft ? { label: choosingRally && !proposal?.ready ? "Aim Rally" : "Confirm", run: confirm, disabled: !proposal?.ready, emphasis: true }
    : setup ? { label: "Commit setup", run: commit, disabled: !setupReady }
    : !frozen && draft ? phaseControl
    : { label: "End Turn", run: endOrRestart, disabled: frozen || !!draft || !!activeCard, emphasis: ready === 0 };
  const extendedControls: SceneControl[] = [];
  if (editedAttack && plannedCount > 1)
    extendedControls.push({ label: `Shot ${editIndex! + 1}/${plannedCount}`, run: () => setEditStep((editIndex! + 1) % plannedCount) });
  if (editStep === "move") extendedControls.push({ label: "Back", run: () => setEditStep(undefined) });
  if (editStep === undefined && choosingRetreat && !chargeOnly)
    extendedControls.push({ label: "Edit move", run: () => setEditStep("move") });
  if (editStep === undefined && (choosingRetreat || stage === "momentum" || plannedCount > 1))
    extendedControls.push({ label: plannedCount > 1 ? "Edit shots" : "Edit shot", run: () => setEditStep(0) });
  const controls: SceneControl[] = aiTurn || resolving ? []
    : !frozen && cardDraft ? [{ label: "Cancel", run: cancelCard }]
    : draft ? extendedControls
    : cardDrag || selected ? []
    : setup && hasSetupPlays ? [{ label: "Undo", run: undo }] : [];


  function coachTip() {
    if (frozen || overlay || inspectedUnitId || cardDrag || planError) return;
    if (unavailableCard) return unavailableCard;
    if (!managed?.coaching) return;
    const training = managed.matchId === "training";
    if (setup) {
      if (activeCard) return proposal?.ready ? "Confirm or cancel your placement" : "Choose a lit tile · Confirm to deploy";
      if (!training) return setupReady ? undefined : "Five Actions · Deploy at least one Player";
      if (!hasSetupPlays) return "Try Iris Vane on your back row";
      if (!setupReady) return "Deploy a Player before you commit";
      if (!ownResources.actions) return "Commit setup to reveal both teams";
      if (ownResources.actions === 2 && shown.units.some(u => u.kind === "core-005")) return "Add Velvet or Rook beside Iris";
      return "Add a teammate or commit setup";
    }
    if (battle.turn > 2) return;
    if (projected) return "Marked stats forecast the result · Confirm or cancel";
    if (training) {
      if (activeCard) return proposal?.ready ? "Confirm to play the card" : "Choose a lit target";
      if (draft) {
        if (stage === "review") return "Confirm your plan or cancel";
        if (stage === "retreat") return "Retreat to a lit tile or choose Stay";
        if (targets.size) return "Red brackets mark targets";
        if (stage === "move") return "Choose a lit tile or hold position";
        return;
      }
      if (!ready) return "Play a card or end your turn";
    }
    return "Cyan marks ready Players · Eliminate all rivals";
  }

  const livePit = pixi && shown.width === 7 && shown.height === 7;
  const home = demo?.home ?? (manual ? { role: "Coach 1" } : managed?.home);
  const away = demo?.away ?? managed?.away ?? { role: manual ? "Coach 2" : "AI Coach" };
  return (
    <main inert={preparing} style={preparing ? { position: "absolute", inset: 0, visibility: "hidden" } : undefined}
      className={livePit ? "app pixi-app live-pit" : pixi ? "app pixi-app" : "app"}
      onPointerMove={moveCardPress}
      onPointerUp={(event) => finishCardPress(event, true)}
      onPointerCancel={(event) => finishCardPress(event, false)}
      onLostPointerCapture={(event) => finishCardPress(event, false)}>
      {!livePit && <header className={rallyFocus ? "match-header rally-focus-header" : "match-header"}>
        {pixi ? <MatchScoreboard cyan={cyanCount} magenta={magentaCount} phase={battle.phase} winner={battle.winner}
          competition={managed?.competition ?? (manual ? "Hot Seat" : "Match Lab")}
          home={home} away={away}
          openingHandover={pendingHandover?.opening}
          knockoutTeams={event?.kind === "knockout" ? event.knockouts?.map(({ player }) => player) : undefined} /> : <div className="brand">
          <h1 className="wordmark">BLOODZONE</h1>
          <p className="brand-tagline">PRIME TIME. NO MERCY.</p>
        </div>}
        {!pixi && <div className="header-tools">
          <span className="live-bug"><i aria-hidden="true" /> LIVE</span>
          <button className="menu-toggle" aria-label="Game menu" aria-haspopup="dialog"
            onClick={() => setOverlay("menu")}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 6h16M4 12h16M4 18h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </div>}
      </header>}
      {pixi ? <PixiMatch home={home} away={away} preparing={preparing} onMenu={demo?.menu ?? (() => { setCardDrag(null); setOverlay("menu"); })} key={`${shown.width}×${shown.height}`} development={!managed}
        onExit={managed?.onExit} qualifying={managed?.resultLabel === "Qualifying Result"} match={{
        prediction, casualties: projected ? visible.units.filter(u=>!shown.units.some(v=>v.id===u.id)) : [],
        authority:counted, readiness, quietTurn:rehearsal?.reduced,
        turnMuted: !!rehearsal?.muted || audio.settings.muted || !audio.settings.master || !audio.settings.effects,
        silenceTurn:()=>audio.manager.current?.stopTurn(),
        tactics, tiles, width: shown.width, height: shown.height, phase: shown.phase, viewer, activeTeam: shown.activeTeam,
        ownActions: ownResources.actions, opposingActions: opponentResources.actions,
        opposingCount: opponentResources.hand.length, hand: handover ? [] : ownResources.hand,
        ownUnits: viewer === "blue" ? cyanCount : magentaCount,
        opposingUnits: viewer === "blue" ? magentaCount : cyanCount,
        cardsLocked: frozen || !!draft || !!overlay, selectedCardId: activeCardId, drag: cardDrag,
        cardAim: cardDrag?.target && !terrainPreview && !frozen && !overlay ? {
          tile: cardDrag.target,
          valid: legalCardTiles.has(key(cardDrag.target)) && !!proposal && !proposal.error,
        } : undefined,
        inspectingUnit: inspectedUnit, interactionBlocked: !!overlay,
        selectedUnit: selected, ghost, ghostReadout: ghost && fighterReadout(battle, ghost),
        cardGhost, cardGhostReadout: cardGhost && proposal && fighterReadout(proposal.state, cardGhost),
        cardObstacle: definition?.effect.type === "barricade" && proposal ? cardTarget : undefined,
        terrainPreview,
        onInvalidTerrainAnchor: arenaCard && cardDraft && !frozen ? (target) => setCardDraft({ cardId: cardDraft.cardId, target }) : undefined,
        route: plannedMovement.length ? [plannedMovement[0].actions[0].from, ...plannedMovement.map((entry) => entry.actions[0].to)] : undefined,
        retreatRoute: choosingRetreat && plannedRetreat.length ? [plannedRetreat[0].actions[0].from,
          ...plannedRetreat.map((entry) => entry.actions[0].to)] : undefined,
        attackOrder: draft?.attacks?.flatMap((attack, index) => {
          const aim = attack.events[0]?.actions[0];
          if (!aim || (editedAttack && index !== editIndex)) return [];
          return [{ ...aim, index: index + 1, knockouts: attack.events.flatMap((entry) => entry.knockouts ?? []) }];
        }),
        activationTag: editedAttack ? `EDIT SHOT ${editIndex! + 1}` : editStep === "move" ? "EDIT MOVE"
          : stage === "momentum" ? "MOMENTUM" : choosingRetreat ? "RETREAT" : chargeOnly ? "CHARGE" : undefined,
        ranged: selected && fighterTraits(shown,selected).attributes.range > 1,
        aim: shot && forecast ? { ...shot, ...forecast, absorbed } : undefined,
        rallyPreview: proposal?.rallyTargets.find((unit) => unit.id === rallyTargetId),
        rallyFocus,
        forecastLines: planError ? [planError] : [coverNotice, draft?.notice, ...terrainReturns ?? []].filter((line): line is string => !!line),
        event, combatCues: effects,
        previewSound: (sound) => audio.manager.current?.play(sound),
        audioStatus: () => audio.manager.current?.status ?? "unavailable",
        previewCombatAudio: (cues) => playCombatAudio(audio.manager.current, cues, 620),
        defeatedFighters, eventMs: playbackMs, fast: speed === "fast", resolving, confirmed: playback?.index === -1 && !aiTurn && !setup,
        handover, status, turnLabel: setup ? "OPENING SETUP" : `ROUND ${shown.turn} / ${teamName(shown.activeTeam)}`,
        coachTip: coachTip(),
        turn: shown.phase === "setup" ? 0 : shown.turn, winner: battle.winner, receipt:battle.winner ? managed?.receipt?.() : undefined, controls, turnControl, cycleFighter,
        ready: shown.activeTeam === viewer ? ready : 0, manual,
        onTile: interactTile,
        onCard: (cardId) => {
          if (frozen || draft) return;
          if (cardDraft?.cardId !== cardId) audio.manager.current?.play("card");
          setResolutionError(undefined);
          setInspectedUnitId(undefined);
          setCardDraft((current) => current?.cardId === cardId && !current.target ? null : { cardId });
        },
        onDismiss: () => {
          dismissInspection();
          if (draft) command({ type: "cancel" });
        },
        onAbortGesture: () => {
          setCardDrag(null);
          setInspectedUnitId(undefined);
        },
        onInspectUnit: (unit) => {
          if (!overlay) setInspectedUnitId((previous) => previous === unit.id ? undefined : unit.id);
        },
        inspectVision: (unit) => attackVision(shown, unit),
        inspectProjection: (unit) => {
          if (resolving || !proposal?.ready) return undefined;
          const projected = proposal.state.units.find(({ id }) => id === unit.id);
          return projected && fighterReadout(proposal.state, projected);
        },
        onDrag: (cardId, point, target) => {
          if (frozen || draft || overlay) return;
          setInspectedUnitId(undefined);
          setCardDraft(null);
          setCardDrag({ cardId, ...point, target });
        },
        onDrop: (cardId, target) => {
          setCardDrag(null);
          if (target && !overlay) dropCard(cardId, target);
        },
        onFallback: () => {
          resetSceneInteraction();
          if (coreTestActive) setCoreTestFallback(true);
          else setPixi(false);
        },
      }} /> : <>
      <div className={unitControls.length ? "game-layout dismiss-on-tap" : "game-layout"}
        onClick={(event) => {
          if (unitControls.length && event.target instanceof Element && !event.target.closest("button"))
            command({ type: "cancel" });
        }}>
        <section className="battle-section" aria-label="Arena"
          style={{ "--arena-ratio": shown.width / shown.height } as React.CSSProperties}>
          <MatchSide battle={shown} opponent onTurn={!setup && !battle.winner && shown.activeTeam === opponent} team={opponent} actions={opponentResources.actions} count={opponentResources.hand.length}
            unit={shownUnit?.player === opponent ? shownUnit : undefined} />
          <div className="arena-slot">
            <div className="map-frame">
              <div className={`board${playback?.index === -1 ? " priming" : ""}`} style={{
                aspectRatio: `${shown.width}/${shown.height}`,
                "--event-ms": `${eventMs}ms`,
              } as React.CSSProperties}>
                <div className="tiles" ref={tilesRef} style={columns}>
                  {tiles.map((tile, i) => {
                    const { p, obstacle, deployment, move, retreat, attack, targetNow, targetLater, previewHit, cardTile, cardPreviewTile, active } = tile;
                    return (
                      <button key={i} type="button"
                        className={`tile ${(p.x + p.y) % 2 ? "alternate" : ""} ${obstacle ? "obstacle" : ""} ${deployment ? `deployment-zone ${viewer}` : ""} ${move || retreat ? "legal move" : attack ? "legal attack" : ""} ${active ? "selected" : ""} ${cardTile ? "card-target" : ""} ${cardPreviewTile ? "card-preview" : ""} ${targetNow || previewHit ? "shot-in-range" : targetLater ? "shot-after-move" : ""}`}
                        disabled={tile.disabled}
                        aria-label={tile.label}
                        onClick={() => interactTile(tile)}
                      >
                        {(move || cardTile) && <span className="legal-mark" />}
                      </button>
                    );
                  })}
                </div>
                {(event?.kind === "shot" || ghost || shot) && (
                  <svg className="orders-overlay" viewBox={`0 0 ${shown.width * 100} ${shown.height * 100}`} aria-hidden="true">
                    {event?.kind === "shot" && event.actions.map(({ from, to, unitId }) => (
                      <path key={unitId} className="shot-trace" d={`M${svgPoint(from)} L${svgPoint(to)}`} />
                    ))}
                    {draft && ghost && (
                      <polyline className="preview-route"
                        points={[ghost, ...draft.movement.map((entry) => entry.actions[0].to)].map(svgPoint).join(" ")} />
                    )}
                    {shot && <path className="preview-aim" d={`M${svgPoint(shot.from)} L${svgPoint(shot.to)}`} />}
                  </svg>
                )}
                <div className="characters" aria-hidden="true">
                  {ghost && (
                    <div style={position(ghost)} className={`character ghost ${ghost.player}`}>
                      <div className="unit-token"><Symbol kind={ghost.kind} /></div>
                    </div>
                  )}
                  {proposal?.unit && definition?.effect.type === "deploy" && (
                    <div style={position(proposal.unit)} className={`character ghost ${proposal.unit.player}`}>
                      <div className="unit-token"><Symbol kind={proposal.unit.kind} /></div>
                    </div>
                  )}
                  {shown.units.map((unit) => (
                    <div key={unit.id} style={position(unit)}
                      className={`character ${unit.player}${selected?.id === unit.id ? " chosen" : ""}${(stage === "attack" && targets.has(unit.id)) || unit.id === shotTarget?.id ? " targetable" : ""}${unit.readyRound !== undefined ? " waiting" : ""}${shown.completed.includes(unit.id) ? " completed" : isAvailable(shown, unit.id) ? " available" : ""}`}>
                      <div className="unit-token">
                        <Symbol kind={unit.kind} />
                        <span className="defence">{unit.defence}</span>
                        {(isFrozen(unit) || isEnsnared(unit) || unit.readyRound !== undefined) &&
                          <span className="waiting-mark" title={temporaryStatusDetails(shown, unit).join(" ")}>
                            {isFrozen(unit) ? "❄" : unit.readyRound !== undefined ? "⏱" : ""}{isEnsnared(unit) ? "⊣" : ""}
                          </span>}
                        {shot && unit.id === shotTarget?.id && (
                          <span className="forecast-damage">−{shot.amount}</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                {(event?.kind === "damage" || event?.kind === "knockout" || event?.kind === "card" || event?.status) && (
                  <div className="effects" aria-hidden="true">
                    {event.actions.map((action) => (
                      <div key={`${key(action.to)}-${playback?.index}`} className={`effect ${event.kind}`} style={position(action.to)}>
                        <span>{event.feedback ?? (event.kind === "knockout" ? "KO" : event.kind === "card" ? "✦" : `−${action.amount}`)}</span>
                      </div>
                    ))}
                  </div>
                )}
                {battle.winner && (
                  <div className={`match-result ${battle.winner}`} aria-hidden="true">
                    <span>FINAL RESULT</span>
                    <strong>{resultLabel}</strong>
                  </div>
                )}
                {!frozen && selected && (
                  <UnitActions unit={selected} width={shown.width} height={shown.height}
                    targets={retreat || movement ? Array.from((retreat ?? movement)!.values(), (path) => path[path.length - 1])
                      : shown.units.filter((unit) => stage === "attack" ? targets.has(unit.id) : unit.id === shotTarget?.id)}
                    action={unitControls[1].label}
                    onCancel={unitControls[0].run}
                    onAction={unitControls[1].run} />
                )}
              </div>
            </div>
          </div>
          <div className="map-legend">
            {definition && <span className="card-description">{cardMessage}</span>}
            {stage === "move" && targets.size > 0 && <span className="vision-now">In range now</span>}
            {stage === "move" && [...potentialTargets].some((id) => !targets.has(id)) && <span className="vision-later">In range after a move</span>}
            {ghost && <span className="ghost-label">Starting tile</span>}
          </div>
          <MatchSide battle={shown} onTurn={!setup && !battle.winner && shown.activeTeam === viewer} team={viewer} actions={ownResources.actions} count={ownResources.hand.length}
            hand={handover ? undefined : ownResources.hand} selectedCard={selectedCard}
            unit={proposal?.unit ?? (shownUnit?.player === viewer ? shownUnit : undefined)}
            locked={frozen || !!draft}
            onCardPointerDown={startCardPress}
            onCard={(cardId, fromPointer) => {
              if (!cardPress.current && (!fromPointer || !suppressCardClick.current)) setCardDraft({ cardId });
            }} />
          <div className="sr-only" role="status">
            {setup ? "Opening setup." : `${teamName(shown.activeTeam)} · Round ${shown.turn}.`} {status}
          </div>
        </section>
      </div>
      <footer className="turn-dock">
        <div className="dock-inner">
          <div className="dock-status">
            <span className="broadcast-round">
              {setup ? "OPENING SETUP" : <>ROUND {shown.turn} <b className={shown.activeTeam}>{teamName(shown.activeTeam)}</b></>}
            </span>
            <strong>{banner}</strong>
          </div>
          {!resolving && handover ? (
            <button className="resolve-button" onClick={() => setHandover(null)}>Ready</button>
          ) : !frozen && cardDraft ? (
            <div className="activation-actions">
              <button onClick={cancelCard}>Cancel</button>
              <button className="resolve-button" disabled={!proposal?.ready} onClick={confirm}>{choosingRally && !proposal?.ready ? "Aim Rally" : "Confirm"}</button>
            </div>
          ) : cardDrag ? null : !frozen && setup ? (
            <div className="activation-actions">
              {hasSetupPlays && (
                <button onClick={undo}>Undo</button>
              )}
              <button className="resolve-button" disabled={!setupReady}
                onClick={commit}>Commit setup</button>
            </div>
          ) : resolving ? (
            <div className="playback-controls">
              <button className="speed-button" aria-label={speed === "normal" ? "Switch to fast playback" : "Switch to normal playback"}
                onClick={toggleSpeed}>
                {speed === "normal" ? "1×" : "3×"}
              </button>
              <button className="resolve-button" onClick={skip}>Skip to end</button>
            </div>
          ) : !frozen && draft && extendedControls.length ? (
            <div className="activation-actions">{extendedControls.map((control) =>
              <button key={control.label} onClick={control.run}>{control.label}</button>)}</div>
          ) : !aiTurn && !selected && (
            <button className="resolve-button"
              onClick={endOrRestart}>
              {battle.winner ? managed?.resultLabel ?? "Rematch" : "End Turn"}
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M3 12h16m-6-6 6 6-6 6" fill="none" stroke="currentColor" strokeWidth="1.5" />
              </svg>
            </button>
          )}
        </div>
      </footer>
      {cardDrag && definition && (
        <div className="dragged-card" aria-hidden="true" style={{ left: cardDrag.x, top: cardDrag.y }}>
          <strong>{definition.name}</strong>
          <span>{definition.cost} ACT</span>
        </div>
      )}
      </>}
      {pendingSave && <div className="series-save-retry bz-ui" role="alert">
        <p>Match progress could not be saved.</p>
        <button className="arcade primary bz-control" type="button" onClick={() => presentResolution(pendingSave.result, pendingSave.forcePlayback)}><span>Retry save</span></button>
        <button className="bz-control bz-nav" type="button" onClick={managed?.onExit}>Main Menu</button>
      </div>}
      {overlay && (overlay !== "lab" && overlay !== "studio" || !managed) && (
        <dialog className={utility ? "game-dialog utility bz-ui" : overlay === "studio" ? "game-dialog studio-dialog" : "game-dialog"}
          ref={dialogRef} aria-labelledby="overlay-title" onClose={() => setOverlay(null)}>
          <div className={utility ? "dialog-heading bz-masthead" : "dialog-heading"}>
            <h2 id="overlay-title" className={overlay === "menu" ? "sr-only" : undefined}>
              {{ menu: "BLOODZONE", help: "How to play", lab: "Match lab", studio: "Broadcast Studio", settings: "Settings" }[overlay]}
            </h2>
            {(overlay === "help" || overlay === "settings") && <button className={utility ? "bz-control bz-nav" : undefined} type="button" onClick={() => setOverlay("menu")}>Game Menu</button>}
            <form method="dialog"><button className={utility ? "bz-control bz-nav" : undefined} aria-label="Close dialog">Close</button></form>
          </div>
          {overlay === "menu" ? (
            <div className="game-menu">
              <div className="menu-brand">
                <img
                  className="menu-logo"
                  src={pixi ? brandLogo : `${import.meta.env.BASE_URL}assets/bloodzone-logo.png`}
                  width={pixi ? brandLogoSize.width : 1280}
                  height={pixi ? brandLogoSize.height : 427}
                  alt="BLOODZONE. PRIME TIME. NO MERCY."
                />
              </div>
              {managed ? <>
                <button onClick={() => setOverlay("settings")}>Settings</button>
                <button onClick={managed.onExit}>Main Menu</button>
              </> : <button onClick={() => setOverlay("lab")}>Match lab</button>}
              <button onClick={() => setOverlay("help")}>How to play</button>
              {pixi && <button type="button" onClick={() => {
                const dialog = dialogRef.current;
                const controls = dialog?.closest("main")?.querySelector<HTMLDetailsElement>(".pixi-access");
                if (!dialog || !controls) return;
                dialog.close();
                controls.open = true;
                controls.querySelector("summary")?.focus();
              }}>Accessible match controls</button>}
              {pixi && <button aria-pressed={audio.settings.muted}
                onClick={() => audio.setMuted(!audio.settings.muted)}>
                {audio.settings.muted ? "Unmute audio" : "Mute audio"}
              </button>}
              {!managed && <div className="build-info" aria-label="Build information">
                <strong>BLOODZONE — Development Build</strong>
                <span>{__BUILD_INFO__.local ? "Local" : "GitHub Pages"} · {__BUILD_INFO__.branch}</span>
                <span>
                  Commit {__BUILD_INFO__.local || !__BUILD_INFO__.revision
                    ? __BUILD_INFO__.commit
                    : <a href={`https://github.com/grcyber101/bloodzone/commit/${__BUILD_INFO__.revision}`}>{__BUILD_INFO__.commit}</a>}
                </span>
                <time dateTime={__BUILD_INFO__.builtAt}>{__BUILD_INFO__.builtAt.slice(0, 19).replace("T", " ")} UTC</time>
              </div>}
            </div>
          ) : overlay === "studio" ? (
            <BroadcastStudio onBack={() => setOverlay("lab")} />
          ) : overlay === "help" ? (
            <HowToPlay pixi={pixi} />
          ) : (
            <div className="debug-content">
              {!managed && !coreTestActive && <label className="check">
                <input type="checkbox" checked={pixi}
                  onChange={(e) => { resetSceneInteraction(); setPixi(e.target.checked); }} />
                Use PixiJS renderer
              </label>}
              {!managed && !coreTestActive && <label className="check">
                <input type="checkbox" checked={manual} disabled={resolving || !!cardDraft || !!handover || !!draft || (setup && battle.setup.blue.committed)}
                  onChange={(e) => {
                    setDraft(null);
                    setManual(e.target.checked);
                  }} />
                Manual control of both teams
              </label>}
              <MatchPreferenceControls preferences={preferences} audio={pixi ? audio : undefined} />
              {!managed && pixi && <label>Arena dimensions
                <select value={arenaPreset} onChange={(event) => {
                  if (isArenaPreset(event.target.value)) setArenaPreset(event.target.value);
                }}>
                  {Object.entries(arenaPresets).map(([id, { width, height }]) =>
                    <option key={id} value={id}>{width} × {height}{id === defaultArenaPreset ? " (default)" : " (experimental)"}</option>)}
                </select>
              </label>}
              {!managed && <label>Match deck
                <select value={deck} onChange={(event) => {
                  const selection = event.target.value;
                  setDeck(isCoreTestDeck(selection) || selection === "mechanics" ? selection : "prototype");
                }}>
                  <option value="prototype">Prototype Deck</option>
                  <option value="mechanics">Mechanics Test Deck</option>
                  <option value="arena-test">Arena Test Deck</option>
                  <option value="special-test">Special Test Deck</option>
                </select>
              </label>}
              {!managed && isCoreTestDeck(deck) && <p>Pass the device between Coaches during setup and between turns.</p>}
              {!managed && <><button className="restart" onClick={() => {
                restart(deck, pixi ? arenaPreset : activeArena);
                dialogRef.current?.close();
              }}>{deck === "arena-test" ? (activeDeck === deck ? "Restart Arena Test" : "Start Arena Test Deck")
                : deck === "special-test" ? (activeDeck === deck ? "Restart Special Test" : "Start Special Test Deck")
                : deck === "mechanics" ? "Start Mechanics Test Deck" : "Rematch"}</button>
              {pixi && <button type="button" className="restart" onClick={() => setOverlay("studio")}>Broadcast Studio preview</button>}
              <div className="log-heading"><h3>Resolution journal</h3></div>
              <div className="event-log" tabIndex={0}>
                {!log.length && <p>No actions resolved yet.</p>}
                {log.map((entry, i) => (
                  <article key={i}>
                    <strong>{eventLabels[entry.kind]} · round {entry.state.turn}</strong>
                    <p>{entry.message}</p>
                  </article>
                ))}
              </div></>}
            </div>
          )}
        </dialog>
      )}
    </main>
  );
}
