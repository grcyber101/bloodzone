import { useState, type ReactNode } from "react";
import { createDraftSeriesStorage } from "../draft/draftSeriesStorage";
import { exhibitionSaveVersion, exhibitionStorageKey } from "../exhibition/exhibitionSession";
import { progressionStorageKey } from "../progressionStorageKey";
import { buildRewardExhibitionFixture, buildProgressionFixture, progressionFixtures, type ProgressionFixture } from "./progressionFixtures";
import "./progressionLab.css";

const fixtureOptions = Object.entries(progressionFixtures);
const developmentStorage = () => createDraftSeriesStorage(() => globalThis.localStorage, true);

export function ProgressionLab({ renderGame }: { renderGame: (openFixtures: () => void, blockRewardWrites: boolean, preview?: ProgressionFixture) => ReactNode }) {
  const [storage] = useState(developmentStorage);
  const [stored, setStored] = useState(storage.read);
  const requested = new URLSearchParams(location.search).get("fixture");
  const preset = fixtureOptions.find(([id]) => id === requested)?.[0] as ProgressionFixture | undefined;
  const [choosing, setChoosing] = useState(!!preset || stored.kind !== "ready" || stored.raw === null);
  const [selected, setSelected] = useState<ProgressionFixture>(preset ?? "fresh");
  const [preview, setPreview] = useState<ProgressionFixture>();
  const [confirming, setConfirming] = useState<ProgressionFixture>();
  const [blockRewardWrites, setBlockRewardWrites] = useState(false);
  const [error, setError] = useState<string>();

  function openFixtures() {
    setStored(storage.read());
    setConfirming(undefined);
    setError(undefined);
    setChoosing(true);
  }

  function replace(fixture: ProgressionFixture) {
    if (stored.kind === "unavailable") {
      setStored(storage.read());
      setConfirming(undefined);
      setError("Progression storage could not be read. Retry once it is available.");
      return;
    }
    const next = buildProgressionFixture(fixture);
    const saved = storage.write(next, stored.raw);
    if (saved.kind !== "saved") {
      setStored(storage.read());
      setConfirming(undefined);
      setError(saved.kind === "conflict" ? "Another playtest tab changed the save. Review your choice and try again."
        : "The development save could not be written. Try again.");
      return;
    }
    const match = buildRewardExhibitionFixture(fixture, next);
    if (match !== undefined) {
      const key = progressionStorageKey(exhibitionStorageKey, true);
      try {
        if (match) localStorage.setItem(key, JSON.stringify({ version: exhibitionSaveVersion, match,
          rewardEligible: match.battle.phase === "complete" && match.battle.winner === "blue" }));
        else localStorage.removeItem(key);
      } catch {
        setStored(storage.read());
        setConfirming(undefined);
        setError("The development match fixture could not be saved. Retry the fixture.");
        return;
      }
    }
    setConfirming(undefined);
    setError(undefined);
    if (preset) {
      const url = new URL(location.href);
      url.searchParams.delete("fixture");
      history.replaceState(history.state, "", url);
    }
    setPreview(fixture);
    setChoosing(false);
  }

  return <>
    <div className="progression-dev-label">DEV PLAYTEST</div>
    {choosing ? <main className="progression-lab" aria-labelledby="progression-title">
      <header><span>Developer tools</span><h1 id="progression-title">Progression Fixtures</h1></header>
      <p>Load a starting point for the real game. This save is isolated from regular play. All fixtures also replace the development match slot.</p>
      <label>Starting point
        <select value={selected} disabled={!!confirming} onChange={(event) => setSelected(event.target.value as ProgressionFixture)}>
          {fixtureOptions.map(([id, { label }]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      <label><input type="checkbox" checked={blockRewardWrites}
        onChange={(event) => setBlockRewardWrites(event.target.checked)} /> Simulate reward save failure</label>
      {error && <p role="alert">{error}</p>}
      {confirming ? <section className="progression-confirm" aria-label="Confirm fixture replacement">
        <p>Replace the current development save with <strong>{progressionFixtures[confirming].label}</strong>?</p>
        <button type="button" autoFocus onClick={() => setConfirming(undefined)}>Cancel</button>
        <button type="button" onClick={() => replace(confirming)}>Replace development save</button>
      </section> : <>
        <button type="button" onClick={() => setConfirming(selected)}>Load fixture</button>
        <div className="progression-lab-secondary">
          <button type="button" onClick={() => setChoosing(false)}>Continue playtest</button>
          <button type="button" onClick={() => setConfirming("fresh")}>Reset development save</button>
        </div>
      </>}
    </main> : renderGame(openFixtures, blockRewardWrites, preview)}
  </>;
}
