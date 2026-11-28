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

export type NavEvent = {
  type: 'go';
  view: View;
};

export const initialView: View = 'home';

export function navigationReducer(state: View, event: NavEvent): View {
  switch (event.type) {
    case 'go':
      return event.view;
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
