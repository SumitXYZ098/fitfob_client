import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Modal,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { formatPlanNameAndDuration, formatGymTitle } from '@/components/GymCard';
import { useRouter, useLocalSearchParams } from 'expo-router';
import GradientDivider from '@/components/GradientDivider';
import Toast from 'react-native-toast-message';
import { useClientPendingApprovals } from '@/hook/useClient';
import { getBottomSheetPadding } from '@/utility/safeArea';

type DurationTab = 'monthly' | '3months' | '6months' | 'annual';

export interface ClubMembershipPlan {
  [key: string]: any;
  id?: number | string;
  documentId?: string;
  plan?: string;
  planName: string;
  price: number;
  customerPrice?: number;
  monthDuration: number;
  isActive: boolean;
  validUpto: string;
}

interface MembershipPlan {
  id: string;
  title: string;
  popular?: boolean;
  monthlyPrice: number;
  benefits: string[];
}

const PLANS: MembershipPlan[] = [
  {
    id: 'basic',
    title: 'Basic Membership',
    popular: true,
    monthlyPrice: 999,
    benefits: [
      'Access to selected local gyms',
      'Perfect for occasional workouts',
      'Standard locker access',
    ],
  },
  {
    id: 'premium',
    title: 'Premium Membership',
    monthlyPrice: 1299,
    benefits: [
      'Wider access to multiple partner gyms',
      'Ideal for regular workouts',
      'Free group fitness classes',
    ],
  },
  {
    id: 'luxury',
    title: 'Luxury Membership',
    monthlyPrice: 1899,
    benefits: [
      'Unlimited access premium fitness spaces',
      'Best for daily training & priority experience',
      'Complimentary personal trainer session',
    ],
  },
];

export default function BuyMembershipScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const insets = useSafeAreaInsets();

  const gymName = formatGymTitle((params.gymName as string) || 'Anytime Fitness Gym');

  // Parse dynamic club plans if passed from Gym Detail screen
  const clubPlans: ClubMembershipPlan[] = useMemo(() => {
    if (params.plans) {
      try {
        const parsed = typeof params.plans === 'string' ? JSON.parse(params.plans) : params.plans;
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed
            .filter((p: any) => p && (p.isActive === undefined || p.isActive === true))
            .map((p: any, idx: number) => {
              const info = formatPlanNameAndDuration(p);
              const planKey = p.plan || (p.documentId ? String(p.documentId) : (p.id ? String(p.id) : `plan-${idx}`));
              return {
                id: planKey,
                documentId: p.documentId ? String(p.documentId) : (p.id ? String(p.id) : planKey),
                plan: p.plan,
                planName: info.planName,
                price: info.price,
                customerPrice: p.customerPrice !== undefined ? Number(p.customerPrice) : info.price,
                monthDuration: info.monthDuration,
                isActive: p.isActive !== false,
                validUpto: info.validUpto,
                gymContract: p.gymContract

              };
            })
            .sort((a, b) => a.monthDuration - b.monthDuration);
        }
      } catch { }
    }
    return [];
  }, [params.plans]);

  const hasClubPlans = clubPlans.length > 0;

  const [selectedDuration, setSelectedDuration] = useState<DurationTab>('monthly');
  const [selectedPlanId, setSelectedPlanId] = useState<string>(() => {
    if (params.selectedPlanId) return String(params.selectedPlanId);
    if (hasClubPlans) return clubPlans[0].id as string;
    return 'basic';
  });
  const [isAddOnModalOpen, setIsAddOnModalOpen] = useState(false);

  // Check client pending approvals
  const { data: pendingApprovalsData } = useClientPendingApprovals();
  const hasPendingApproval = Boolean(pendingApprovalsData?.hasPendingApproval);
  const pendingApproval = useMemo(() => {
    if (!pendingApprovalsData?.hasPendingApproval) return null;
    const item = pendingApprovalsData.pendingApprovals;
    if (Array.isArray(item)) return item[0] || null;
    return item || null;
  }, [pendingApprovalsData]);

  const durationMultiplier: Record<DurationTab, number> = {
    monthly: 1,
    '3months': 0.95,
    '6months': 0.9,
    annual: 0.8,
  };

  const getFormattedPrice = (baseMonthly: number) => {
    const adjusted = Math.round(baseMonthly * durationMultiplier[selectedDuration]);
    return `₹${adjusted.toLocaleString('en-IN')}`;
  };

  // Currently selected plan resolution
  const selectedClubPlan = hasClubPlans
    ? clubPlans.find(
      (p, idx) =>
        p.id === selectedPlanId ||
        p.documentId === selectedPlanId ||
        p.plan === selectedPlanId ||
        String(idx) === selectedPlanId
    ) || clubPlans[0]
    : null;

  const selectedFallbackPlan = PLANS.find((p) => p.id === selectedPlanId) || PLANS[0];

  const planTitle = selectedClubPlan ? `${selectedClubPlan.planName} Plan` : selectedFallbackPlan.title;
  const planPrice = selectedClubPlan
    ? selectedClubPlan.price.toString()
    : Math.round(selectedFallbackPlan.monthlyPrice * durationMultiplier[selectedDuration]).toString();
  const planDuration = selectedClubPlan
    ? `${selectedClubPlan.monthDuration} Month${selectedClubPlan.monthDuration > 1 ? 's' : ''}`
    : selectedDuration;
  const selectedContract = selectedClubPlan ? selectedClubPlan?.gymContract : null

  const handleContinue = () => {
    if (hasPendingApproval) {
      Toast.show({
        type: 'info',
        text1: 'Approval Pending',
        text2: `You already have a pending membership approval${
          pendingApproval?.gymName ? ` at ${pendingApproval.gymName}` : ''
        }.`,
      });
      router.push({
        pathname: '/membership/checkout' as any,
        params: { initialStep: 'pending' },
      });
      return;
    }

    const rawDurationKey = selectedClubPlan?.plan || selectedDuration;
    const durationKey =
      rawDurationKey === '6months'
        ? 'six_months'
        : rawDurationKey === 'annual' || rawDurationKey === '12months'
        ? 'twelve_months'
        : rawDurationKey;

    const planPriceDocId =
      selectedClubPlan?.documentId ||
      (selectedClubPlan?.id ? String(selectedClubPlan.id) : '') ||
      durationKey;

    const clubOwner =
      (params.club_owner as string) ||
      (params.clubOwner as string) ||
      (params.ownerId as string) ||
      (params.gymId as string) ||
      selectedClubPlan?.club_owner ||
      selectedClubPlan?.clubOwner ||
      '';

    const resolvedLocation =
      (params.gymAddress as string) ||
      (params.gymLocation as string) ||
      (params.address as string) ||
      'Phase 7, Mohali';

    router.push({
      pathname: '/membership/checkout' as any,
      params: {
        gymName,
        gymLocation: resolvedLocation,
        gymAddress: resolvedLocation,
        gymId: (params.gymId as string) || '',
        club_owner: clubOwner,
        clubOwner: clubOwner,
        selectedPlanName: planTitle,
        selectedPlanPrice: planPrice,
        duration: planDuration,
        initialMode: 'online',
        planDocumentId: planPriceDocId,
        membership_plan_price: planPriceDocId,
        gymContract: selectedContract || (params.gymContract as string) || '',
        planKey: selectedClubPlan?.plan || '',
      },
    });
  };

  const handleAddOutdoorPass = () => {
    setIsAddOnModalOpen(false);
    router.push({
      pathname: '/membership/select-outdoor-pass' as any,
      params: {
        gymName,
        membershipTier: planTitle,
        membershipPrice: planPrice,
        duration: planDuration,
        planDocumentId:
          selectedClubPlan?.documentId ||
          (selectedClubPlan?.id ? String(selectedClubPlan.id) : '') ||
          selectedClubPlan?.plan,
        gymContract: selectedContract,
      },
    });
  };

  const handleSkipAddOn = () => {
    setIsAddOnModalOpen(false);
    router.push({
      pathname: '/membership/review-and-buy' as any,
      params: {
        gymName,
        membershipTier: planTitle,
        membershipPrice: planPrice,
        duration: planDuration,
        passTitle: 'None',
        visits: '0',
        outdoorPassPrice: '0',
        validityDays: '0',
        planDocumentId:
          selectedClubPlan?.documentId ||
          (selectedClubPlan?.id ? String(selectedClubPlan.id) : '') ||
          selectedClubPlan?.plan,
        gymContract: selectedContract,
      },
    });
  };

  const handlePayAtGym = () => {
    setIsAddOnModalOpen(false);
    handleContinue();
  };

  return (
    <SafeAreaView className="flex-1 bg-white" edges={['top']}>
      {/* 1. Top Header Bar */}
      <View className="flex-row items-center justify-between px-5 pt-1 pb-3">
        <TouchableOpacity
          onPress={() => router.back()}
          className="h-10 w-10 items-center justify-center -ml-2"
          activeOpacity={0.7}>
          <Ionicons name="chevron-back" size={22} color="#1E293B" />
        </TouchableOpacity>

        <Text className="font-semibold text-[17px] text-slate-800 tracking-tight">
          Membership
        </Text>

        <View className="w-8" />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 10,
          paddingBottom: 120,
        }}>
        {/* 2. Gym Name & Subtitle */}
        <View className="mb-4">
          <Text className="font-bold text-[22px] text-slate-900 tracking-tight">
            {gymName}
          </Text>
          <Text className="mt-1 text-[13px] text-slate-500">
            You are buying membership for this gym
          </Text>
        </View>

        {/* 3. Duration Segment Bar (Only shown for fallback tiered plans) */}
        {!hasClubPlans && (
          <View className="flex-row rounded-xl bg-slate-100 p-1 mb-5">
            {(
              [
                { id: 'monthly', label: 'Monthly' },
                { id: '3months', label: '3 Months' },
                { id: '6months', label: '6 Months' },
                { id: 'annual', label: 'Annual' },
              ] as const
            ).map((tab) => {
              const isActive = selectedDuration === tab.id;
              return (
                <TouchableOpacity
                  key={tab.id}
                  onPress={() => setSelectedDuration(tab.id)}
                  activeOpacity={0.8}
                  className={`flex-1 items-center justify-center py-2 rounded-lg ${isActive ? 'bg-white shadow-xs' : ''
                    }`}>
                  <Text
                    className={`text-[12.5px] ${isActive
                      ? 'font-semibold text-slate-800'
                      : 'font-medium text-slate-500'
                      }`}>
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* 4. Plan Option Cards */}
        <View>
          {hasClubPlans ? (
            clubPlans.map((plan, idx) => {
              const isSelected =
                selectedPlanId === plan.id ||
                selectedPlanId === plan.documentId ||
                selectedPlanId === plan.plan ||
                selectedPlanId === String(idx);
              const maxDuration = Math.max(...clubPlans.map((p) => p.monthDuration));
              const isBestValue = plan.monthDuration === maxDuration && plan.monthDuration > 1;
              const monthlyEquivalent =
                plan.monthDuration > 1 ? Math.round(plan.price / plan.monthDuration) : plan.price;

              return (
                <TouchableOpacity
                  key={plan.documentId ? `${plan.documentId}-${idx}` : plan.plan ? `${plan.plan}-${idx}` : idx}
                  onPress={() => setSelectedPlanId(plan.documentId || (plan.id as string) || plan.plan || String(idx))}
                  activeOpacity={0.88}
                  style={{
                    borderRadius: 16,
                    borderWidth: isSelected ? 1.5 : 1,
                    borderColor: isSelected ? '#E23744' : '#E2E8F0',
                    backgroundColor: isSelected ? '#FFFDFD' : '#FFFFFF',
                  }}
                  className="p-4 mb-4 shadow-xs">
                  {/* Plan Header */}
                  <View className="flex-row items-center justify-between pb-3">
                    <View className="flex-row items-center">
                      <Text className="font-semibold text-[16px] text-slate-900 mr-2.5">
                        {plan.planName.toLowerCase().endsWith('plan') ? plan.planName : `${plan.planName} Plan`}
                      </Text>
                      {isBestValue && (
                        <View className="rounded-full bg-rose-50 px-2.5 py-0.5 border border-rose-200">
                          <Text className="font-medium text-[11px] text-[#E23744]">
                            Best Value
                          </Text>
                        </View>
                      )}
                    </View>

                    <View className="items-end">
                      <View className="flex-row items-baseline">
                        <Text
                          className={`font-bold text-[18px] ${isSelected ? 'text-[#E23744]' : 'text-slate-800'
                            }`}>
                          ₹{plan.price.toLocaleString('en-IN')}
                        </Text>
                      </View>
                      {plan.monthDuration > 1 ? (
                        <Text className="text-[11px] text-emerald-600 font-semibold">
                          ₹{monthlyEquivalent.toLocaleString('en-IN')}/mo
                        </Text>
                      ) : (
                        <Text className="text-[11px] text-slate-400 font-normal">
                          /month
                        </Text>
                      )}
                    </View>
                  </View>

                  {/* Gradient Divider */}
                  <GradientDivider />

                  {/* Benefits Section */}
                  <View className="pt-3">
                    <Text className="font-normal text-[12px] text-slate-500 mb-2.5">
                      You Get
                    </Text>

                    {[
                      `Full access to all ${gymName} workout zones`,
                      `Duration: ${plan.monthDuration} Month${plan.monthDuration > 1 ? 's' : ''}`,
                      `Validity: ${plan.validUpto} daily workout check-ins`,
                      'Standard locker and shower facilities included',
                    ].map((benefit, bIdx) => (
                      <View key={bIdx} className="flex-row items-center mb-2">
                        <View className="h-4 w-4 items-center justify-center rounded-[4px] bg-[#DCFCE7] mr-2.5">
                          <Ionicons name="checkmark-done" size={11} color="#16A34A" />
                        </View>
                        <Text className="flex-1 font-normal text-[12.5px] text-slate-600 leading-4">
                          {benefit}
                        </Text>
                      </View>
                    ))}
                  </View>
                </TouchableOpacity>
              );
            })
          ) : (
            PLANS.map((plan) => {
              const isSelected = selectedPlanId === plan.id;
              const priceStr = getFormattedPrice(plan.monthlyPrice);

              return (
                <TouchableOpacity
                  key={plan.id}
                  onPress={() => setSelectedPlanId(plan.id)}
                  activeOpacity={0.88}
                  style={{
                    borderRadius: 16,
                    borderWidth: isSelected ? 1.5 : 1,
                    borderColor: isSelected ? '#E23744' : '#E2E8F0',
                    backgroundColor: '#FFFFFF',
                  }}
                  className="p-4 mb-4 shadow-xs">
                  {/* Plan Header: Title + Popular Badge + Price */}
                  <View className="flex-row items-center justify-between pb-3">
                    <View className="flex-row items-center">
                      <Text className="font-semibold text-[16px] text-slate-900 mr-2.5">
                        {plan.title}
                      </Text>
                      {plan.popular && (
                        <View className="rounded-full bg-rose-50 px-2.5 py-0.5">
                          <Text className="font-medium text-[11px] text-[#E23744]">
                            Popular
                          </Text>
                        </View>
                      )}
                    </View>

                    <View className="flex-row items-baseline">
                      <Text
                        className={`font-bold text-[18px] ${isSelected ? 'text-[#E23744]' : 'text-slate-800'
                          }`}>
                        {priceStr}
                      </Text>
                      <Text className="text-[12px] text-slate-400 font-normal ml-0.5">
                        /m
                      </Text>
                    </View>
                  </View>

                  {/* Subtle Gradient Divider */}
                  <GradientDivider />

                  {/* Benefits Section */}
                  <View className="pt-3">
                    <Text className="font-normal text-[12px] text-slate-500 mb-2.5">
                      You Get
                    </Text>

                    {plan.benefits.map((benefit, index) => (
                      <View key={index} className="flex-row items-center mb-2">
                        <View className="h-4 w-4 items-center justify-center rounded-[4px] bg-[#DCFCE7] mr-2.5">
                          <Ionicons name="checkmark-done" size={11} color="#16A34A" />
                        </View>
                        <Text className="flex-1 font-normal text-[12.5px] text-slate-600 leading-4">
                          {benefit}
                        </Text>
                      </View>
                    ))}
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </View>
      </ScrollView>

      {/* 5. Sticky Bottom Action Button */}
      <View
        style={{ paddingBottom: Math.max(insets.bottom, 16) }}
        className="absolute bottom-0 left-0 right-0 bg-white shadow-lg">
        <GradientDivider />
        <View className="px-5 pt-3 pb-2">
          <TouchableOpacity
            onPress={
              hasPendingApproval
                ? () => {
                    Toast.show({
                      type: 'info',
                      text1: 'Approval Pending',
                      text2: `You already have a pending membership approval${
                        pendingApproval?.gymName ? ` at ${pendingApproval.gymName}` : ''
                      }.`,
                    });
                    router.push({
                      pathname: '/membership/checkout' as any,
                      params: { initialStep: 'pending' },
                    });
                  }
                : handleContinue
            }
            activeOpacity={0.88}
            style={{ borderRadius: 14 }}
            className={`w-full items-center justify-center ${
              hasPendingApproval ? 'bg-[#D97706]' : 'bg-[#E23744]'
            } py-3.5`}>
            <Text className="font-bold text-[16px] text-white">
              {hasPendingApproval ? 'Approval Pending — View Request' : 'Continue'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* 6. Add-on Outdoor Pass Bottom Sheet Modal */}
      <Modal
        visible={isAddOnModalOpen}
        transparent
        statusBarTranslucent
        navigationBarTranslucent
        animationType="slide"
        onRequestClose={() => setIsAddOnModalOpen(false)}>
        <View className="flex-1 justify-end bg-black/50">
          <TouchableOpacity
            activeOpacity={1}
            onPress={() => setIsAddOnModalOpen(false)}
            className="flex-1"
          />
          <View
            style={{
              paddingBottom: getBottomSheetPadding(insets.bottom),
            }}
            className="rounded-t-[32px] bg-white px-6 pt-4 shadow-2xl">
            {/* Modal Drag Handle */}
            <View className="mb-3 items-center">
              <View className="h-1 w-10 rounded-full bg-slate-300" />
            </View>

            {/* Header Text */}
            <Text className="text-center text-[12.5px] font-medium text-slate-600">
              Add-on Outdoor Pass
            </Text>

            {/* Big Title */}
            <Text className="text-center font-bold text-[20px] text-slate-900 mt-2">
              Add an outdoor Pass?
            </Text>

            {/* Description */}
            <Text className="text-center text-[13px] text-slate-500 leading-5 mt-1.5 px-3">
              Train at other gyms from ₹399 while keeping your main membership at{' '}
              <Text className="font-semibold text-slate-800">{gymName}</Text>
            </Text>

            {/* Primary Action Button */}
            <TouchableOpacity
              onPress={handleAddOutdoorPass}
              activeOpacity={0.88}
              style={{ borderRadius: 16 }}
              className="mt-6 w-full items-center justify-center bg-[#E23744] py-3.5">
              <Text className="font-bold text-[15px] text-white">
                Yes, Add Outdoor Pass
              </Text>
            </TouchableOpacity>

            {/* Skip Action Button */}
            <TouchableOpacity
              onPress={handleSkipAddOn}
              activeOpacity={0.8}
              style={{ borderRadius: 16 }}
              className="mt-3 w-full items-center justify-center bg-slate-100 py-3.5">
              <Text className="font-semibold text-[15px] text-slate-700">
                Skip for now
              </Text>
            </TouchableOpacity>

            {/* Pay at Gym Button */}
            <TouchableOpacity
              onPress={handlePayAtGym}
              activeOpacity={0.8}
              style={{ borderRadius: 16 }}
              className="mt-3 w-full flex-row items-center justify-center border border-slate-200 bg-white py-3.5">
              <Ionicons name="storefront-outline" size={17} color="#0F172A" style={{ marginRight: 6 }} />
              <Text className="font-bold text-[15px] text-slate-800">
                Pay at Gym
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
