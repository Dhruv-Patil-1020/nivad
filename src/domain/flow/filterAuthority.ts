/**
 * The saved YAMNet switch is the required-filter authority.
 * `search` is accepted so call sites keep the URL in view, and is not read.
 * testTiming, cascade, mode, audioDebug, lab, and micdebug cannot turn the
 * filter off or force it on.
 */
export function yamnetRequired(yamnetEnabled: boolean | undefined, search = ''): boolean {
  void search;
  return yamnetEnabled !== false;
}
