export function resolvePublicPath(relative: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const prefix = base.endsWith('/') ? base : `${base}/`;
  return `${prefix}${relative.replace(/^\/+/, '')}`;
}
