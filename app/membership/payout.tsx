import React, { useMemo, useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  Image,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import {
  useClientSubscriptions,
  useClientMembershipPayout,
  useClientPayoutMemberships,
  ClientSubscriptionItem,
  ClientPayoutInvoice,
} from '@/hook/useClient';
import {
  ClientPayoutCard,
  InvoiceViewerModal,
} from '@/components/modules/ClientPayoutSection';

export default function ClientPayoutScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams();

  const paramMembershipId =
    typeof params.membershipId === 'string' ? params.membershipId.trim() : '';
  const paramClubName = typeof params.clubName === 'string' ? params.clubName : '';
  const paramPlanName = typeof params.planName === 'string' ? params.planName : '';

  const [refreshing, setRefreshing] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<ClientPayoutInvoice | null>(null);

  // Single membership mode when membershipId param is supplied
  const singlePayoutQuery = useClientMembershipPayout(paramMembershipId || undefined);

  // All memberships mode when no explicit membershipId param is supplied
  const {
    data: subscriptionsData,
    isLoading: isSubscriptionsLoading,
    refetch: refetchSubscriptions,
  } = useClientSubscriptions();

  const subscriptions: ClientSubscriptionItem[] = useMemo(() => {
    if (!subscriptionsData) return [];
    if (Array.isArray(subscriptionsData?.data)) return subscriptionsData.data;
    if (Array.isArray(subscriptionsData)) return subscriptionsData;
    return [];
  }, [subscriptionsData]);

  const membershipIds = useMemo(
    () => (paramMembershipId ? [] : subscriptions.map((s) => s.membershipId).filter(Boolean)),
    [paramMembershipId, subscriptions]
  );

  const payoutQueries = useClientPayoutMemberships(membershipIds);

  React.useEffect(() => {
    console.log('💳 [ClientPayoutScreen] State:', {
      paramMembershipId,
      singleStatus: singlePayoutQuery.status,
      singleInvoicesCount: singlePayoutQuery.data?.invoices?.length ?? 0,
      membershipIds,
      payoutQueriesCount: payoutQueries.length,
    });
  }, [paramMembershipId, singlePayoutQuery.status, singlePayoutQuery.data, membershipIds, payoutQueries.length]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      if (paramMembershipId) {
        await singlePayoutQuery.refetch();
      } else {
        await refetchSubscriptions();
        await Promise.all(payoutQueries.map((q) => q.refetch()));
      }
    } finally {
      setRefreshing(false);
    }
  }, [paramMembershipId, singlePayoutQuery, refetchSubscriptions, payoutQueries]);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.navigate('/(tabs)/transactions');
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-[#FAF7F8]" edges={['top']}>
      {/* Header Bar */}
      <View className="flex-row items-center justify-between border-b border-slate-100 bg-white px-5 py-3">
        <TouchableOpacity
          onPress={handleBack}
          className="-ml-2 h-10 w-10 items-center justify-center"
          activeOpacity={0.7}>
          <Ionicons name="chevron-back" size={22} color="#1E293B" />
        </TouchableOpacity>

        <Text className="font-bold text-[17px] tracking-tight text-slate-900">
          Payments & Invoices
        </Text>

        <View className="h-10 w-10 -mr-2" />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#E23744']} />
        }
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 14,
          paddingBottom: Math.max(insets.bottom + 24, 40),
        }}>
        {paramMembershipId ? (
          <ClientPayoutCard
            membershipId={paramMembershipId}
            clubName={paramClubName || 'Membership Purchase'}
            planName={paramPlanName || undefined}
            payout={singlePayoutQuery.data}
            isLoading={singlePayoutQuery.isLoading}
            isError={singlePayoutQuery.isError}
            onRetry={() => singlePayoutQuery.refetch()}
            onOpenInvoice={setSelectedInvoice}
          />
        ) : isSubscriptionsLoading && !refreshing ? (
          <View className="items-center justify-center py-20">
            <ActivityIndicator size="large" color="#E23744" />
            <Text className="mt-3 text-xs font-semibold text-slate-500">
              Loading your purchases & invoices...
            </Text>
          </View>
        ) : subscriptions.filter((s) => Boolean(s.membershipId)).length === 0 ? (
          <View className="my-6 items-center justify-center rounded-2xl border border-slate-100 bg-white p-6">
            <Image
              source={require('@/assets/images/empty-payments.png')}
              style={{ width: 200, height: 200, backgroundColor: 'transparent' }}
              resizeMode="contain"
            />
            <Text className="mt-3 font-bold text-lg text-slate-900">No Transactions Found</Text>
            <Text className="mt-1.5 px-4 text-center text-xs leading-5 text-slate-500">
              Your membership purchases and downloadable invoices will appear here once you buy a pass.
            </Text>
          </View>
        ) : (
          subscriptions
            .filter((sub) => Boolean(sub.membershipId))
            .map((sub, index) => {
              const qIdx = membershipIds.indexOf(sub.membershipId);
              const q = qIdx >= 0 ? payoutQueries[qIdx] : undefined;
              return (
                <ClientPayoutCard
                  key={sub.membershipId || String(index)}
                  membershipId={sub.membershipId}
                  clubName={sub.clubName}
                  planName={sub.plan}
                  membershipStatus={sub.membershipStatus}
                  endDate={sub.endDate}
                  payout={q?.data}
                  isLoading={q?.isLoading}
                  isError={q?.isError}
                  onRetry={() => q?.refetch()}
                  onOpenInvoice={setSelectedInvoice}
                />
              );
            })
        )}
      </ScrollView>

      <InvoiceViewerModal
        visible={Boolean(selectedInvoice)}
        invoice={selectedInvoice}
        onClose={() => setSelectedInvoice(null)}
      />
    </SafeAreaView>
  );
}
