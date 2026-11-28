import { mr } from '../domain/strings.mr';

export const views = [
  'home',
  'communicate',
  'result',
  'inventory',
  'editor',
  'history',
  'settings',
  'calibration',
  'directGuess',
] as const;

export type View = (typeof views)[number];

export type NavState = {
  view: View;
  editingId: string | null;
};

export type NavEvent =
  | { type: 'go'; view: View }
  | { type: 'edit-item'; itemId: string }
  | { type: 'new-item' };

export const initialView: View = 'home';

export const initialNav: NavState = { view: 'home', editingId: null };

export function navigationReducer(state: NavState, event: NavEvent): NavState {
  switch (event.type) {
    case 'go':
      return { view: event.view, editingId: null };
    case 'edit-item':
      return { view: 'editor', editingId: event.itemId };
    case 'new-item':
      return { view: 'editor', editingId: null };
    default:
      return state;
  }
}

export const viewTitle: Record<View, string> = {
  home: mr.wordmark,
  communicate: mr['prompt.what'],
  result: mr['result.line'],
  inventory: mr['nav.inventory'],
  editor: mr['else.add'],
  history: mr['nav.history'],
  settings: mr['nav.settings'],
  calibration: mr['cal.quiet'],
  directGuess: mr['nav.guess'],
};
