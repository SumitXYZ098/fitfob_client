import { Tabs, useRouter } from 'expo-router';
import React, { useEffect } from 'react';
import { Platform, View, Image } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuthStore } from '@/store/useAuthStore';

export default function TabLayout() {
  const { user, isInitializing } = useAuthStore();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  // Respect system navigation bar (3-button Android nav, gesture pill, iOS home indicator)
  const bottomPadding =
    Platform.OS === 'android'
      ? Math.max(insets.bottom, 16)
      : Math.max(insets.bottom, 20);
  const tabBarHeight = 62 + bottomPadding;

  useEffect(() => {
    if (isInitializing) return;

    if (!user) {
      router.replace('/welcome');
    } else if (user.verification_status === 'in-review') {
      router.replace('/onBoardingScreen/UnderReview');
    } else if (user.verification_status !== 'approved') {
      router.replace('/onBoardingScreen/OnBoardingStep');
    }
  }, [user, isInitializing, router]);

  const homeFill = require('../../assets/icons/fill_home.png');
  const homeUnfill = require('../../assets/icons/home.png');

  const passFill = require('../../assets/icons/fill_pass.png');
  const passUnfill = require('../../assets/icons/pass.png');

  const scanFill = require('../../assets/icons/fill_scan.png');
  const scanUnfill = require('../../assets/icons/scan.png');

  const historyFill = require('../../assets/icons/fill_history.png');
  const historyUnfill = require('../../assets/icons/history.png');

  const membershipFill = require('../../assets/icons/fill_membership.png');
  const membershipUnfill = require('../../assets/icons/membership.png');

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: false,
        tabBarActiveTintColor: '#E23744',
        tabBarInactiveTintColor: '#94A3B8',
        tabBarItemStyle: {
          justifyContent: 'flex-start',
          alignItems: 'center',
          paddingTop: 6,
        },
        tabBarStyle: {
          backgroundColor: 'white',
          borderTopWidth: 1,
          borderTopColor: '#F3F3F6',
          elevation: 0,
          paddingTop: 8,
          position: 'absolute',
          paddingBottom: bottomPadding,
          height: tabBarHeight,
        },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ focused }) => (
            <View className="items-center justify-start">
              <Image
                source={focused ? homeFill : homeUnfill}
                style={{ width: 26, height: 26, marginBottom: 12 }}
                resizeMode="contain"
              />
              {focused && <View className="h-[4px] w-11 rounded-t-full bg-primary" />}
            </View>
          ),
        }}
      />

      <Tabs.Screen
        name="outdoor-pass"
        options={{
          title: 'Outdoor pass',
          tabBarIcon: ({ focused }) => (
            <View className="items-center justify-start">
              <Image
                source={focused ? passFill : passUnfill}
                style={{ width: 26, height: 26, marginBottom: 12 }}
                resizeMode="contain"
              />
              {focused && <View className="h-[4px] w-11 rounded-t-full bg-primary" />}
            </View>
          ),
        }}
      />

      <Tabs.Screen
        name="scan"
        options={{
          title: 'Scan',
          tabBarIcon: ({ focused }) => (
            <View className="items-center justify-start">
              <Image
                source={focused ? scanFill : scanUnfill}
                style={{ width: 26, height: 26, marginBottom: 12 }}
                resizeMode="contain"
              />
              {focused && <View className="h-[4px] w-11 rounded-t-full bg-primary" />}
            </View>
          ),
        }}
      />

      <Tabs.Screen
        name="transactions"
        options={{
          title: 'Transactions',
          tabBarIcon: ({ focused }) => (
            <View className="items-center justify-start">
              <Image
                source={focused ? historyFill : historyUnfill}
                style={{ width: 26, height: 26, marginBottom: 12 }}
                resizeMode="contain"
              />
              {focused && <View className="h-[4px] w-11 rounded-t-full bg-primary" />}
            </View>
          ),
        }}
      />

      <Tabs.Screen
        name="membership"
        options={{
          title: 'Membership',
          tabBarIcon: ({ focused }) => (
            <View className="items-center justify-start">
              <Image
                source={focused ? membershipFill : membershipUnfill}
                style={{ width: 26, height: 26, marginBottom: 12 }}
                resizeMode="contain"
              />
              {focused && <View className="h-[4px] w-11 rounded-t-full bg-primary" />}
            </View>
          ),
        }}
      />
    </Tabs>
  );
}
