import { Platform } from 'react-native';
import { Stack } from 'expo-router';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import * as Font from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AdsProvider } from '@/components/Ads';
import { AppPrompt } from '@/components/AppPrompt';
import { TopNav } from '@/components/TopNav';
import { AuthProvider } from '@/lib/auth';
import { JobsProvider } from '@/lib/jobs';
import { PlacesProvider } from '@/lib/places';
import { PropertyProvider } from '@/lib/property';
import { usePageVisitCounter } from '@/lib/traffic';
import { useTheme } from '@/theme';

// Website: register the icon fonts before anything renders. Otherwise the pre-built pages show icons as
// empty (no font at build time) while the browser, which has loaded the font by then, draws the glyphs,
// and React reports a hydration mismatch (error #418) on every page.
// (Fonts registered during the build must be registered inside the page render.)
const loadIconFonts = () => Font.loadAsync({ ...Ionicons.font, ...MaterialIcons.font }).catch(() => {});
const prebuilding = Platform.OS === 'web' && typeof window === 'undefined';
if (Platform.OS === 'web' && !prebuilding) loadIconFonts();

export default function RootLayout() {
  if (prebuilding) loadIconFonts();
  const { c, isDark } = useTheme();
  usePageVisitCounter();
  return (
    <SafeAreaProvider>
      <AdsProvider>
      <AuthProvider>
        <PlacesProvider>
        <JobsProvider>
        <PropertyProvider>
          <StatusBar style={isDark ? 'light' : 'dark'} />
          <TopNav />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: c.bg },
              animation: 'slide_from_right',
            }}
          >
            <Stack.Screen name="submit" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="jobs/new" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="real-estate/new" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          </Stack>
          <AppPrompt />
        </PropertyProvider>
        </JobsProvider>
        </PlacesProvider>
      </AuthProvider>
      </AdsProvider>
    </SafeAreaProvider>
  );
}
