import { mr } from '../domain/strings.mr';
import type { CategoryId } from '../domain/types';

export const views = [
  'home',
  'communicate',
  'result',
  'inventory',
  'editor',
  'history',
  'settings',
  'calibration',
  'enrollment',
  'directGuess',
  'lab',
] as const;

export type View = (typeof views)[number];

export type NavState = {
  view: View;
  editingId: string | null;
  editorCategory: CategoryId | null;
  editorReturn: 'inventory' | 'communicate';
  guessItemId: string | null;
  categoryId: CategoryId | null;
};

export type NavEvent =
  | { type: 'go'; view: View }
  | { type: 'edit-item'; itemId: string }
  | { type: 'new-item'; categoryId?: CategoryId | null; returnTo?: 'inventory' | 'communicate' }
  | { type: 'guess'; itemId: string }
  | { type: 'start-category'; categoryId: CategoryId };

export const initialView: View = 'home';

/** `#/lab` and `?lab=1` open the phone recorder. Every other URL stays on the in-app screen. */
export function viewFromLocation(hash: string, search: string): View | null {
  const path = hash.replace(/^#/, '').split('?')[0]?.replace(/\/+$/, '') ?? '';
  if (path === '/lab' || path === 'lab') return 'lab';
  const params = new URLSearchParams(search.replace(/^\?/, ''));
  if (params.get('lab') === '1') return 'lab';
  return null;
}

export function initialNavFromLocation(hash = '', search = ''): NavState {
  const view = viewFromLocation(hash, search);
  return view ? { ...initialNav, view } : initialNav;
}

export const initialNav: NavState = {
  view: 'home',
  editingId: null,
  editorCategory: null,
  editorReturn: 'inventory',
  guessItemId: null,
  categoryId: null,
};

export function navigationReducer(state: NavState, event: NavEvent): NavState {
  switch (event.type) {
    case 'go':
      return { ...initialNav, view: event.view };
    case 'edit-item':
      return { ...initialNav, view: 'editor', editingId: event.itemId };
    case 'new-item':
      return {
        ...initialNav,
        view: 'editor',
        editorCategory: event.categoryId ?? null,
        editorReturn: event.returnTo ?? 'inventory',
      };
    case 'guess':
      return { ...initialNav, view: 'communicate', guessItemId: event.itemId };
    case 'start-category':
      return { ...initialNav, view: 'communicate', categoryId: event.categoryId };
    default:
      return state;
  }
}

export const viewTitle: Record<View, string> = {
  home: mr.wordmark,
  communicate: mr['prompt.what'],
  result: mr['result.line'],
  inventory: mr['inventory.title'],
  editor: mr['else.add'],
  history: mr['nav.history'],
  settings: mr['nav.settings'],
  calibration: mr['cal.quiet'],
  enrollment: mr['enroll.title'],
  directGuess: mr['nav.guess'],
  lab: 'रेकॉर्डिंग',
};
