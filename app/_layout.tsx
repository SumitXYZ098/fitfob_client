import { useEffect, useState } from 'react';
import '../global.css';
import { View, ActivityIndicator } from 'react-native';
import { Stack, useRootNavigationState, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '@/utility/queryClient';
import Toast from 'react-native-toast-message';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useAuthStore } from '@/store/useAuthStore';
import { useEnvStore } from '@/store/useEnvStore';
import {
  registerDeviceTokenWithBackend,
  setupNotificationListeners,
} from '@/services/notificationService';
import {
  consumePendingNotificationTarget,
  queueNotificationTarget,
  resolveClientNotificationTarget,
  subscribePendingNotificationTarget,
} from '@/services/notificationNavigation';

SplashScreen.preventAutoHideAsync();

export default function Layout() {
  const router = useRouter();
  const segments = useSegments();
  const rootNavigationState = useRootNavigationState();
  const { user, isInitializing, initializeAuth } = useAuthStore();
  const isEnvInitialized = useEnvStore((state) => state.isEnvInitialized);
  const initializeEnv = useEnvStore((state) => state.initializeEnv);
  const [pendingNotifTick, setPendingNotifTick] = useState(0);

  const [loaded, fontError] = useFonts({
    'PlusJakartaSans-Regular': require('../assets/fonts/PlusJakartaSans-Regular.ttf'),
    'PlusJakartaSans-Medium': require('../assets/fonts/PlusJakartaSans-Medium.ttf'),
    'PlusJakartaSans-SemiBold': require('../assets/fonts/PlusJakartaSans-SemiBold.ttf'),
    'PlusJakartaSans-Bold': require('../assets/fonts/PlusJakartaSans-Bold.ttf'),
    'Helvetica-Regular': require('../assets/fonts/HelveticaforTarget.ttf'),
    'Helvetica-Bold': require('../assets/fonts/HelveticaforTarget-Bold.ttf'),
  });

  useEffect(() => {
    initializeEnv();
    initializeAuth();
  }, [initializeEnv, initializeAuth]);

  useEffect(() => {
    const unsubPending = subscribePendingNotificationTarget(() => {
      setPendingNotifTick((n) => n + 1);
    });

    const invalidateCheckinQueries = () => {
      queryClient.invalidateQueries({ queryKey: ['client-my-checkins'] });
      queryClient.invalidateQueries({ queryKey: ['client-verified-qr'] });
      queryClient.invalidateQueries({ queryKey: ['client-subscriptions'] });
      queryClient.invalidateQueries({ queryKey: ['client-pending-approvals'] });
      queryClient.invalidateQueries({ queryKey: ['gym-detail'] });
    };

    const unsubscribe = setupNotificationListeners(
      (payload) => {
        const target = resolveClientNotificationTarget(payload);
        if (!target) return;

        invalidateCheckinQueries();

        // Foreground requirement: automatically navigate to the Visit Screen on QR check-in
        if (target.isCheckinVisit) {
          queueNotificationTarget(target);
        }
      },
      (payload) => {
        const target = resolveClientNotificationTarget(payload);
        if (!target) return;

        invalidateCheckinQueries();
        queueNotificationTarget(target);
      }
    );

    return () => {
      unsubPending();
      if (typeof unsubscribe === 'function') {
        unsubscribe();
      }
    };
  }, []);

  useEffect(() => {
    if (!loaded || isInitializing || !isEnvInitialized || !rootNavigationState?.key) {
      return;
    }
    if (!user?.token || user.verification_status !== 'approved') {
      return;
    }
    // Wait until splash screen completes and app transitions into an authenticated screen
    const firstSegment = segments[0];
    if (!firstSegment || firstSegment === 'splash') {
      return;
    }

    const target = consumePendingNotificationTarget();
    if (target) {
      router.navigate({
        pathname: target.pathname as any,
        params: target.params,
      });
    }
  }, [
    loaded,
    isInitializing,
    isEnvInitialized,
    rootNavigationState?.key,
    user?.token,
    user?.verification_status,
    segments,
    pendingNotifTick,
    router,
  ]);

  useEffect(() => {
    if (user?.token) {
      registerDeviceTokenWithBackend().catch((e) =>
        console.warn('Notification registration warning:', e)
      );
    }
  }, [user?.token]);

  useEffect(() => {
    if (loaded || fontError) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [loaded, fontError]);

  if (!loaded || isInitializing || !isEnvInitialized) {
    return (
      <View className="flex-1 items-center justify-center bg-white">
        <ActivityIndicator size="large" color="#F6163C" />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <StatusBar style="auto" />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false, gestureEnabled: false }} />
          <Stack.Screen name="welcome" options={{ headerShown: false, gestureEnabled: false }} />
          <Stack.Screen name="gym" options={{ headerShown: false }} />
          <Stack.Screen name="invite" options={{ headerShown: false }} />
        </Stack>
        <Toast />
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}