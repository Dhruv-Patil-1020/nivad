/**
 * WCAG 2 relative luminance for the text and boundary pairs this app actually paints.
 * Person-facing text must be at least 7:1. Caregiver text must be at least 4.5:1.
 * The saturated Stop fill uses the AA minimum.
 * Control boundaries must be at least 3:1. Inactive (disabled) text is not a failure.
 */
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8');

function token(name) {
  const match = css.match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!match) throw new Error(`missing ${name} in tokens.css`);
  return match[1].toLowerCase();
}

const color = {
  bg: token('--color-bg'),
  surface: token('--color-surface'),
  sunk: token('--color-surface-sunk'),
  ink: token('--color-ink'),
  muted: token('--color-ink-muted'),
  line: token('--color-line'),
  control: token('--color-control-border'),
  primary: token('--color-primary'),
  primarySoft: token('--color-primary-soft'),
  listen: token('--color-listen'),
  listenSoft: token('--color-listen-soft'),
  possible: token('--color-possible'),
  confirm: token('--color-confirm'),
  confirmSoft: token('--color-confirm-soft'),
  danger: token('--color-danger'),
  dangerSoft: token('--color-danger-soft'),
  white: '#ffffff',
  badge: token('--color-badge'),
  secondaryInk: token('--color-secondary-ink'),
  focus: token('--color-focus'),
  pressedPrimary: token('--color-primary-pressed'),
  pressedDanger: token('--color-danger-pressed'),
  pressedConfirm: token('--color-confirm-pressed'),
  primaryHover: token('--color-primary-hover'),
  confirmHover: token('--color-confirm-hover'),
  dangerHover: token('--color-danger-hover'),
};

function channel(value) {
  const s = value / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

function luminance(hex) {
  const h = hex.slice(1);
  const r = Number.parseInt(h.slice(0, 2), 16);
  const g = Number.parseInt(h.slice(2, 4), 16);
  const b = Number.parseInt(h.slice(4, 6), 16);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(foreground, background) {
  const lighter = Math.max(luminance(foreground), luminance(background));
  const darker = Math.min(luminance(foreground), luminance(background));
  return (lighter + 0.05) / (darker + 0.05);
}

/** @type {{ name: string; fg: string; bg: string; min: number; kind: string }[]} */
const pairs = [
  { name: 'secondary exit text', fg: color.secondaryInk, bg: color.sunk, min: 7, kind: 'person text' },
  { name: 'focus outline on surface', fg: color.focus, bg: color.surface, min: 3, kind: 'boundary' },
  { name: 'ink on bg', fg: color.ink, bg: color.bg, min: 7, kind: 'person text' },
  { name: 'ink on surface', fg: color.ink, bg: color.surface, min: 7, kind: 'person text' },
  { name: 'ink on confirm-soft', fg: color.ink, bg: color.confirmSoft, min: 7, kind: 'person text' },
  { name: 'ink on danger-soft', fg: color.ink, bg: color.dangerSoft, min: 7, kind: 'person text' },
  { name: 'ink on primary-soft', fg: color.ink, bg: color.primarySoft, min: 4.5, kind: 'caregiver text' },
  { name: 'muted on bg', fg: color.muted, bg: color.bg, min: 4.5, kind: 'supporting text' },
  { name: 'muted on surface', fg: color.muted, bg: color.surface, min: 4.5, kind: 'caregiver text' },
  { name: 'muted on primary-soft', fg: color.muted, bg: color.primarySoft, min: 4.5, kind: 'caregiver text' },
  { name: 'white on primary', fg: color.white, bg: color.primary, min: 7, kind: 'person text' },
  { name: 'white on danger', fg: color.white, bg: color.danger, min: 4.5, kind: 'person text (AA)' },
  { name: 'white on confirm', fg: color.white, bg: color.confirm, min: 7, kind: 'person text' },
  { name: 'white on pressed primary', fg: color.white, bg: color.pressedPrimary, min: 7, kind: 'person text' },
  { name: 'white on pressed danger', fg: color.white, bg: color.pressedDanger, min: 7, kind: 'person text' },
  { name: 'white on pressed confirm', fg: color.white, bg: color.pressedConfirm, min: 7, kind: 'person text' },
  { name: 'white on primary hover', fg: color.white, bg: color.primaryHover, min: 7, kind: 'person text' },
  { name: 'white on confirm hover', fg: color.white, bg: color.confirmHover, min: 7, kind: 'person text' },
  { name: 'white on danger hover', fg: color.white, bg: color.dangerHover, min: 7, kind: 'person text' },
  { name: 'primary on bg', fg: color.primary, bg: color.bg, min: 4.5, kind: 'caregiver text' },
  { name: 'primary on surface', fg: color.primary, bg: color.surface, min: 7, kind: 'person text' },
  { name: 'primary on primary-soft', fg: color.primary, bg: color.primarySoft, min: 7, kind: 'person text' },
  { name: 'listen on listen-soft', fg: color.listen, bg: color.listenSoft, min: 7, kind: 'person text' },
  { name: 'listen on bg', fg: color.listen, bg: color.bg, min: 7, kind: 'person text' },
  { name: 'possible on badge', fg: color.possible, bg: color.badge, min: 7, kind: 'person text' },
  { name: 'possible on surface', fg: color.possible, bg: color.surface, min: 7, kind: 'person text' },
  { name: 'confirm on confirm-soft', fg: color.confirm, bg: color.confirmSoft, min: 7, kind: 'person text' },
  { name: 'danger on bg', fg: color.danger, bg: color.bg, min: 4.5, kind: 'caregiver text' },
  { name: 'control border on surface', fg: color.control, bg: color.surface, min: 3, kind: 'boundary' },
  { name: 'control border on bg', fg: color.control, bg: color.bg, min: 3, kind: 'boundary' },
];

const disabled = contrast(color.muted, color.sunk);
let failed = 0;
console.log('pair | ratio | min | kind | result');
for (const pair of pairs) {
  const ratio = contrast(pair.fg, pair.bg);
  const ok = ratio + 1e-9 >= pair.min;
  if (!ok) failed += 1;
  console.log(
    `${pair.name} | ${ratio.toFixed(2)} | ${pair.min.toFixed(1)} | ${pair.kind} | ${ok ? 'pass' : 'FAIL'}`,
  );
}
console.log(
  `muted on sunk (disabled text, not a failure) | ${disabled.toFixed(2)} | — | inactive | exempt`,
);
console.log(`line on surface (not a control boundary) | ${contrast(color.line, color.surface).toFixed(2)}`);
if (failed > 0) {
  console.error(`${failed} pair(s) below the minimum`);
  process.exit(1);
}
console.log(`${pairs.length} pairs pass`);
