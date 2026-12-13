import { ownsLegalRoster, type CardCollection } from "./cardCollection";
import { isCoreRoster } from "./coreSet";
import { foundingRules } from "./teamDraft";
import { isDraftSeries, type DraftSeries } from "./draftSeries";

export const TEAM_COLOURS = {
  crimson: { name: "Crimson", hex: "#e34554" },
  brass: { name: "Brass", hex: "#efbe60" },
  ice: { name: "Ice", hex: "#79dce9" },
  violet: { name: "Violet", hex: "#ba90ec" },
  jade: { name: "Jade", hex: "#72d3a0" },
  ivory: { name: "Ivory", hex: "#f2e4cd" },
} as const;
export const TEAM_EMBLEMS = { hammer: "Twin Hammers", crown: "Iron Crown", falcon: "Strike Falcon", bolt: "Double Bolt" } as const;
export const TEAM_NAME_LIMIT = 24;

export type TeamIdentity = Readonly<{
  name: string;
  primary: keyof typeof TEAM_COLOURS;
  secondary: keyof typeof TEAM_COLOURS;
  emblemId: keyof typeof TEAM_EMBLEMS;
}>;
export type RegistrationDraft = Readonly<{ seriesId: string; identity: TeamIdentity }>;
type QualifiedSeries = Extract<DraftSeries, { status: "qualified" }>;
export type ProfessionalTeam = Readonly<TeamIdentity & {
  id: string;
  roster: QualifiedSeries["roster"];
  foundingRoster: QualifiedSeries["roster"];
  foundingSeriesId: string;
  foundingRecord: Readonly<Pick<QualifiedSeries, "victories" | "defeats" | "draws">>;
  foundingHistory: QualifiedSeries["history"];
  registeredAt: number;
}>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function isId(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export function teamName(value: string) {
  const name = value.trim().replace(/ +/g, " ");
  return name.length >= 2 && name.length <= TEAM_NAME_LIMIT &&
    /^[\p{L}\p{N}][\p{L}\p{M}\p{N} .&’'\-]*$/u.test(name) ? name : undefined;
}

function isIdentityDraft(value: unknown): value is TeamIdentity {
  return isRecord(value) && typeof value.name === "string" && value.name.length <= TEAM_NAME_LIMIT &&
    !/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(value.name) &&
    typeof value.primary === "string" && Object.hasOwn(TEAM_COLOURS, value.primary) &&
    typeof value.secondary === "string" && Object.hasOwn(TEAM_COLOURS, value.secondary) &&
    typeof value.emblemId === "string" && Object.hasOwn(TEAM_EMBLEMS, value.emblemId);
}

export function isRegistrationDraft(value: unknown, series: DraftSeries | null): value is RegistrationDraft {
  return series?.status === "qualified" && isRecord(value) && value.seriesId === series.id && isIdentityDraft(value.identity);
}

// Clone and freeze the founding data so it is independent from the retired Draft Series.
export function immutableProfessionalTeam(team: ProfessionalTeam): ProfessionalTeam {
  return Object.freeze({
    ...team, roster: Object.freeze([...team.roster]), foundingRoster: Object.freeze([...team.foundingRoster]),
    foundingRecord: Object.freeze({ ...team.foundingRecord }),
    foundingHistory: Object.freeze(team.foundingHistory.map((match) => Object.freeze({
      ...match, opponent: Object.freeze({ roster: Object.freeze([...match.opponent.roster]), profile: Object.freeze({ ...match.opponent.profile }) }),
    }))),
  });
}

export function establishProfessionalTeam(series: DraftSeries | null, identity: TeamIdentity,
  teams: readonly ProfessionalTeam[], id: string, now: number): ProfessionalTeam | undefined {
  if (series?.status !== "qualified" || !isDraftSeries(series) || !isIdentityDraft(identity) ||
      identity.primary === identity.secondary || !isId(id) || !Number.isSafeInteger(now) || now < 0 ||
      teams.some((team) => team.id === id || team.foundingSeriesId === series.id)) return;
  const name = teamName(identity.name);
  if (!name) return;
  const { victories, defeats, draws, roster, history } = series;
  return immutableProfessionalTeam({
    id, name, primary: identity.primary, secondary: identity.secondary, emblemId: identity.emblemId,
    roster, foundingRoster: roster, foundingSeriesId: series.id, foundingRecord: { victories, defeats, draws },
    foundingHistory: history, registeredAt: Math.max(now, series.updatedAt),
  });
}

export function isProfessionalTeam(value: unknown): value is ProfessionalTeam {
  if (!isRecord(value)) return false;
  const { id, name, primary, secondary, emblemId, roster, foundingRoster, foundingSeriesId, foundingRecord, foundingHistory, registeredAt } = value;
  return isId(id) && isIdentityDraft({ name, primary, secondary, emblemId }) && typeof name === "string" && teamName(name) === name &&
    primary !== secondary && isCoreRoster(roster) && Array.isArray(foundingRoster) && isRecord(foundingRecord) &&
    isDraftSeries({
      ...foundingRecord, status: "qualified", id: foundingSeriesId, roster: foundingRoster, draft: { rules: foundingRules(foundingRoster), picks: foundingRoster, offer: null },
      history: foundingHistory, currentMatch: null, createdAt: 0, updatedAt: registeredAt,
    });
}

// Versions before roster editing stored the founding and active deck in one field.
export function restoreProfessionalTeam(value: unknown, legacy: boolean): ProfessionalTeam | undefined {
  const candidate = legacy && isRecord(value) ? { ...value, foundingRoster: value.roster } : value;
  if (isProfessionalTeam(candidate)) return immutableProfessionalTeam(candidate);
}

export function updateProfessionalRoster(team: ProfessionalTeam, roster: readonly string[], collection: CardCollection) {
  if (!ownsLegalRoster(collection, roster)) return;
  return Object.freeze({ ...team, roster: Object.freeze([...roster]) });
}

export function unownedProfessionalRosters(teams: readonly ProfessionalTeam[], collection: CardCollection) {
  return teams.filter(({ roster }) => !ownsLegalRoster(collection, roster)).map(({ id }) => id);
}
