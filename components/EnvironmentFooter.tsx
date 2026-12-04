import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Constants from 'expo-constants';
import { useFocusEffect, useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import Toast from 'react-native-toast-message';
import { Ionicons } from '@expo/vector-icons';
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

const ENV_LIST: AppEnvironment[] = ['development', 'test', 'production'];

export const EnvironmentFooter: React.FC<EnvironmentFooterProps> = ({
  appName = 'FitFob',
  appType,
}) => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const {
    environment,
    tapCount,
    setEnvironment,
    incrementTapCount,
  } = useEnvStore();

  const [isTapping, setIsTapping] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);

  const tapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const appVersion = Constants.expoConfig?.version || '1.0.0';
  const activeMeta = ENV_CONFIG[environment] || ENV_CONFIG.production;

  const syncTapCountToActiveEnv = useCallback(() => {
    if (tapTimerRef.current) {
      clearTimeout(tapTimerRef.current);
      tapTimerRef.current = null;
    }
    setIsTapping(false);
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
    setIsTapping(false);
    setModalVisible(false);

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

    setIsTapping(true);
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
      setIsTapping(false);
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

  const closeModal = () => {
    syncTapCountToActiveEnv();
    setModalVisible(false);
  };

  return (
    <>
      <View className="items-center justify-center py-5 px-4">
        <Pressable
          onPress={handleVersionTap}
          onLongPress={() => {
            syncTapCountToActiveEnv();
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
            setModalVisible(true);
          }}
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

          {/* {isTapping && tapCount >= 2 && (
            <View className="mt-2 rounded-full bg-slate-100 px-3 py-1">
              <Text className="font-semibold text-[10px] text-slate-600">
                Taps: {tapCount} • 5: Dev | 7: Test | &gt;7: Prod
              </Text>
            </View>
          )} */}
        </Pressable>
      </View>

      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={closeModal}>
        <Pressable
          className="flex-1 items-center justify-center bg-black/50 px-5"
          onPress={closeModal}>
          <Pressable
            onPress={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-xl">
            <View className="mb-4 flex-row items-center justify-between">
              <View>
                <Text className="font-bold text-lg text-slate-900">
                  Switch Environment
                </Text>
                <Text className="mt-0.5 text-xs text-slate-500">
                  Tap footer: 5× Dev · 7× Test · &gt;7× / 0 Prod
                </Text>
              </View>
              <TouchableOpacity
                onPress={closeModal}
                className="h-8 w-8 items-center justify-center rounded-full bg-slate-100">
                <Ionicons name="close" size={18} color="#475569" />
              </TouchableOpacity>
            </View>

            <View className="gap-2.5">
              {ENV_LIST.map((envKey) => {
                const meta = ENV_CONFIG[envKey];
                const isActive = environment === envKey;
                const badgeText =
                  envKey === 'production' ? '0 / >7 TAPS' : `${meta.tapCount} TAPS`;
                return (
                  <TouchableOpacity
                    key={envKey}
                    activeOpacity={0.75}
                    onPress={() => switchEnvironment(envKey)}
                    className={`flex-row items-center justify-between rounded-2xl border p-3.5 ${
                      isActive
                        ? 'border-[#F6163C] bg-[#FFF5F7]'
                        : 'border-slate-200 bg-slate-50'
                    }`}>
                    <View className="flex-1 pr-3">
                      <View className="flex-row items-center gap-2">
                        <Text className="font-bold text-sm text-slate-900">
                          {meta.label}
                        </Text>
                        <View
                          style={{ backgroundColor: meta.badgeBg }}
                          className="rounded-full px-2 py-0.5">
                          <Text
                            style={{ color: meta.badgeText }}
                            className="font-bold text-[10px]">
                            {badgeText}
                          </Text>
                        </View>
                      </View>
                      <Text
                        className="mt-1 text-[11px] text-slate-500"
                        numberOfLines={1}>
                        {meta.baseUrl}
                      </Text>
                    </View>

                    {isActive ? (
                      <Ionicons name="checkmark-circle" size={22} color="#F6163C" />
                    ) : (
                      <Ionicons name="ellipse-outline" size={22} color="#CBD5E1" />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
};
