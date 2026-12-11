import React, { useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Animated, Easing, Image } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '@/store/useAuthStore';
import { checkUserStep } from '@/api/clientApi';

const GYM_EMOJIS = [
  '🏋️‍♂️',
  '💪',
  '🏆',
  '🥊',
  '🥇',
  '👟',
  '⏱️',
  '❤️‍🔥',
  '🥤',
  '🥗',
 
];

const CONFETTI_COUNT = 16;

interface ConfettiPiece {
  id: number;
  emoji: string;
  size: number;
  position: Animated.ValueXY;
  rotation: Animated.Value;
  opacity: Animated.Value;
}

const createParticles = (): ConfettiPiece[] => {
  return Array.from({ length: CONFETTI_COUNT }).map((_, index) => {
    return {
      id: index,
      emoji: GYM_EMOJIS[index % GYM_EMOJIS.length],
      size: Math.floor(Math.random() * 6) + 26, // 26-31px
      position: new Animated.ValueXY({ x: 0, y: 0 }),
      rotation: new Animated.Value(0),
      opacity: new Animated.Value(1),
    };
  });
};

export default function IdVerificationScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, setUser } = useAuthStore();

  React.useEffect(() => {
    const fetchLatestDetails = async () => {
      if (!user?.clientDetail?.clientId || !user?.clientDetail?.phoneNumber) {
        try {
          const res = await checkUserStep();
          if (res?.details && user) {
            await setUser(
              {
                ...user,
                name: res.details.name || user.name,
                clientDetail: {
                  ...(user.clientDetail || {}),
                  name: res.details.name || user.clientDetail?.name,
                  phoneNumber: res.details.phoneNumber || user.clientDetail?.phoneNumber,
                  email: res.details.email || user.clientDetail?.email,
                  clientId: res.details.clientId || res.details.id || user.clientDetail?.clientId,
                  selfieUrl: res.details.selfieUpload?.url || user.clientDetail?.selfieUrl,
                },
              },
              true
            );
          }
        } catch (e) {
          console.log('Error refreshing details in IdVerificationScreen:', e);
        }
      }
    };
    fetchLatestDetails();
  }, [user?.clientDetail?.clientId, user?.clientDetail?.phoneNumber]);

  // Animation values for 3D shield flip entrance & subtle float
  const shieldScale = React.useRef(new Animated.Value(0.35)).current;
  const shieldFlip = React.useRef(new Animated.Value(0)).current;
  const shieldOpacity = React.useRef(new Animated.Value(0)).current;
  const shieldFloat = React.useRef(new Animated.Value(0)).current;

  // Radar/Ripple background loop
  const rippleValue = React.useRef(new Animated.Value(0)).current;

  // Confetti particles
  const [particles] = useState<ConfettiPiece[]>(createParticles);

  const playShieldFlip = useCallback(
    (delayMs = 0) => {
      shieldFlip.stopAnimation();
      shieldScale.stopAnimation();
      shieldOpacity.stopAnimation();

      shieldFlip.setValue(0);
      shieldScale.setValue(0.35);
      shieldOpacity.setValue(delayMs > 0 ? 0 : 1);

      Animated.sequence([
        ...(delayMs > 0 ? [Animated.delay(delayMs)] : []),
        Animated.parallel([
          Animated.timing(shieldOpacity, {
            toValue: 1,
            duration: 180,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(shieldFlip, {
            toValue: 1,
            duration: 950,
            easing: Easing.bezier(0.22, 1, 0.36, 1),
            useNativeDriver: true,
          }),
          Animated.sequence([
            Animated.timing(shieldScale, {
              toValue: 1.12,
              duration: 520,
              easing: Easing.out(Easing.back(1.4)),
              useNativeDriver: true,
            }),
            Animated.spring(shieldScale, {
              toValue: 1,
              tension: 65,
              friction: 6,
              useNativeDriver: true,
            }),
          ]),
        ]),
      ]).start();
    },
    [shieldFlip, shieldScale, shieldOpacity]
  );

  React.useEffect(() => {
    // 1. 3D Flip reveal after initial navigation transition settles
    playShieldFlip(160);

    // 2. Subtle continuous 3D vertical float loop
    Animated.loop(
      Animated.sequence([
        Animated.timing(shieldFloat, {
          toValue: 1,
          duration: 1600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(shieldFloat, {
          toValue: 0,
          duration: 1600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    ).start();

    // 3. Start radar ripple loop
    Animated.loop(
      Animated.timing(rippleValue, {
        toValue: 1,
        duration: 2000,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      })
    ).start();

    // 4. Confetti Blast animations (Smooth 60 FPS)
    const blastAnimations = particles.map((p, index) => {
      const blastX = (Math.random() - 0.5) * 320; // shoot sideways
      const blastY = -120 - Math.random() * 160; // shoot upwards
      const fallX = blastX + (Math.random() - 0.5) * 60; // drift sideways
      const fallY = 580; // fall past bottom of screen
      const fallDuration = 2200 + Math.random() * 600;

      return Animated.sequence([
        Animated.delay(400 + (index % 4) * 35), // staggered frame distribution
        // Blast up
        Animated.parallel([
          Animated.timing(p.position, {
            toValue: { x: blastX, y: blastY },
            duration: 550,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(p.rotation, {
            toValue: (Math.random() - 0.5) * 180,
            duration: 550,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
        ]),
        // Gravity Fall
        Animated.parallel([
          Animated.timing(p.position, {
            toValue: { x: fallX, y: fallY },
            duration: fallDuration,
            easing: Easing.in(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(p.rotation, {
            toValue: (Math.random() - 0.5) * 540,
            duration: fallDuration,
            easing: Easing.linear,
            useNativeDriver: true,
          }),
          Animated.timing(p.opacity, {
            toValue: 0,
            duration: fallDuration * 0.8,
            delay: fallDuration * 0.2,
            easing: Easing.linear,
            useNativeDriver: true,
          }),
        ]),
      ]);
    });

    Animated.parallel(blastAnimations).start();
  }, [playShieldFlip, shieldFloat, rippleValue, particles]);

  const flipRotateY = shieldFlip.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const flipRotateX = shieldFlip.interpolate({
    inputRange: [0, 0.35, 0.72, 1],
    outputRange: ['16deg', '-10deg', '5deg', '0deg'],
  });

  const floatTranslateY = shieldFloat.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -4],
  });

  const rippleScale = rippleValue.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.8],
  });

  const rippleOpacity = rippleValue.interpolate({
    inputRange: [0, 0.7, 1],
    outputRange: [0.6, 0.2, 0],
  });

  const ownerId =
    user?.clientDetail?.clientId ||
    user?.clientDetail?.id ||
    (user?.id ? `CF-${user.id}` : 'Verified');
  const isDummyPhoneEmail = Boolean(
    user?.email && (
      user.email.endsWith('@phone.user') ||
      user.email.includes('phone.user') ||
      user.email.startsWith('+')
    )
  );
  const isPhoneSignUp = isDummyPhoneEmail || Boolean(user?.phoneNumber);
  const ownerPhone =
    user?.clientDetail?.phoneNumber ||
    user?.phoneNumber ||
    (isDummyPhoneEmail ? user?.email?.split('@')[0] : null) ||
    '';
  const ownerEmail = !isDummyPhoneEmail ? (user?.email || 'client@fitfob.com') : '';

  return (
    <SafeAreaView className="flex-1 bg-white px-4" edges={['top']}>
      {/* Confetti Overlay */}
      <View
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
        className="z-50 items-center justify-center">
        {particles.map((p) => {
          const spin = p.rotation.interpolate({
            inputRange: [0, 360],
            outputRange: ['0deg', '360deg'],
          });

          return (
            <Animated.View
              key={p.id}
              renderToHardwareTextureAndroid={true}
              style={{
                position: 'absolute',
                width: 36,
                height: 36,
                alignItems: 'center',
                justifyContent: 'center',
                transform: [
                  { translateX: p.position.x },
                  { translateY: p.position.y },
                  { rotate: spin },
                ],
                opacity: p.opacity,
              }}>
              <Text style={{ fontSize: p.size }}>{p.emoji}</Text>
            </Animated.View>
          );
        })}
      </View>

      {/* Header */}
      <View className="mb-2 flex-row items-center justify-between py-3">
        <TouchableOpacity
          onPress={() => router.back()}
          className="h-10 w-10 items-center justify-center rounded-full active:bg-gray-100">
          <Ionicons name="chevron-back" size={24} color="#1C1C1C" />
        </TouchableOpacity>

        <Text className="mr-10 flex-1 text-center font-bold font-sans text-[18px] text-[#1C1C1C]">
          ID Verification
        </Text>
      </View>

      {/* Main Content */}
      <View className="mt-6 flex-1 px-1">
        {/* Shield Icon Wrapper */}
        <View className="mb-6 items-center">
          {/* Animated Glowing Radar Ripple & 3D Flipping Verified Shield */}
          <View
            style={
              {
                width: 124,
                height: 124,
                alignItems: 'center',
                justifyContent: 'center',
                position: 'relative',
              } as any
            }
            className="mb-3">
            {/* Pulsing Ripple Circle */}
            <Animated.View
              style={{
                position: 'absolute',
                width: 82,
                height: 82,
                borderRadius: 41,
                backgroundColor: '#FFE4E6',
                transform: [{ scale: rippleScale }],
                opacity: rippleOpacity,
                zIndex: 1,
              }}
            />

            {/* 3D Verified Shield with Flip Entrance */}
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={() => playShieldFlip(0)}
              style={{ zIndex: 2 }}>
              <Animated.View
                renderToHardwareTextureAndroid={true}
                style={{
                  width: 108,
                  height: 108,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backfaceVisibility: 'visible',
                  opacity: shieldOpacity,
                  transform: [
                    { perspective: 1000 },
                    { translateY: floatTranslateY },
                    { scale: shieldScale },
                    { rotateX: flipRotateX },
                    { rotateY: flipRotateY },
                  ],
                }}>
                <Image
                  source={require('@/assets/images/id_verified_shield_3d.png')}
                  style={{ width: 108, height: 108 }}
                  resizeMode="contain"
                />
              </Animated.View>
            </TouchableOpacity>
          </View>

          {/* Title & Badge */}
          <Text className="text-center font-sans text-[20px] font-extrabold text-[#1C1C1C]">
            Your Account is Verified!
          </Text>

          {/* Informative message */}
          <Text className="mt-3.5 max-w-[85%] text-center font-sans text-[12px] font-normal leading-[18px] text-slate-400">
            Thank you for completing your verification. Your identity documents and account details
            have been approved. You now have full access to all features.
          </Text>
        </View>

        {/* Detail Parameters Card */}
        <View className="w-full rounded-[12px] border border-[#E2E8F0] bg-white p-5">
          <View className="flex-row justify-between border-b border-slate-100 py-3">
            <Text className="font-medium font-sans text-[13px] text-slate-400">Verified ID</Text>
            <Text className="font-bold font-sans text-[13px] text-[#1C1C1C]">{ownerId}</Text>
          </View>


          <View className="flex-row justify-between py-3">
            <Text className="font-medium font-sans text-[13px] text-slate-400">
              {isPhoneSignUp ? 'Registered Phone' : 'Registered Email'}
            </Text>
            <Text className="font-bold font-sans text-[13px] text-[#1C1C1C]">
              {isPhoneSignUp ? (ownerPhone || 'N/A') : ownerEmail}
            </Text>
          </View>
        </View>
      </View>

      {/* Done Button */}
      <View
        style={{ paddingBottom: Math.max(insets.bottom + 12, 20) }}
        className="bg-white pt-2">
        <TouchableOpacity
          onPress={() => router.back()}
          activeOpacity={0.8}
          className="flex-row items-center justify-center rounded-2xl bg-[#F6163C] py-4 shadow-md">
          <Ionicons name="checkmark" size={20} color="#FFF" />
          <Text className="ml-1 font-bold font-sans text-base text-white">Done</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
