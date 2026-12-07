/** Line icons of the + menu, drawn in a 24 x 24 box with round caps and joins (stroke only, so any theme's ink works). Pure TS. */
export type MenuIcon = 'spaced' | 'guided' | 'joseki' | 'link' | 'unlink' | 'export' | 'lessons' | 'edit' | 'delete';

export const MENU_ICON_PATHS: Record<MenuIcon, string[]> = {
  // an hourglass
  spaced: [
    'M6 3H18',
    'M6 21H18',
    'M7 3C7 8 10 9.5 12 12C10 14.5 7 16 7 21',
    'M17 3C17 8 14 9.5 12 12C14 14.5 17 16 17 21',
  ],
  // a road running to the horizon, with a dashed middle line
  guided: ['M9.5 3L3 21', 'M14.5 3L21 21', 'M12 4V7', 'M12 10.5V13.5', 'M12 17V21'],
  joseki: [],
  // an open box with an arrow pointing into it
  link: ['M4 11V20H20V11', 'M12 3V14', 'M8 10L12 14L16 10'],
  unlink: ['M4 11V20H20V11', 'M12 3V14', 'M8 10L12 14L16 10', 'M4 4L20 20'],
  export: ['M12 15V4', 'M8 8l4-4 4 4', 'M5 14v5h14v-5'],
  lessons: ['M4 19.5A2.5 2.5 0 0 1 6.5 17H20', 'M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z'],
  edit: ['M12 20h9', 'M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z'],
  delete: ['M3 6h18', 'M8 6V4h8v2', 'M19 6l-1 14H6L5 6', 'M10 11v6', 'M14 11v6'],
};

/** A small + (adding) or - (removing) in the top right of the icons that switch a study mode. */
export const BADGE_PATHS = { add: ['M23 2V9', 'M19.5 5.5H26.5'], remove: ['M19.5 5.5H26.5'] };
export const BADGED: readonly MenuIcon[] = ['spaced', 'guided'];

/** Joseki mode is two stones side by side: the same shape in two colors. */
export const JOSEKI_STONES = [
  { cx: 9, cy: 12, r: 5, filled: true },
  { cx: 16, cy: 12, r: 5, filled: false },
];
