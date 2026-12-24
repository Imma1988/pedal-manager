import { StatusBar } from 'expo-status-bar';
import { useFonts, BarlowCondensed_600SemiBold, BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed';
import RaceScreen from './src/ui/RaceScreen';

export default function App() {
  const [loaded] = useFonts({ BarlowCondensed_600SemiBold, BarlowCondensed_700Bold });
  if (!loaded) return null;
  return (
    <>
      <RaceScreen />
      <StatusBar style="light" />
    </>
  );
}
