import { createContext } from 'react';
import type { StoneStyle, SurfaceId } from '../../core/go/look';

/** The board and stones the player chose; App provides it, every board reads it. */
export interface BoardLook {
  surface: SurfaceId;
  stones: StoneStyle;
}

export const LookContext = createContext<BoardLook>({ surface: 'kaya', stones: 'shell' });
