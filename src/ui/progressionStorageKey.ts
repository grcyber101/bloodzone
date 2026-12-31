/** Keep progression playtests and their saved arena preferences separate. */
export function progressionStorageKey(key: `bloodzone.${string}`, playtest = false): string {
  return playtest ? key.replace(/^bloodzone\./, "bloodzone.dev.progression.") : key;
}

/** Keep an exact local backup outside live saves. Recheck both keys before removal. */
export function archiveSave(access: () => Pick<Storage, "getItem" | "setItem" | "removeItem">,
  key: string, expected: string, authorised = () => true): boolean {
  try {
    const storage = access();
    const backup = `${key}.recovery.${Date.now()}`;
    if (!authorised() || storage.getItem(key) !== expected || storage.getItem(backup) !== null) return false;
    storage.setItem(backup, expected);
    if (storage.getItem(backup) !== expected || !authorised() || storage.getItem(key) !== expected) return false;
    storage.removeItem(key);
    return storage.getItem(key) === null;
  } catch {
    return false;
  }
}
