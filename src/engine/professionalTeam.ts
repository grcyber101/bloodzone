import { palette, validEmblem, type Emblem } from "./emblem";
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
export const TEAM_NAME_LIMIT = 20;

export type CustomIdentity = Emblem & Readonly<{ name: string; emblemId: "custom" }>;
export type TeamIdentity = CustomIdentity | Readonly<{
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

export function emblemOf({ foundation, background, decoration, insignia, primary, secondary }: Emblem): Emblem {
  return { foundation, background, decoration, insignia, primary, secondary };
}

export function identityColour(identity: Partial<TeamIdentity>, channel: "primary" | "secondary") {
  const id = identity[channel];
  if (!id) return;
  if (identity.emblemId === "custom" && Object.hasOwn(palette, id))
    return { name: id, hex: palette[id as keyof typeof palette] };
  return TEAM_COLOURS[id as keyof typeof TEAM_COLOURS];
}

const printable = (value: string) => !/[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]/u.test(value);
export function teamName(value: string) {
  const name = value.trim();
  return name && printable(value) && Array.from(name).length <= TEAM_NAME_LIMIT ? name : undefined;
}

function legacyName(value: string) {
  const name = value.trim().replace(/ +/g, " ");
  return name.length >= 2 && name.length <= 24 &&
    /^[\p{L}\p{N}][\p{L}\p{M}\p{N} .&’'\-]*$/u.test(name) ? name : undefined;
}

function isIdentityDraft(value: unknown): value is TeamIdentity {
  if (isRecord(value) && value.emblemId === "custom") {
    return typeof value.name === "string" && printable(value.name) && Array.from(value.name.trim()).length <= TEAM_NAME_LIMIT &&
      validEmblem(emblemOf(value as CustomIdentity));
  }
  return isRecord(value) && typeof value.name === "string" && value.name.length <= 24 &&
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
  if (teams.length >= 3 || series?.status !== "qualified" || !isDraftSeries(series) || !isIdentityDraft(identity) ||
      identity.primary === identity.secondary || !isId(id) || !Number.isSafeInteger(now) || now < 0 ||
      teams.some((team) => team.id === id || team.foundingSeriesId === series.id)) return;
  const name = identity.emblemId === "custom" ? teamName(identity.name) : legacyName(identity.name);
  if (!name) return;
  const { victories, defeats, draws, roster, history } = series;
  return immutableProfessionalTeam({
    ...(identity.emblemId === "custom" ? { ...emblemOf(identity), emblemId: identity.emblemId } :
      { primary: identity.primary, secondary: identity.secondary, emblemId: identity.emblemId }), id, name,
    roster, foundingRoster: roster, foundingSeriesId: series.id, foundingRecord: { victories, defeats, draws },
    foundingHistory: history, registeredAt: Math.max(now, series.updatedAt),
  });
}

export function isProfessionalTeam(value: unknown): value is ProfessionalTeam {
  if (!isRecord(value)) return false;
  const { id, name, primary, secondary, emblemId, roster, foundingRoster, foundingSeriesId, foundingRecord, foundingHistory, registeredAt } = value;
  return isId(id) && isIdentityDraft(value) && (emblemId === "custom" ? teamName(value.name) : legacyName(value.name)) === name &&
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
