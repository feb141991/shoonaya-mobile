// The fonts the app ships, keyed by the `fontFamily` name that styles use (lib/constants.ts).
//
// Import each weight from its own folder. A family's index (`@expo-google-fonts/inter`) requires every weight it
// has, and Metro then packs all of them into the build whether or not they are loaded (AGENTS.md section 39;
// ESLint refuses the index import).
import { CormorantGaramond_600SemiBold } from '@expo-google-fonts/cormorant-garamond/600SemiBold';
import { CormorantGaramond_700Bold } from '@expo-google-fonts/cormorant-garamond/700Bold';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Kalam_400Regular } from '@expo-google-fonts/kalam/400Regular';
import { Kalam_700Bold } from '@expo-google-fonts/kalam/700Bold';
import { Mukta_400Regular } from '@expo-google-fonts/mukta/400Regular';
import { Mukta_700Bold } from '@expo-google-fonts/mukta/700Bold';

export const APP_FONTS = {
  CormorantGaramond_600SemiBold,
  CormorantGaramond_700Bold,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Kalam_400Regular,
  Kalam_700Bold,
  Mukta_400Regular,
  Mukta_700Bold,
};
