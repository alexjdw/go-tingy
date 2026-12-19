import { createContext, useContext } from 'react';

/**
 * Whether the purely cosmetic extras are on (Settings > Fun extras): fireworks, the emoji and pill shapes of the collection
 * buttons, and whatever is added later for fun. Everything that is only decoration reads this with `useFun()` and shows
 * nothing, or the plain look, when it is off. Anything that carries information (a stamp, a status) does not depend on it.
 */
export const FunContext = createContext(true);
export const useFun = () => useContext(FunContext);
