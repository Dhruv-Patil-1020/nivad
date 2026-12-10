import { mr } from './strings.mr';

/** आबा keeps the reviewed sentence. Any other name uses the open pattern the caregiver can still edit. */
export function defaultResultLine(personName: string): string {
  const name = personName.trim();
  if (name === '' || name === mr['person.default']) return mr['result.line'];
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
    (stored === mr['result.line'] && previous !== mr['person.default']);
  return followsPrevious ? defaultResultLine(nextName) : currentLine;
}

/** Pre-editor rows kept आबांनी हे निवडलं beside another name. An explicit custom sentence stays. */
export function settledResultLine(
  personName: string,
  resultLine: string,
  customized: boolean | undefined,
): { resultLine: string; resultLineCustomized: boolean } {
  if (customized === true) return { resultLine, resultLineCustomized: true };
  const automatic = defaultResultLine(personName);
  if (customized === false) return { resultLine: automatic, resultLineCustomized: false };
  const stored = resultLine.trim();
  if (stored === 'आबांनी हे निवडलं' || stored === `${personName.trim()} यांनी हे निवडलं`) {
    return { resultLine: automatic, resultLineCustomized: false };
  }
  if (stored === automatic) return { resultLine: automatic, resultLineCustomized: false };
  if (stored === mr['result.line'] && personName.trim() !== mr['person.default']) {
    return { resultLine: automatic, resultLineCustomized: false };
  }
  return { resultLine, resultLineCustomized: true };
}
