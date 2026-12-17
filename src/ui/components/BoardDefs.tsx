import type { SurfaceId } from '../../core/go/look';
import { Gradients } from './Textures';

/** On a phone a gradient can only be used inside the drawing that declares it, so each board declares its own. */
export function BoardDefs({ surface, textured }: { surface: SurfaceId; textured: boolean }) {
  return <Gradients surface={surface} textured={textured} />;
}

/** Nothing to share here (see BoardDefs.web.tsx). */
export function SharedDefs() {
  return null;
}
