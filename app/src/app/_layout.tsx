import { Stack } from 'expo-router';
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

export default function RootLayout() {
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
