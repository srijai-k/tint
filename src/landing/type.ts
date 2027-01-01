import { InterTight_600SemiBold } from '@expo-google-fonts/inter-tight/600SemiBold';
import { InterTight_700Bold } from '@expo-google-fonts/inter-tight/700Bold';
import { loadAsync } from 'expo-font';

// The type for the landing and sign-in pages. The app itself does not use it.
export const loadType = () => loadAsync({ InterTight_600SemiBold, InterTight_700Bold }).catch(() => {});
