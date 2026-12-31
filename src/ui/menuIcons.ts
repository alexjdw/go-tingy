/** Line icons of the + menu, drawn in a 24 x 24 box with round caps and joins (stroke only, so any theme's ink works). Pure TS. */
export type MenuIcon =
  | 'spaced'
  | 'new'
  | 'joseki'
  | 'link'
  | 'unlink'
  | 'export'
  | 'lessons'
  | 'edit'
  | 'delete'
  | 'broken'
  | 'more'
  | 'ogs';

export const MENU_ICON_PATHS: Record<MenuIcon, string[]> = {
  // an hourglass
  spaced: [
    'M6 3H18',
    'M6 21H18',
    'M7 3C7 8 10 9.5 12 12C10 14.5 7 16 7 21',
    'M17 3C17 8 14 9.5 12 12C14 14.5 17 16 17 21',
  ],
  joseki: [],
  // a sprout: two leaves on a stem
  new: ['M12 21V11', 'M12 13C12 8 8 6 4 7C4 11 7 13 12 13', 'M12 11C12 6 16 3 20 4C20 9 17 11 12 11', 'M7 21H17'],
  // a box seen from the corner (its opening, its two near sides) with an arrow dropping into it
  link: [
    'M12 8L19 11.5L12 15L5 11.5Z',
    'M5 11.5V19.5L12 23L19 19.5V11.5',
    'M12 15V23',
    'M12 1V10',
    'M9.2 7.4L12 10.2L14.8 7.4',
  ],
  unlink: [
    'M12 8L19 11.5L12 15L5 11.5Z',
    'M5 11.5V19.5L12 23L19 19.5V11.5',
    'M12 15V23',
    'M12 1V10',
    'M9.2 7.4L12 10.2L14.8 7.4',
    'M3 3L21 21',
  ],
  export: ['M12 15V4', 'M8 8l4-4 4 4', 'M5 14v5h14v-5'],
  lessons: ['M4 19.5A2.5 2.5 0 0 1 6.5 17H20', 'M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z'],
  edit: ['M12 20h9', 'M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z'],
  // a globe
  ogs: ['M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18z', 'M3 12H21', 'M12 3C15 6 15 18 12 21', 'M12 3C9 6 9 18 12 21'],
  // three dots
  more: ['M5 12H5.01', 'M12 12H12.01', 'M19 12H19.01'],
  // a flag on a pole
  broken: ['M5 21V3', 'M5 4H19L15.5 8.5L19 13H5'],
  delete: ['M3 6h18', 'M8 6V4h8v2', 'M19 6l-1 14H6L5 6', 'M10 11v6', 'M14 11v6'],
};

/** A small + (adding) or - (removing) in the top right of the icons that switch a study mode. */
export const BADGE_PATHS = { add: ['M23 2V9', 'M19.5 5.5H26.5'], remove: ['M19.5 5.5H26.5'] };
export const BADGED: readonly MenuIcon[] = ['spaced', 'new'];

/** Joseki mode is two stones side by side: the same shape in two colors. */
export const JOSEKI_STONES = [
  { cx: 9, cy: 12, r: 5, filled: true },
  { cx: 16, cy: 12, r: 5, filled: false },
];
