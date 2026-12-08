/** Gitignored files under public/demo/. A plain production build must not ship them. */
export const LOCAL_PORTRAIT_FILES = ['son.jpg', 'daughter-in-law.jpg', 'grandson.jpg'] as const;

export function isLocalPortrait(file: string): boolean {
  return (LOCAL_PORTRAIT_FILES as readonly string[]).includes(file);
}
