import type { CategoryId } from '../../domain/types';

/** Warm local drawings for the four home cards. No faces. */
export function CategoryArt({ id }: { id: CategoryId }) {
  if (id === 'use') {
    return (
      <svg viewBox="0 0 160 110" aria-hidden="true">
        <path d="M38 78c18-28 28-46 34-62 2-6 10-8 14-3 8 12 6 28-2 40l-18 28" fill="none" stroke="#7A2E14" strokeWidth="6" strokeLinecap="round" />
        <path d="M46 86h36" fill="none" stroke="#2B355A" strokeWidth="5" strokeLinecap="round" />
        <rect x="78" y="62" width="46" height="18" rx="6" fill="none" stroke="#2B355A" strokeWidth="4" />
        <path d="M86 71h30" stroke="#C2533C" strokeWidth="3" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'food') {
    return (
      <svg viewBox="0 0 160 110" aria-hidden="true">
        <ellipse cx="108" cy="62" rx="36" ry="22" fill="none" stroke="#5C3A12" strokeWidth="4" />
        <circle cx="96" cy="58" r="8" fill="#DDA538" />
        <circle cx="116" cy="66" r="6" fill="#C2533C" />
        <path d="M100 74h22" stroke="#7C8D71" strokeWidth="4" strokeLinecap="round" />
        <path d="M48 78V40" stroke="#7A2E14" strokeWidth="5" strokeLinecap="round" />
        <path d="M40 48h16" stroke="#2B355A" strokeWidth="4" strokeLinecap="round" />
        <path d="M48 40c8 0 10 8 8 14" fill="none" stroke="#DDA538" strokeWidth="4" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'body') {
    return (
      <svg viewBox="0 0 160 110" aria-hidden="true">
        <path d="M28 78h104v14H28z" fill="#EFE3CE" stroke="#3E4A38" strokeWidth="4" />
        <path d="M36 78V58h70v20" fill="#FAF4E8" stroke="#3E4A38" strokeWidth="4" />
        <rect x="42" y="48" width="36" height="18" rx="6" fill="#F5EBE0" stroke="#2B355A" strokeWidth="3" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 160 110" aria-hidden="true">
      <circle cx="62" cy="42" r="12" fill="#EFE3CE" stroke="#2B355A" strokeWidth="4" />
      <path d="M44 86c2-18 10-26 18-26s16 8 18 26" fill="#7A2E14" stroke="#2B355A" strokeWidth="3" />
      <circle cx="104" cy="46" r="11" fill="#EFE3CE" stroke="#2B355A" strokeWidth="4" />
      <path d="M88 88c2-16 8-24 16-24s14 8 16 24" fill="#C2533C" stroke="#2B355A" strokeWidth="3" />
    </svg>
  );
}
