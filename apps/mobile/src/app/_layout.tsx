import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { Appearance } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useApp } from '../store';
import { useTheme } from '../theme';

void SplashScreen.preventAutoHideAsync();

export default function Layout() {
  const [fonts, fontError] = useFonts({
    CTFSerif: require('../../assets/fonts/CTFSerif.ttf'),
    CTFSerifBlack: require('../../assets/fonts/CTFSerifBlack.ttf'),
    CTFSerifBlackSC: require('../../assets/fonts/CTFSerifBlackSC.ttf'),
  });
  const t = useTheme();
  const init = useApp((s) => s.init);
  const loading = useApp((s) => s.loading);
  const themePref = useApp((s) => s.settings.theme);
  const ready = (fonts || !!fontError) && !loading;

  useEffect(() => {
    void init();
  }, [init]);
  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);
  useEffect(() => {
    // the status bar and the system keyboard follow the native scheme, not our palette
    Appearance.setColorScheme(themePref === 'auto' ? 'unspecified' : themePref);
  }, [themePref]);
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(t.paper);
  }, [t.paper]);

  if (!ready) return null;
  return (
    <SafeAreaProvider>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.paper } }}>
        {/* a stray edge swipe must not throw away a run; these screens leave through 暫停 */}
        <Stack.Screen name="challenge/[stage]" options={{ gestureEnabled: false }} />
        <Stack.Screen name="test/run" options={{ gestureEnabled: false }} />
        <Stack.Screen name="paragraph/run" options={{ gestureEnabled: false }} />
        <Stack.Screen name="learn/[chapter]/[lesson]" options={{ gestureEnabled: false }} />
        <Stack.Screen name="review" options={{ gestureEnabled: false }} />
        <Stack.Screen name="drill/[system]" options={{ gestureEnabled: false }} />
      </Stack>
    </SafeAreaProvider>
  );
}
