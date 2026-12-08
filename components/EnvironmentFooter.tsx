import React, { useCallback, useEffect, useRef} from 'react';
import {
  Pressable,
  Text,
  View,
} from 'react-native';
import Constants from 'expo-constants';
import { useFocusEffect, useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import Toast from 'react-native-toast-message';
import * as Haptics from 'expo-haptics';
import {
  AppEnvironment,
  ENV_CONFIG,
  useEnvStore,
} from '@/store/useEnvStore';
import { useAuthStore } from '@/store/useAuthStore';

interface EnvironmentFooterProps {
  appName?: string;
  appType: 'owner' | 'client';
}


export const EnvironmentFooter: React.FC<EnvironmentFooterProps> = ({
  appName = 'FitFob',
  appType,
}) => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const {
    environment,
    setEnvironment,
    incrementTapCount,
  } = useEnvStore();

  const tapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const appVersion = Constants.expoConfig?.version || '1.0.0';
  const activeMeta = ENV_CONFIG[environment] || ENV_CONFIG.production;

  const syncTapCountToActiveEnv = useCallback(() => {
    if (tapTimerRef.current) {
      clearTimeout(tapTimerRef.current);
      tapTimerRef.current = null;
    }
    const currentEnv = useEnvStore.getState().environment;
    const expectedCount =
      currentEnv === 'development'
        ? ENV_CONFIG.development.tapCount
        : currentEnv === 'test'
          ? ENV_CONFIG.test.tapCount
          : 0;
    useEnvStore.setState({ tapCount: expectedCount });
  }, []);

  useEffect(() => {
    return () => {
      if (tapTimerRef.current) {
        clearTimeout(tapTimerRef.current);
        tapTimerRef.current = null;
      }
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      return () => {
        syncTapCountToActiveEnv();
      };
    }, [syncTapCountToActiveEnv])
  );

  const resolveNavigationRoute = (): string => {
    const currentUser = useAuthStore.getState().user;

    if (appType === 'owner') {
      if (currentUser && (currentUser.token || currentUser.jwt)) {
        if (
          (currentUser.clubOwnerDetail !== null &&
            currentUser.clubOwnerDetail !== undefined) ||
          currentUser.verification_status === 'approved'
        ) {
          return '/(tabs)';
        }
        if (currentUser.verification_status === 'rejected') {
          return '/RejectRequestScreen';
        }
        if (
          currentUser.verification_status === 'in_review' ||
          currentUser.verification_status === 'completed'
        ) {
          return '/ReviewStatusScreen';
        }
        return '/onBoardingScreen/OnBoardingStep';
      }
      return '/welcome';
    }

    // Customer (client) app routing
    if (currentUser && currentUser.token) {
      if (currentUser.verification_status === 'approved') {
        return '/(tabs)';
      }
      if (currentUser.verification_status === 'in-review') {
        return '/onBoardingScreen/UnderReview';
      }
      return '/onBoardingScreen/OnBoardingStep';
    }
    return '/welcome';
  };

  const switchEnvironment = async (targetEnv: AppEnvironment) => {
    if (tapTimerRef.current) {
      clearTimeout(tapTimerRef.current);
      tapTimerRef.current = null;
    }

    const targetMeta = ENV_CONFIG[targetEnv];
    await setEnvironment(targetEnv);
    queryClient.clear();
    await queryClient.invalidateQueries();

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});

    Toast.show({
      type: 'success',
      text1: `Switched to ${targetMeta.label}`,
      text2: targetMeta.baseUrl,
      visibilityTime: 3500,
    });

    const targetRoute = resolveNavigationRoute();
    try {
      if (router.canGoBack()) {
        router.dismissAll();
      }
    } catch {
      // Ignore if stack cannot be dismissed
    }
    router.replace(targetRoute as any);
  };

  const handleVersionTap = () => {
    if (tapTimerRef.current) {
      clearTimeout(tapTimerRef.current);
      tapTimerRef.current = null;
    }

    const currentCount = incrementTapCount();

    if (currentCount === 0) {
      // > 7 taps wrapped around to 0 -> immediately switch to Production
      switchEnvironment('production');
      return;
    }

    if (currentCount >= 2) {
      Haptics.selectionAsync().catch(() => {});
    }

    tapTimerRef.current = setTimeout(() => {
      const finalCount = useEnvStore.getState().tapCount;

      if (finalCount === ENV_CONFIG.development.tapCount) {
        switchEnvironment('development');
      } else if (finalCount === ENV_CONFIG.test.tapCount) {
        switchEnvironment('test');
      } else if (finalCount === 0) {
        switchEnvironment('production');
      } else {
        // Restore count to active environment's count; open picker modal if >= 4
        syncTapCountToActiveEnv();
      }
    }, 900);
  };


  return (
    <>
      <View className="items-center justify-center py-5 px-4">
        <Pressable
          onPress={handleVersionTap}
          hitSlop={12}
          className="items-center active:opacity-70">
          <View className="flex-row items-center gap-2">
            <Text className="font-semibold text-xs text-slate-400">
              {appName} v{appVersion}
            </Text>
            <View
              style={{ backgroundColor: activeMeta.badgeBg }}
              className="rounded-full px-2 py-0.5">
              <Text
                style={{ color: activeMeta.badgeText }}
                className="font-bold text-[10px] tracking-wider">
                {activeMeta.shortLabel}
              </Text>
            </View>
          </View>

          <Text className="mt-1 font-medium text-xs text-slate-400">
            Developed &amp; Designed in India 🇮🇳
          </Text>
        </Pressable>
      </View>
    </>
  );
};
