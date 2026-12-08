/** Keep progression playtests and their saved arena preferences separate. */
export function progressionStorageKey(key: `bloodzone.${string}`, playtest = false): string {
  return playtest ? key.replace(/^bloodzone\./, "bloodzone.dev.progression.") : key;
}
