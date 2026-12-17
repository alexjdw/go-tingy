import { useContext } from 'react';
import Svg from 'react-native-svg';
import type { SurfaceId } from '../../core/go/look';
import { LookContext } from './look';
import { Gradients } from './Textures';

/** On the web a gradient can be used by every drawing on the page: boards declare none of their own. */
export function BoardDefs(_: { surface: SurfaceId; textured: boolean }) {
  return null;
}

/** The one set of gradients all boards use. Not `display: none`, which would switch the gradients off. */
export function SharedDefs() {
  const look = useContext(LookContext);
  return (
    <Svg width={0} height={0} style={{ position: 'absolute' }} aria-hidden>
      <Gradients surface={look.surface} textured={look.stones === 'shell'} />
    </Svg>
  );
}
