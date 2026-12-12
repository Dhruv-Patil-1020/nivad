import { mr } from './strings.mr';

// Match the old default only when reading saved settings.
const LEGACY_DEFAULT_NAME = /^\u0906बा$/u;
const LEGACY_DEFAULT_LINE = /^\u0906बांनी हे निवडलं$/u;

function isDefaultName(name: string): boolean {
  return name === mr['person.default'] || LEGACY_DEFAULT_NAME.test(name);
}

/** The default name keeps the reviewed sentence. Other names use the editable pattern. */
export function defaultResultLine(personName: string): string {
  const name = personName.trim();
  if (name === '' || isDefaultName(name)) return mr['result.line'];
  return `${name} · निवड नोंदवली`;
}

/** A line that still matches the previous automatic sentence follows the new name. A custom sentence stays. */
export function resultLineForRename(
  currentLine: string,
  previousName: string,
  nextName: string,
  customized = false,
): string {
  if (customized) return currentLine;
  const stored = currentLine.trim();
  const previous = previousName.trim();
  const followsPrevious =
    stored === defaultResultLine(previousName) ||
    stored === `${previous} यांनी हे निवडलं` ||
    (stored === mr['result.line'] && !isDefaultName(previous));
  return followsPrevious ? defaultResultLine(nextName) : currentLine;
}

/** Pre-editor rows could keep the old default sentence beside another name. An explicit custom sentence stays. */
export function settledResultLine(
  personName: string,
  resultLine: string,
  customized: boolean | undefined,
): { resultLine: string; resultLineCustomized: boolean } {
  if (customized === true) return { resultLine, resultLineCustomized: true };
  const automatic = defaultResultLine(personName);
  if (customized === false) return { resultLine: automatic, resultLineCustomized: false };
  const stored = resultLine.trim();
  if (LEGACY_DEFAULT_LINE.test(stored) || stored === `${personName.trim()} यांनी हे निवडलं`) {
    return { resultLine: automatic, resultLineCustomized: false };
  }
  if (stored === automatic) return { resultLine: automatic, resultLineCustomized: false };
  if (stored === mr['result.line'] && !isDefaultName(personName.trim())) {
    return { resultLine: automatic, resultLineCustomized: false };
  }
  return { resultLine, resultLineCustomized: true };
}
