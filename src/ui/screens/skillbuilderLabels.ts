import type { SkillMark, TimedLevel } from '../../domain/progress/learning';

/** The badge shown for a level. */
export const MARK: Record<TimedLevel, SkillMark> = { none: 'red', green: 'green', gold: 'sparkle', diamond: 'diamond' };

export const LEVEL_NAME: Record<TimedLevel, string> = {
  none: 'keep practising',
  green: 'green',
  gold: 'gold',
  diamond: 'diamond',
};

/** A puzzle solved in a Skillbuilder run, and what its level did. */
export interface Done {
  id: string;
  title: string;
  level: TimedLevel;
  before: TimedLevel;
  seconds: number;
}
