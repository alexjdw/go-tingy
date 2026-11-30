/**
 * The app's font: Nunito (SIL Open Font License, free), a rounded sans serif that is smooth but not thin. Custom fonts
 * on a phone have no `fontWeight`, so each weight is a family of its own: `familyFor` picks the one for a style's weight.
 * `AppText` (components/AppText.tsx) applies it to every Text and TextInput.
 */
import { Nunito_500Medium } from '@expo-google-fonts/nunito/500Medium';
import { Nunito_600SemiBold } from '@expo-google-fonts/nunito/600SemiBold';
import { Nunito_700Bold } from '@expo-google-fonts/nunito/700Bold';
import { Nunito_800ExtraBold } from '@expo-google-fonts/nunito/800ExtraBold';

/** Passed to `useFonts`. */
export const FONT_FILES = { Nunito_500Medium, Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold };

export { FONT_HEAVY, FONT_REGULAR, familyFor } from './fontFamily';
