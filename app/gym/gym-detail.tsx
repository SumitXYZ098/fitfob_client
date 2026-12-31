/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable react-hooks/set-state-in-effect */
/* eslint-disable react-hooks/preserve-manual-memoization */
import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  type ScrollViewInstance,
  Image,
  Platform,
  useWindowDimensions,
  Linking,
  Animated,
  StatusBar,
  Modal,
  FlatList,
  LayoutAnimation,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { getApiBaseUrl } from '@/store/useEnvStore';
import { Image as ExpoImage } from 'expo-image';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import * as Location from 'expo-location';
import GymFreeTrialSection from '@/components/modules/GymFreeTrialSection';
import GymWhereYouExercise from '@/components/modules/GymWhereYouExercise';
import GymKeyFeaturesSection from '@/components/modules/GymKeyFeaturesSection';
import GymMembershipPlansSection, {
  ActiveMembershipInfo,
  formatPlanName,
} from '@/components/modules/GymMembershipPlansSection';
import GymWhereYouWillBeSection from '@/components/modules/GymWhereYouWillBeSection';
import { formatPlanNameAndDuration, formatGymTitle } from '@/components/GymCard';
import {
  useGymDetail,
  useGetFavorites,
  useToggleFavorite,
  extractFavoriteIds,
  useClientSubscriptions,
  useClientPendingApprovals,
} from '@/hook/useClient';
import Toast from 'react-native-toast-message';
import { useQueryClient } from '@tanstack/react-query';

export interface GymPhotoItem {
  url: string;
  imageInfo?: string;
}

export interface GymTrialSlotInfo {
  totalBooked?: number;
  availableSlots?: number;
}

export interface ClientTrialBookingClubOwner {
  documentId?: string;
  clubName?: string;
  [key: string]: any;
}

export interface ClientTrialBookingItem {
  id?: number | string;
  documentId?: string;
  trialDate: string;
  trialstatus: string;
  club_owner?: ClientTrialBookingClubOwner | string;
  createdAt?: string;
  [key: string]: any;
}

export interface GymTrialInfo {
  trialAvailable?: boolean;
  dailyTrialLimit?: number;
  description?: string;
  today?: GymTrialSlotInfo | string;
  tomorrow?: GymTrialSlotInfo | string;
  clientTrialBooking?: ClientTrialBookingItem[];
  [key: string]: any;
}

export interface GymBranchItem {
  id: string;
  name: string;
  address?: string;
  coordinate: { latitude: number; longitude: number };
  isMain?: boolean;
}

export interface RatingBreakdownItem {
  star: number;
  pct: string;
}

export interface ExerciseZoneItem {
  title: string;
  image: string;
}

export interface AmenityItem {
  name: string;
  icon: string;
  library: string;
}

export interface ReviewItem {
  id: string;
  name: string;
  avatar: string;
  rating: number;
  time: string;
  comment: string;
}

export interface ClubMembershipPlan {
  id?: number | string;
  documentId?: string;
  plan?: string;
  planName: string;
  price: number;
  customerPrice?: number;
  monthDuration: number;
  isActive: boolean;
  validUpto: string;
  [key: string]: any
}

// Kept for backward compatibility with external imports (empty record - no dummy data)
export const GYM_DETAILS: Record<string, any> = {};

const WEEKDAYS_ORDER = [
  { key: 'monday', shortLabel: 'Mon', label: 'Monday' },
  { key: 'tuesday', shortLabel: 'Tue', label: 'Tuesday' },
  { key: 'wednesday', shortLabel: 'Wed', label: 'Wednesday' },
  { key: 'thursday', shortLabel: 'Thu', label: 'Thursday' },
  { key: 'friday', shortLabel: 'Fri', label: 'Friday' },
  { key: 'saturday', shortLabel: 'Sat', label: 'Saturday' },
  { key: 'sunday', shortLabel: 'Sun', label: 'Sunday' },
] as const;

interface WeekdayScheduleRow {
  key: string;
  shortLabel: string;
  label: string;
  timing: string;
  isClosed: boolean;
}

function formatTime12Hour(t?: string): string {
  if (!t || typeof t !== 'string') return '';
  const trimmed = t.trim();
  if (!trimmed) return '';
  if (/(am|pm)/i.test(trimmed)) return trimmed;

  const parts = trimmed.split(':');
  if (parts.length < 2) return trimmed;
  let h = parseInt(parts[0], 10);
  const m = parts[1].slice(0, 2).padStart(2, '0');
  if (isNaN(h)) return trimmed;
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  const hStr = h < 10 ? `0${h}` : `${h}`;
  return `${hStr}:${m} ${ampm}`;
}

function formatDayScheduleEntry(dayValue: any): string {
  if (
    !dayValue ||
    dayValue === 'closed' ||
    (typeof dayValue === 'string' && dayValue.trim().toLowerCase() === 'closed')
  ) {
    return 'Closed';
  }

  if (Array.isArray(dayValue.slots) && dayValue.slots.length > 0) {
    const formattedSlots = dayValue.slots
      .map((slot: any) => {
        if (!slot?.openingTime || !slot?.closingTime) return '';
        return `${formatTime12Hour(slot.openingTime)} - ${formatTime12Hour(slot.closingTime)}`;
      })
      .filter(Boolean);
    return formattedSlots.length > 0 ? formattedSlots.join(' • ') : 'Closed';
  }

  if (dayValue.openingTime && dayValue.closingTime) {
    return `${formatTime12Hour(dayValue.openingTime)} - ${formatTime12Hour(dayValue.closingTime)}`;
  }

  return 'Closed';
}

function buildWeeklyScheduleRows(scheduling: any): WeekdayScheduleRow[] {
  if (!scheduling || typeof scheduling !== 'object') return [];
  return WEEKDAYS_ORDER.map(({ key, shortLabel, label }) => {
    const timing = formatDayScheduleEntry(scheduling[key]);
    return {
      key,
      shortLabel,
      label,
      timing,
      isClosed: timing === 'Closed',
    };
  });
}

// Format weekly scheduling into readable string (e.g., "Mon - Sun: 06:00 AM - 10:00 PM")
function formatWeekdayScheduling(scheduling: any): string {
  const rows = buildWeeklyScheduleRows(scheduling);
  if (rows.length === 0) return '';

  const openRows = rows.filter((r) => !r.isClosed);
  if (openRows.length === 0) return 'Closed';

  // Check if all 7 days have identical timing
  const firstTime = openRows[0].timing;
  if (openRows.length === 7 && openRows.every((d) => d.timing === firstTime)) {
    return `Mon - Sun: ${firstTime}`;
  }

  const weekdays = openRows.filter((d) =>
    ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'].includes(d.key)
  );
  const weekends = openRows.filter((d) => ['saturday', 'sunday'].includes(d.key));

  const weekdaysSame =
    weekdays.length === 5 && weekdays.every((d) => d.timing === weekdays[0].timing);
  const weekendsSame =
    weekends.length === 2 && weekends.every((d) => d.timing === weekends[0].timing);

  if (weekdaysSame && weekendsSame && weekdays[0].timing !== weekends[0].timing) {
    return `Mon - Fri: ${weekdays[0].timing} | Sat - Sun: ${weekends[0].timing}`;
  }

  return rows.map((r) => `${r.shortLabel}: ${r.timing}`).join(' | ');
}

// ─── Skeleton for gym detail ─────────────────────────────────────────────────
function GymDetailSkeletonBox({ style }: { style?: object }) {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(anim, { toValue: 1, duration: 800, useNativeDriver: true }),
        Animated.timing(anim, { toValue: 0, duration: 800, useNativeDriver: true }),
      ])
    ).start();
  }, [anim]);
  const opacity = anim.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.75] });
  return (
    <Animated.View
      style={[{ backgroundColor: '#E2E8F0', borderRadius: 8, opacity }, style]}
    />
  );
}

function GymDetailSkeletonScreen({ onBack }: { onBack: () => void }) {
  return (
    <View style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
      <StatusBar barStyle="dark-content" />
      <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
        {/* Top Header Placeholder */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: 16,
            paddingVertical: 10,
            borderBottomWidth: 1,
            borderBottomColor: '#F1F5F9',
          }}>
          <TouchableOpacity
            onPress={onBack}
            activeOpacity={0.7}
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              backgroundColor: '#F1F5F9',
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Ionicons name="chevron-back" size={22} color="#475569" />
          </TouchableOpacity>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: 20,
                backgroundColor: '#F1F5F9',
              }}
            />
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: 20,
                backgroundColor: '#F1F5F9',
              }}
            />
          </View>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 120 }}>
          {/* Hero Banner Skeleton */}
          <View style={{ width: '100%', height: 280, backgroundColor: '#F8FAFC', position: 'relative' }}>
            <GymDetailSkeletonBox style={{ width: '100%', height: '100%', borderRadius: 0 }} />
            {/* Carousel indicator dots */}
            <View
              style={{
                position: 'absolute',
                bottom: 14,
                alignSelf: 'center',
                flexDirection: 'row',
                gap: 6,
              }}>
              <View style={{ width: 22, height: 6, borderRadius: 3, backgroundColor: '#CBD5E1' }} />
              <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#CBD5E1' }} />
              <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#CBD5E1' }} />
            </View>
          </View>

          {/* Main Content Details */}
          <View style={{ paddingHorizontal: 20, paddingTop: 18 }}>
            {/* Title & Badge */}
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 12,
              }}>
              <GymDetailSkeletonBox style={{ height: 26, width: '68%', borderRadius: 6 }} />
              <GymDetailSkeletonBox style={{ height: 24, width: 65, borderRadius: 12 }} />
            </View>


            {/* Timings row */}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 }}>
              <GymDetailSkeletonBox style={{ height: 16, width: 16, borderRadius: 8 }} />
              <GymDetailSkeletonBox style={{ height: 14, width: '55%', borderRadius: 4 }} />
            </View>

            {/* Address row */}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 20 }}>
              <GymDetailSkeletonBox style={{ height: 16, width: 16, borderRadius: 8 }} />
              <GymDetailSkeletonBox style={{ height: 14, width: '75%', borderRadius: 4 }} />
            </View>

            {/* Action buttons row */}
            <View style={{ flexDirection: 'row', gap: 12, marginBottom: 24 }}>
              {[1, 2, 3].map((_, i) => (
                <GymDetailSkeletonBox key={i} style={{ flex: 1, height: 42, borderRadius: 12 }} />
              ))}
            </View>

            {/* Amenities Section */}
            <GymDetailSkeletonBox style={{ height: 20, width: 110, borderRadius: 4, marginBottom: 12 }} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 24 }}>
              {[80, 95, 75, 110, 85].map((w, i) => (
                <GymDetailSkeletonBox key={i} style={{ height: 34, width: w, borderRadius: 17 }} />
              ))}
            </View>

            {/* About / Description */}
            <GymDetailSkeletonBox style={{ height: 20, width: 90, borderRadius: 4, marginBottom: 12 }} />
            <GymDetailSkeletonBox style={{ height: 14, width: '100%', borderRadius: 4, marginBottom: 8 }} />
            <GymDetailSkeletonBox style={{ height: 14, width: '92%', borderRadius: 4, marginBottom: 8 }} />
            <GymDetailSkeletonBox style={{ height: 14, width: '70%', borderRadius: 4, marginBottom: 24 }} />

            {/* Location Map Preview Skeleton */}
            <GymDetailSkeletonBox style={{ height: 20, width: 110, borderRadius: 4, marginBottom: 12 }} />
            <GymDetailSkeletonBox style={{ height: 150, width: '100%', borderRadius: 18, marginBottom: 24 }} />
          </View>
        </ScrollView>

        {/* Bottom Bar Skeleton */}
        <View
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            height: 76,
            backgroundColor: '#FFFFFF',
            borderTopWidth: 1,
            borderTopColor: '#F1F5F9',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: 20,
          }}>
          <View>
            <GymDetailSkeletonBox style={{ height: 12, width: 50, borderRadius: 4, marginBottom: 6 }} />
            <GymDetailSkeletonBox style={{ height: 22, width: 95, borderRadius: 4 }} />
          </View>
          <GymDetailSkeletonBox style={{ height: 48, width: 160, borderRadius: 24 }} />
        </View>
      </SafeAreaView>
    </View>
  );
}


export default function GymDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    id?: string;
    initialImages?: string;
    initialTitle?: string;
    initialAddress?: string;
    initialCategory?: string;
    initialRating?: string;
    initialCity?: string;
    initialDescription?: string;
    initialAmenities?: string;
    initialLat?: string;
    initialLng?: string;
    initialIsFav?: string;
    initialIsMember?: string;
    initialMembershipPlans?: string;
  }>();
  const gymId = params.id || '';
  const queryClient = useQueryClient();

  // 0. Check client's active subscriptions from server
  const { data: subscriptionsData } = useClientSubscriptions();
  const hasActiveSubscription = useMemo(() => {
    if (!subscriptionsData) return false;
    const list = Array.isArray((subscriptionsData as any)?.data)
      ? (subscriptionsData as any).data
      : Array.isArray(subscriptionsData)
        ? subscriptionsData
        : [];
    return list.some(
      (s: any) =>
        (s.membershipStatus || '').toLowerCase() === 'active' ||
        (s.membershipStatus || '').toLowerCase() === 'paused'
    );
  }, [subscriptionsData]);

  // 0.1 Check client's pending approvals from server
  const { data: pendingApprovalsData } = useClientPendingApprovals();
  const hasPendingApproval = Boolean(pendingApprovalsData?.hasPendingApproval);
  const pendingApproval = useMemo(() => {
    if (!pendingApprovalsData?.hasPendingApproval) return null;
    const item = pendingApprovalsData.pendingApprovals;
    if (Array.isArray(item)) return item[0] || null;
    return item || null;
  }, [pendingApprovalsData]);

  // 1. Instantly parse photos passed from the GymCard
  const initialPhotos: GymPhotoItem[] = useMemo(() => {
    if (!params.initialImages) return [];
    try {
      const parsed = JSON.parse(params.initialImages);
      if (Array.isArray(parsed)) {
        return parsed
          .filter(Boolean)
          .map((url: string) => ({ url: String(url) }));
      }
    } catch { }
    return [];
  }, [params.initialImages]);

  // 1b. Instantly parse membershipPlans passed from the GymCard
  const initialMembershipPlans: ClubMembershipPlan[] = useMemo(() => {
    if (!params.initialMembershipPlans) return [];
    try {
      const parsed = JSON.parse(params.initialMembershipPlans);
      if (Array.isArray(parsed)) {
        return parsed
          .filter((p) => p && (p.isActive === undefined || p.isActive === true))
          .map((p, idx) => {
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
              gymContract: p.gymContractPlanRateDocumentId || p.gymContract,
            };
          })
          .sort((a, b) => a.monthDuration - b.monthDuration);
      }
    } catch { }
    return [];
  }, [params.initialMembershipPlans]);

  // 2. Also check if the gym data already exists in React Query's nearby-gyms cache
  const cachedFromNearby = useMemo(() => {
    if (!gymId) return null;
    try {
      const queries = queryClient.getQueriesData<any>({ queryKey: ['nearby-gyms'] });
      for (const [_, data] of queries) {
        const list = Array.isArray(data)
          ? data
          : Array.isArray(data?.data)
            ? data.data
            : Array.isArray(data?.clubs)
              ? data.clubs
              : Array.isArray(data?.results)
                ? data.results
                : [];
        const found = list.find(
          (item: any) =>
            String(item.id) === gymId ||
            String(item.documentId) === gymId ||
            String(item._id) === gymId ||
            String(item?.attributes?.documentId) === gymId
        );
        if (found) return found?.attributes ? { id: found.id, ...found.attributes } : found;
      }
    } catch { }
    return null;
  }, [gymId, queryClient]);

  // ── Live API data ──────────────────────────────────────────────────────────
  const { data: apiData, isLoading: isDetailLoading, isPending } = useGymDetail(gymId || undefined);
  const isDetailFetching = Boolean((isDetailLoading || isPending) && !apiData);



  // ── Favorites management ──────────────────────────────────────────────────
  const { data: favoritesData } = useGetFavorites();
  const favoriteIds = useMemo(() => extractFavoriteIds(favoritesData), [favoritesData]);
  const { toggleFavorite: toggleFavApi, isPending: isTogglingFav } = useToggleFavorite();

  const [isFavorite, setIsFavorite] = useState<boolean>(() => {
    if (params.initialIsFav !== undefined) {
      return params.initialIsFav === 'true';
    }
    return Boolean(
      (cachedFromNearby as any)?.isFav ||
      (cachedFromNearby as any)?.isFavorite
    );
  });

  // Keep in sync with initialIsFav param passed from GymCard / Mapview
  useEffect(() => {
    if (params.initialIsFav !== undefined) {
      setIsFavorite(params.initialIsFav === 'true');
    }
  }, [params.initialIsFav]);

  // Keep in sync with global server favorites
  useEffect(() => {
    if (favoritesData) {
      const candidates = [
        gymId,
        (cachedFromNearby as any)?.documentId,
        (cachedFromNearby as any)?.id,
        (apiData as any)?.data?.documentId,
        (apiData as any)?.data?.id,
      ].filter(Boolean);

      const isFavInServer = candidates.some((id) => favoriteIds.has(String(id)));
      setIsFavorite(isFavInServer);
    }
  }, [favoritesData, favoriteIds, gymId, cachedFromNearby, apiData]);

  // Map backend response to the shape this screen expects (NO DUMMY DATA)
  const gym = useMemo(() => {
    const raw = apiData?.data ?? apiData;
    const d = raw?.attributes ? { id: raw.id, ...raw.attributes } : raw;

    // When API data is not yet available, build gym object immediately from GymCard params / cache!
    if (!d || typeof d !== 'object') {
      if (initialPhotos.length > 0 || params.initialTitle || cachedFromNearby) {
        const sourceData = cachedFromNearby || {};
        const rawTitle =
          params.initialTitle ||
          sourceData.clubName ||
          sourceData.businessName ||
          sourceData.title ||
          '';
        const title = formatGymTitle(rawTitle);
        const address =
          params.initialAddress ||
          sourceData.address ||
          sourceData.clubAddress ||
          sourceData.location?.address ||
          '';
        const category =
          params.initialCategory ||
          sourceData.category ||
          sourceData.clubCategory ||
          '';
        const rating = params.initialRating
          ? String(params.initialRating).split('/')[0]
          : sourceData.rating
            ? String(sourceData.rating).split('/')[0]
            : '0';
        const lat = Number(params.initialLat || sourceData.latitude || sourceData.lat || 0);
        const lng = Number(params.initialLng || sourceData.longitude || sourceData.lng || 0);

        let initialAmenitiesList: AmenityItem[] = [];
        if (params.initialAmenities) {
          try {
            const parsed = JSON.parse(params.initialAmenities);
            if (Array.isArray(parsed)) {
              initialAmenitiesList = parsed.map((item: any) => {
                const name = typeof item === 'string' ? item : String(item?.name || '');
                return {
                  name,
                  icon: getAmenityIcon(name),
                  library: 'ionicons',
                };
              });
            }
          } catch { }
        } else if (Array.isArray(sourceData.amenities)) {
          initialAmenitiesList = sourceData.amenities.map((item: any) => {
            const name = typeof item === 'string' ? item : String(item?.name || '');
            return {
              name,
              icon: getAmenityIcon(name),
              library: 'ionicons',
            };
          });
        }

        const rawCachedPlans =
          (sourceData as any)?.membershipPlans ||
          (sourceData as any)?.plans ||
          [];
        const cachedMembershipPlans: ClubMembershipPlan[] =
          initialMembershipPlans.length > 0
            ? initialMembershipPlans
            : Array.isArray(rawCachedPlans)
              ? rawCachedPlans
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
                    gymContract: p.gymContractPlanRateDocumentId
                  };
                })
                .sort((a, b) => a.monthDuration - b.monthDuration)
              : [];

        return {
          id: gymId,
          clubId: sourceData.clubId || '',
          ownerName: sourceData.ownerName || '',
          logo: sourceData.logo || '',
          clubCategory: sourceData.clubCategory || '',
          title,
          category,
          services: [],
          address,
          coordinate: { latitude: lat, longitude: lng },
          branches: [],
          rating,
          totalReviews: 0,
          openHours: '',
          weekdayScheduling: null,
          holidays: Array.isArray(sourceData.holidays) ? sourceData.holidays : [],
          description: params.initialDescription || sourceData.description || '',
          amenities: initialAmenitiesList,
          exerciseZones: [],
          ratingBreakdown: [],
          reviews: [],
          images: initialPhotos.map((p) => p.url),
          photos: initialPhotos,
          documentId: sourceData.documentId || gymId,
          isFav: isFavorite,
          phoneNumber: String(sourceData.phoneNumber || sourceData.phone || ''),
          email: String(sourceData.email || ''),
          membershipPlans: cachedMembershipPlans,
          membership: (sourceData as any)?.membership,
          membershipClubName: (sourceData as any)?.membershipClubName,
          membershipClubDocumentId: (sourceData as any)?.membershipClubDocumentId,
          isAlreadyMember:
            (sourceData as any)?.membership === true ||
            Boolean((sourceData as any)?.membershipClubDocumentId) ||
            Boolean((sourceData as any)?.membershipClubName) ||
            hasActiveSubscription ||
            params.initialIsMember === 'true',
        };
      }
      return null;
    }

    // Real photos extracted from backend response
    const rawPhotos =
      d.club_photos ||
      d.clubPhotos ||
      d.photos ||
      d.images ||
      d.gallery ||
      [];
    let photos: GymPhotoItem[] = Array.isArray(rawPhotos)
      ? (rawPhotos
        .map((p: any) => {
          const url =
            p?.url ||
            p?.formats?.large?.url ||
            p?.formats?.medium?.url ||
            p?.formats?.small?.url ||
            (typeof p === 'string' ? p : null);
          if (!url) return null;
          const fullUrl = url.startsWith('http') ? url : `${getApiBaseUrl()}${url}`;
          return {
            url: fullUrl,
            imageInfo: p?.imageInfo || p?.title || p?.caption || undefined,
          };
        })
        .filter(Boolean) as GymPhotoItem[])
      : [];

    // If API returned empty photos, preserve the photos already displayed from the GymCard
    if (photos.length === 0 && initialPhotos.length > 0) {
      photos = initialPhotos;
    }

    const images: string[] = photos.map((p) => p.url);

    // Real gym logo
    const rawLogo = d.logo || d.clubLogo || d.thumbnail || d.thumbnail_photo || '';
    const logo: string =
      typeof rawLogo === 'string'
        ? rawLogo.startsWith('http') || !rawLogo
          ? rawLogo
          : `${getApiBaseUrl()}${rawLogo}`
        : rawLogo?.url
          ? (rawLogo.url.startsWith('http') ? rawLogo.url : `${getApiBaseUrl()}${rawLogo.url}`)
          : '';

    const clubId: string = String(d.clubId || d.club_id || '');
    const ownerName: string = String(d.ownerName || d.owner || d.manager || '');
    const clubCategory: string = String(d.clubCategory || d.club_category || '');

    const extractList = (val: any): string[] => {
      if (!val) return [];
      if (Array.isArray(val)) {
        return val
          .map((v) => (typeof v === 'string' ? v.trim() : String(v?.name || v?.title || '').trim()))
          .filter(Boolean);
      }
      if (typeof val === 'string') return val.split(',').map((s) => s.trim()).filter(Boolean);
      return [];
    };

    const getAmenityIcon = (name: string): string => {
      const n = name.toLowerCase();
      if (n.includes('ac') || n.includes('air')) return 'snow-outline';
      if (n.includes('wifi') || n.includes('wi-fi')) return 'wifi-outline';
      if (n.includes('park')) return 'car-outline';
      if (n.includes('train')) return 'barbell-outline';
      if (n.includes('shower') || n.includes('bath')) return 'water-outline';
      if (n.includes('yoga') || n.includes('meditat')) return 'body-outline';
      if (n.includes('box')) return 'flame-outline';
      if (n.includes('dance') || n.includes('zumba')) return 'musical-notes-outline';
      if (n.includes('pool') || n.includes('swim')) return 'water-outline';
      if (n.includes('sauna') || n.includes('steam')) return 'thermometer-outline';
      if (n.includes('lock')) return 'lock-closed-outline';
      return 'checkmark-circle-outline';
    };

    const rawServices = extractList(d.services || d.service);
    const rawCategories = extractList(d.categories || d.category);
    const rawFacilities = extractList(d.facilities || d.facility);
    const rawAmenitiesList = extractList(d.amenities);

    const rawTitle = d.clubName || d.businessName || d.gymName || d.name || d.title || '';
    const title = formatGymTitle(rawTitle);
    let category = '';
    if (rawCategories.length > 0) category = rawCategories[0];
    else if (rawServices.length > 0) category = rawServices[0];
    else if (d.clubType || d.club_type) category = d.clubType || d.club_type;
    else if (d.category) category = d.category;

    const combinedAmenityNames = Array.from(
      new Set([...rawAmenitiesList, ...rawFacilities, ...rawServices])
    );

    const amenities: AmenityItem[] = combinedAmenityNames.map((name) => ({
      name,
      icon: getAmenityIcon(name),
      library: 'ionicons',
    }));

    // Real reviews from backend only
    const rawReviews = Array.isArray(d.reviews) ? d.reviews : [];
    const reviews: ReviewItem[] = rawReviews.map((r: any, idx: number) => ({
      id: String(r?.id || r?._id || `r-${idx}`),
      name: r?.name || r?.userName || r?.user?.name || 'Member',
      avatar: r?.avatar || r?.user?.avatar || r?.user?.photo || '',
      rating: Number(r?.rating || 5),
      time: r?.time || (r?.createdAt ? new Date(r.createdAt).toLocaleDateString() : 'Recently'),
      comment: r?.comment || r?.text || r?.review || '',
    }));

    // Rating value
    let ratingVal = d.rating ?? d.avgRating;
    if (ratingVal === undefined || ratingVal === null) {
      if (reviews.length > 0) {
        const sum = reviews.reduce((acc, r) => acc + (r.rating || 0), 0);
        ratingVal = (sum / reviews.length).toFixed(1);
      } else {
        ratingVal = 0;
      }
    }

    const totalReviews = d.totalReviews || d.reviewCount || reviews.length;

    // Real rating breakdown (only if provided or derived from real reviews)
    let ratingBreakdown: RatingBreakdownItem[] = [];
    if (Array.isArray(d.ratingBreakdown) && d.ratingBreakdown.length > 0) {
      ratingBreakdown = d.ratingBreakdown;
    } else if (reviews.length > 0) {
      const counts: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
      reviews.forEach((r) => {
        const star = Math.min(5, Math.max(1, Math.round(r.rating || 5)));
        counts[star] = (counts[star] || 0) + 1;
      });
      ratingBreakdown = [5, 4, 3, 2, 1].map((star) => ({
        star,
        pct: `${Math.round(((counts[star] || 0) / reviews.length) * 100)}%`,
      }));
    }

    // Exercise zones from explicit zones or photos with imageInfo
    const exerciseZones: ExerciseZoneItem[] =
      Array.isArray(d.exerciseZones) && d.exerciseZones.length > 0
        ? d.exerciseZones
        : photos
          .filter((p) => Boolean(p.imageInfo))
          .map((p) => ({
            title: p.imageInfo!,
            image: p.url,
          }));

    const coordinate = {
      latitude: Number(d.latitude || d.lat || d.location?.latitude || d.coordinate?.latitude || 0),
      longitude: Number(d.longitude || d.lng || d.location?.longitude || d.coordinate?.longitude || 0),
    };

    const openHours =
      d.openHours ||
      d.workingHours ||
      d.timings ||
      formatWeekdayScheduling(d.weekdayScheduling) ||
      '';

    const holidays = Array.isArray(d.holidays) ? d.holidays : [];

    const rawPlans = d.membershipPlans || d.plans || [];
    let membershipPlans: ClubMembershipPlan[] =
      Array.isArray(rawPlans) && rawPlans.length > 0
        ? rawPlans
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
              gymContract: p.gymContractPlanRateDocumentId
            };
          })
          .sort((a, b) => a.monthDuration - b.monthDuration)
        : initialMembershipPlans;

    const phoneNumber: string = String(d.phoneNumber || d.phone || d.contactNumber || '');
    const email: string = String(d.email || d.contactEmail || '');

    // Backend API field: "membership": true -> user already holds an active membership.
    // "membershipClubName" -> club where user has active membership.
    // "membershipClubDocumentId" -> documentId of club where user has active membership.
    const rawData = (apiData as any)?.data ?? {};
    const membership =
      d?.membership ??
      (raw as any)?.membership ??
      (apiData as any)?.membership ??
      rawData?.membership;

    const membershipClubName: string = String(
      d?.membershipClubName ||
      d?.membership_club_name ||
      (raw as any)?.membershipClubName ||
      (apiData as any)?.membershipClubName ||
      rawData?.membershipClubName ||
      ''
    );

    const membershipClubDocumentId: string = String(
      d?.membershipClubDocumentId ||
      d?.membership_club_document_id ||
      (raw as any)?.membershipClubDocumentId ||
      (apiData as any)?.membershipClubDocumentId ||
      rawData?.membershipClubDocumentId ||
      ''
    );

    const rawTrial =
      d?.trial ||
      (raw as any)?.trial ||
      (apiData as any)?.trial ||
      rawData?.trial ||
      null;

    console.log('🧪 [GYM DETAIL RAW TRIAL EXTRACTED]:', {
      gymId: d?.documentId || d?.id || gymId,
      title,
      rawTrial,
    });

    // Gym offers free trial ONLY when trialAvailable is explicitly true.
    // When the backend returns only { clientTrialBooking: [] } without trialAvailable: true, trial is considered null.
    const isTrialConfigured = Boolean(
      rawTrial &&
      (rawTrial.trialAvailable === true || (rawTrial as any).trialAvailable === 'true')
    );
    const trial: GymTrialInfo | null = isTrialConfigured ? rawTrial : null;

    const currentDocId = String(d.documentId || d._id || d.id || gymId).toLowerCase().trim();
    const normalizeGymStr = (str?: string) =>
      String(str || '')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '');

    const currentTitleNorm = normalizeGymStr(title);
    const membershipClubNameNorm = normalizeGymStr(membershipClubName);
    const membershipClubDocIdNorm = membershipClubDocumentId.toLowerCase().trim();

    const isMemberOfThisClub = Boolean(
      (membershipClubDocIdNorm &&
        currentDocId &&
        membershipClubDocIdNorm === currentDocId) ||
      (membershipClubNameNorm &&
        currentTitleNorm &&
        membershipClubNameNorm === currentTitleNorm)
    );

    const isAlreadyMember = Boolean(
      membership === true ||
      membership === 'true' ||
      membership === 1 ||
      membership === '1' ||
      Boolean(membershipClubDocumentId) ||
      Boolean(membershipClubName) ||
      isMemberOfThisClub ||
      hasActiveSubscription ||
      d?.isMember === true ||
      d?.hasActiveMembership === true ||
      d?.hasMembership === true ||
      d?.isPurchased === true ||
      d?.membershipStatus === 'active' ||
      params.initialIsMember === 'true'
    );

    const clubOwner =
      (typeof d.club_owner === 'string' ? d.club_owner : d.club_owner?.documentId || d.club_owner?.id) ||
      (typeof d.clubOwner === 'string' ? d.clubOwner : d.clubOwner?.documentId || d.clubOwner?.id) ||
      d.club_owner_document_id ||
      d.clubOwnerDocumentId ||
      d.documentId ||
      d.id ||
      gymId;

    return {
      id: String(d.documentId || d._id || d.id || gymId),
      clubId,
      ownerName,
      logo,
      clubCategory,
      title,
      category,
      services: Array.from(new Set([...rawServices, ...rawCategories, category].filter(Boolean))),
      address: d.address || d.clubAddress || d.location?.address || '',
      coordinate,
      branches: Array.isArray(d.branches) ? d.branches : [],
      rating: typeof ratingVal === 'string' && ratingVal.includes('/') ? ratingVal.split('/')[0] : String(ratingVal),
      totalReviews,
      openHours,
      weekdayScheduling:
        d.weekdayScheduling && typeof d.weekdayScheduling === 'object'
          ? d.weekdayScheduling
          : null,
      holidays,
      description: d.description || d.about || d.bio || '',
      amenities,
      exerciseZones,
      ratingBreakdown,
      reviews,
      images,
      photos,
      documentId: String(d.documentId || d._id || d.id || gymId),
      isFav: isFavorite,
      phoneNumber,
      email,
      membershipPlans,
      membership,
      membershipClubName,
      membershipClubDocumentId,
      trial,
      isAlreadyMember,
      clubOwner,
    };
  }, [
    apiData,
    gymId,
    initialPhotos,
    initialMembershipPlans,
    params.initialTitle,
    params.initialAddress,
    params.initialCategory,
    params.initialRating,
    params.initialAmenities,
    params.initialDescription,
    params.initialLat,
    params.initialLng,
    cachedFromNearby,
    isFavorite,
    params.initialIsMember,
  ]);

  const lowestPlanPrice = useMemo(() => {
    if (!gym?.membershipPlans || gym.membershipPlans.length === 0) return 0;
    const prices = gym.membershipPlans.map((p) =>
      p.monthDuration > 1 ? Math.round(p.price / p.monthDuration) : p.price
    );
    return Math.min(...prices);
  }, [gym?.membershipPlans]);

  // ─── User Membership Status Check ──────────────────────────────────────────
  // Check if user holds an active membership for this specific gym:
  // Rule: A user is only considered an active member on this screen if they belong to THIS club.
  const isMemberOfThisClub = useMemo(() => {
    const normalizeGymStr = (str?: string) =>
      String(str || '')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '');

    const currentTitleNorm = normalizeGymStr(gym?.title || params.initialTitle);
    const currentDocId = String(gym?.documentId || gym?.id || gymId || '').toLowerCase().trim();

    if (!currentTitleNorm && !currentDocId) return false;

    // 1. Direct API relation by documentId (strict equality)
    const clubDocIdFromApi = String(
      gym?.membershipClubDocumentId ||
      (apiData as any)?.membershipClubDocumentId ||
      (apiData as any)?.data?.membershipClubDocumentId ||
      ''
    ).toLowerCase().trim();
    if (clubDocIdFromApi && currentDocId && clubDocIdFromApi === currentDocId) {
      return true;
    }

    // 2. Direct API relation by club name (strict equality)
    const clubNameFromApi = normalizeGymStr(
      gym?.membershipClubName || (apiData as any)?.membershipClubName || (apiData as any)?.data?.membershipClubName || ''
    );
    if (clubNameFromApi && currentTitleNorm && clubNameFromApi === currentTitleNorm) {
      return true;
    }

    // 3. Subscriptions query from /api/client-details/me/subscriptions
    const subscriptions = Array.isArray((subscriptionsData as any)?.data)
      ? (subscriptionsData as any).data
      : Array.isArray(subscriptionsData)
        ? subscriptionsData
        : [];

    return subscriptions.some((s: any) => {
      const status = (s.membershipStatus || '').toLowerCase();
      if (status !== 'active' && status !== 'paused') return false;

      // Must strictly match THIS gym's title
      const sClubName = normalizeGymStr(
        s.clubName || s.gymName || s.club?.clubName || s.clubOwner?.clubName || ''
      );
      if (sClubName && currentTitleNorm && sClubName === currentTitleNorm) {
        return true;
      }

      // Or strictly match THIS gym's document ID
      const sDocId = String(
        s.clubDocumentId ||
        s.clubOwnerDocumentId ||
        s.club_owner?.documentId ||
        s.clubOwner?.documentId ||
        s.club?.documentId ||
        s.club_owner?.id ||
        s.clubOwner?.id ||
        s.club?.id ||
        s.gymId ||
        (typeof s.club_owner === 'string' ? s.club_owner : '') ||
        (typeof s.clubOwner === 'string' ? s.clubOwner : '') ||
        ''
      ).toLowerCase().trim();
      if (sDocId && currentDocId && sDocId === currentDocId) {
        return true;
      }

      return false;
    });
  }, [
    gym?.title,
    gym?.documentId,
    gym?.id,
    params.initialTitle,
    gymId,
    gym?.membershipClubName,
    gym?.membershipClubDocumentId,
    apiData,
    subscriptionsData,
  ]);

  // A user is already a member if they hold any active subscription or API reports active membership
  const isAlreadyMember = Boolean(
    hasActiveSubscription ||
    isMemberOfThisClub ||
    gym?.isAlreadyMember ||
    gym?.membership === true ||
    gym?.membership === 'true' ||
    gym?.membership === 1 ||
    gym?.membership === '1' ||
    (apiData as any)?.membership === true ||
    (apiData as any)?.membership === 'true' ||
    (apiData as any)?.data?.membership === true ||
    (apiData as any)?.data?.membership === 'true' ||
    Boolean(gym?.membershipClubName) ||
    Boolean((apiData as any)?.membershipClubName) ||
    Boolean((apiData as any)?.data?.membershipClubName) ||
    Boolean(gym?.membershipClubDocumentId) ||
    Boolean((apiData as any)?.membershipClubDocumentId) ||
    Boolean((apiData as any)?.data?.membershipClubDocumentId) ||
    params.initialIsMember === 'true'
  );

  // Resolve user's active/paused subscription details (clubName, plan, dates)
  const activeSubscription = useMemo<ActiveMembershipInfo | null>(() => {
    const rawList = Array.isArray((subscriptionsData as any)?.data)
      ? (subscriptionsData as any).data
      : Array.isArray(subscriptionsData)
        ? subscriptionsData
        : [];

    const normalizeGymStr = (str?: string) =>
      String(str || '')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '');

    const currentTitleNorm = normalizeGymStr(gym?.title || params.initialTitle);
    const currentDocId = String(gym?.documentId || gym?.id || gymId || '').toLowerCase().trim();

    // 1. First priority: Subscription strictly matching THIS gym
    const matchThisGym = rawList.find((s: any) => {
      const status = (s.membershipStatus || '').toLowerCase();
      if (status !== 'active' && status !== 'paused') return false;

      const sClubName = normalizeGymStr(
        s.clubName || s.gymName || s.club?.clubName || s.clubOwner?.clubName || ''
      );
      if (sClubName && currentTitleNorm && sClubName === currentTitleNorm) {
        return true;
      }

      const sDocId = String(
        s.clubDocumentId ||
        s.clubOwnerDocumentId ||
        s.club_owner?.documentId ||
        s.clubOwner?.documentId ||
        s.club?.documentId ||
        s.club_owner?.id ||
        s.clubOwner?.id ||
        s.club?.id ||
        s.gymId ||
        (typeof s.club_owner === 'string' ? s.club_owner : '') ||
        (typeof s.clubOwner === 'string' ? s.clubOwner : '') ||
        ''
      ).toLowerCase().trim();
      if (sDocId && currentDocId && sDocId === currentDocId) {
        return true;
      }

      return false;
    });

    if (matchThisGym) return matchThisGym;

    // 2. Second priority: Any active/paused subscription the user holds on FitFob
    const anyActive = rawList.find(
      (s: any) =>
        (s.membershipStatus || '').toLowerCase() === 'active' ||
        (s.membershipStatus || '').toLowerCase() === 'paused'
    );
    if (anyActive) return anyActive;

    // 3. Fallback from API membershipClubName if subscription query hasn't resolved yet
    const apiClub = gym?.membershipClubName || (apiData as any)?.membershipClubName || (apiData as any)?.data?.membershipClubName;
    if (apiClub || isMemberOfThisClub) {
      return {
        clubName: apiClub || gym?.title,
        membershipStatus: 'active',
      };
    }

    return null;
  }, [
    subscriptionsData,
    gym?.title,
    params.initialTitle,
    gym?.documentId,
    gym?.id,
    gymId,
    gym?.membershipClubName,
    apiData,
    isMemberOfThisClub,
  ]);

  useEffect(() => {
    const rawTrialData = (apiData as any)?.data?.trial ?? (apiData as any)?.trial;
    console.log('═══════════════════════════════════════════════════════════════');
    console.log('🧪 [FREE TRIAL RAW DATA IN GYM DETAIL]:');
    console.log('Gym ID:', gymId || gym?.id);
    console.log('Gym Title:', gym?.title);
    console.log('Raw Trial Object:', rawTrialData);
    try {
      console.log('Raw Trial JSON:\n', JSON.stringify(rawTrialData, null, 2));
    } catch {
      console.log('Raw Trial JSON could not be formatted');
    }
    console.log('gym.trial in UI state:', gym?.trial);
    console.log('═══════════════════════════════════════════════════════════════');
  }, [apiData, gym?.trial, gymId, gym?.title]);

  useEffect(() => {
    console.log('🔍 [GYM MEMBERSHIP & TRIAL STATUS]:', {
      gymId: gym?.id,
      title: gym?.title,
      membershipField: gym?.membership ?? (apiData as any)?.membership,
      membershipClubName: gym?.membershipClubName,
      membershipClubDocumentId: gym?.membershipClubDocumentId,
      isAlreadyMember,
      isMemberOfThisClub,
      hasActiveSubscription,
      trialAvailable: gym?.trial?.trialAvailable,
      trialDescription: gym?.trial?.description,
      clientTrialBookingCount: gym?.trial?.clientTrialBooking?.length ?? 0,
    });
  }, [
    gym?.id,
    gym?.title,
    gym?.membership,
    gym?.membershipClubName,
    gym?.membershipClubDocumentId,
    gym?.trial,
    apiData,
    isAlreadyMember,
    isMemberOfThisClub,
    hasActiveSubscription,
  ]);
  // ──────────────────────────────────────────────────────────────────────────

  const { width: screenWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [activeImageIndex, setActiveImageIndex] = useState(0);

  // Exercise Zones Photo Lightbox Modal Visibility (controls sticky bottom bar)
  const [isZoneViewerOpen, setIsZoneViewerOpen] = useState<boolean>(false);

  const handleToggleFavorite = async () => {
    const raw = apiData?.data ?? apiData;
    const d = raw?.attributes ? { id: raw.id, ...raw.attributes } : raw;
    const targetDocId =
      d?.documentId ||
      raw?.documentId ||
      (cachedFromNearby as any)?.documentId ||
      (gym as any)?.documentId ||
      gymId;

    const currentFav = isFavorite;
    const nextFav = !currentFav;
    setIsFavorite(nextFav);

    if (targetDocId) {
      try {
        await toggleFavApi(String(targetDocId), currentFav);
      } catch (err) {
        setIsFavorite(currentFav); // Revert on failure
        console.error("Error Fav", err)
      }
    }
  };
  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [selectedBranch, setSelectedBranch] = useState<GymBranchItem | null>(null);
  const mapInteractionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const currentIndexRef = useRef(0);
  const scrollY = useRef(new Animated.Value(0)).current;
  const heroScrollX = useRef(new Animated.Value(0)).current;
  const isHeroInteracting = useRef(false);
  const heroInteractionTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const HERO_HEIGHT = 330;

  useEffect(() => {
    setSelectedBranch(null);
  }, [gymId]);

  // Fetch user GPS location to show on the map and display nearby area gyms
  useEffect(() => {
    let isMounted = true;
    (async () => {
      try {
        const { status } = await Location.getForegroundPermissionsAsync();
        if (status === 'granted') {
          const loc = await Location.getLastKnownPositionAsync();
          if (loc && isMounted) {
            setUserLocation({
              latitude: loc.coords.latitude,
              longitude: loc.coords.longitude,
            });
          }
          Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })
            .then((fresh) => {
              if (fresh && isMounted) {
                setUserLocation({
                  latitude: fresh.coords.latitude,
                  longitude: fresh.coords.longitude,
                });
              }
            })
            .catch(() => { });
        }
      } catch (e: any) {
        // ignore location error
        console.error("Location Error", e)
      }
    })();
    return () => {
      isMounted = false;
      if (mapInteractionTimerRef.current) {
        clearTimeout(mapInteractionTimerRef.current);
      }
    };
  }, []);


  const slides: GymPhotoItem[] =
    gym?.photos && gym.photos.length > 1
      ? [...gym.photos, gym.photos[0]]
      : gym?.photos || [];

  // Pull-down elastic zoom effect
  const heroScale = scrollY.interpolate({
    inputRange: [-HERO_HEIGHT, 0],
    outputRange: [2, 1],
    extrapolateRight: 'clamp',
  });

  // Header background fade-in when sheet reaches the top
  const headerBackgroundOpacity = scrollY.interpolate({
    inputRange: [HERO_HEIGHT - 130, HERO_HEIGHT - 60],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  // Header title fade-in
  const headerTitleOpacity = scrollY.interpolate({
    inputRange: [HERO_HEIGHT - 90, HERO_HEIGHT - 40],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  // Auto-scroll hero carousel with smooth pacing and pause-on-interaction
  useEffect(() => {
    if (!screenWidth || !gym?.photos || gym.photos.length <= 1) return;

    const interval = setInterval(() => {
      if (isHeroInteracting.current) return;

      const nextIndex = currentIndexRef.current + 1;
      currentIndexRef.current = nextIndex;

      scrollRef.current?.scrollTo({
        x: nextIndex * screenWidth,
        animated: true,
      });

      setActiveImageIndex(nextIndex % gym.photos.length);
    }, 4800);

    return () => clearInterval(interval);
  }, [screenWidth, gym?.photos]);

  // Review Carousel State & Infinite Circular Auto-Scroll
  const reviewScrollRef = useRef<ScrollViewInstance>(null);
  const reviewIndexRef = useRef(0);
  const [activeReviewIndex, setActiveReviewIndex] = useState(0);
  const reviewScrollX = useRef(new Animated.Value(0)).current;
  const isReviewInteracting = useRef(false);
  const reviewInteractionTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const reviewCardWidth = screenWidth * 0.74;
  const reviewCardGap = 16;
  const reviewCardStep = reviewCardWidth + reviewCardGap;
  const sideInset = (screenWidth - reviewCardWidth) / 2;

  const reviewCount = gym?.reviews?.length || 0;
  const reviewSlides = useMemo(() => {
    if (!gym?.reviews || gym.reviews.length === 0) return [];
    const repeatCount = gym.reviews.length > 1 ? 5 : 1;
    return Array.from({ length: repeatCount }, () => gym.reviews).flat();
  }, [gym?.reviews]);

  useEffect(() => {
    if (!reviewCardWidth || reviewCount <= 1) return;

    const interval = setInterval(() => {
      if (isReviewInteracting.current) return;

      reviewIndexRef.current += 1;
      const currentPos = reviewIndexRef.current;

      reviewScrollRef.current?.scrollTo({
        x: currentPos * reviewCardStep,
        animated: true,
      });

      setActiveReviewIndex(currentPos % reviewCount);

      if (currentPos >= reviewCount * 4) {
        setTimeout(() => {
          const resetPos = currentPos - reviewCount * 2;
          reviewIndexRef.current = resetPos;
          reviewScrollRef.current?.scrollTo({
            x: resetPos * reviewCardStep,
            animated: false,
          });
        }, 750);
      }
    }, 4800);

    return () => {
      clearInterval(interval);
      if (reviewInteractionTimeout.current) clearTimeout(reviewInteractionTimeout.current);
    };
  }, [reviewCount, reviewCardStep, reviewCardWidth]);

  const handleGetDirections = (targetBranch?: GymBranchItem) => {
    if (!gym) return;
    const branchToUse = targetBranch || selectedBranch;
    const lat = branchToUse ? branchToUse.coordinate.latitude : gym.coordinate?.latitude || 30.7046;
    const lng = branchToUse ? branchToUse.coordinate.longitude : gym.coordinate?.longitude || 76.7179;
    const branchName = branchToUse ? branchToUse.name : gym.title;
    const encodedName = encodeURIComponent(branchName);

    const googleMapsAppUrl = Platform.select({
      ios: `comgooglemaps://?daddr=${lat},${lng}&directionsmode=driving`,
      android: `google.navigation:q=${lat},${lng}&mode=d`,
    });

    const nativeMapScheme = Platform.select({
      ios: `maps://app?daddr=${lat},${lng}&q=${encodedName}`,
      android: `geo:${lat},${lng}?q=${lat},${lng}(${encodedName})`,
    });

    const webGoogleMapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&destination_place_id=&travelmode=driving`;

    (async () => {
      try {
        if (googleMapsAppUrl && (await Linking.canOpenURL(googleMapsAppUrl))) {
          await Linking.openURL(googleMapsAppUrl);
          return;
        }
      } catch {}

      try {
        if (nativeMapScheme && (await Linking.canOpenURL(nativeMapScheme))) {
          await Linking.openURL(nativeMapScheme);
          return;
        }
      } catch { }

      Linking.openURL(webGoogleMapsUrl).catch(() => {
        Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`);
      });
    })();
  };

  const isGymLoading = (isDetailLoading || isPending) && !gym;

  if (isGymLoading) {
    return <GymDetailSkeletonScreen onBack={() => router.back()} />;
  }

  if (!gym) {
    return (
      <SafeAreaView className="flex-1 bg-white items-center justify-center px-6">
        <Ionicons name="barbell-outline" size={64} color="#94A3B8" />
        <Text className="mt-4 font-bold text-xl text-slate-800">Gym Not Found</Text>
        <Text className="mt-1 text-center font-medium text-sm text-slate-400">
          The fitness club details could not be loaded or this gym does not exist.
        </Text>
        <TouchableOpacity
          onPress={() => router.back()}
          className="mt-6 rounded-2xl bg-[#E23744] px-6 py-3.5">
          <Text className="font-bold text-sm text-white">Go Back</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <View className="flex-1 bg-white">
      {/* 1. Sticky Floating Top Navigation Header */}
      <View className="absolute left-0 right-0 top-0 z-50">
        <Animated.View
          style={{ opacity: headerBackgroundOpacity }}
          className="absolute inset-0 border-b border-slate-100 bg-white shadow-xs"
        />

        <SafeAreaView
          edges={['top']}
          className="flex-row items-center justify-between px-4 pb-2.5 pt-2">
          {/* Back Button */}
          <TouchableOpacity
            onPress={() => router.back()}
            activeOpacity={0.8}
            className="h-10 w-10 items-center justify-center overflow-hidden rounded-full">
            <Animated.View
              style={{
                opacity: headerBackgroundOpacity.interpolate({
                  inputRange: [0, 1],
                  outputRange: [1, 0],
                }),
                backgroundColor: 'rgba(0, 0, 0, 0.32)',
                borderRadius: 39,
              }}
              className="absolute inset-0"
            />
            <Animated.View
              style={{ opacity: headerBackgroundOpacity }}
              className="absolute inset-0 rounded-full border border-slate-200 bg-slate-100"
            />

            <Animated.View
              style={{
                opacity: headerBackgroundOpacity.interpolate({
                  inputRange: [0, 1],
                  outputRange: [1, 0],
                }),
              }}
              className="absolute items-center justify-center">
              <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
            </Animated.View>
            <Animated.View
              style={{ opacity: headerBackgroundOpacity }}
              className="absolute items-center justify-center">
              <Ionicons name="chevron-back" size={22} color="#1E293B" />
            </Animated.View>
          </TouchableOpacity>

          {/* Center Gym Title & Mini Logo */}
          <Animated.View
            style={{ opacity: headerTitleOpacity }}
            className="mx-3 flex-1 flex-row items-center justify-center gap-2">
            {Boolean(gym.logo) && (
              <Image
                source={{ uri: gym.logo }}
                className="h-6 w-6 rounded-full border border-slate-200 bg-white"
                resizeMode="cover"
              />
            )}
            <Text numberOfLines={1} className="font-bold text-base text-slate-900">
              {gym.title}
            </Text>
          </Animated.View>

          {/* Right Action Icons (Favorite & Verified Badge) */}
          <View className="flex-row items-center space-x-2.5">
            <TouchableOpacity
              onPress={handleToggleFavorite}
              disabled={isTogglingFav}
              activeOpacity={0.8}
              className="h-10 w-10 items-center justify-center overflow-hidden rounded-full">
              <Animated.View
                style={{
                  opacity: headerBackgroundOpacity.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1, 0],
                  }),
                  backgroundColor: 'rgba(0, 0, 0, 0.32)',
                  borderRadius: 39,
                }}
                className="absolute inset-0"
              />
              <Animated.View
                style={{ opacity: headerBackgroundOpacity }}
                className="absolute inset-0 rounded-full border border-slate-200 bg-slate-100"
              />

              <Animated.View
                style={{
                  opacity: headerBackgroundOpacity.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1, 0],
                  }),
                }}
                className="absolute items-center justify-center">
                <Ionicons
                  name={isFavorite ? 'heart' : 'heart-outline'}
                  size={20}
                  color={isFavorite ? '#E23744' : '#FFFFFF'}
                />
              </Animated.View>

              <Animated.View
                style={{ opacity: headerBackgroundOpacity }}
                className="absolute items-center justify-center">
                <Ionicons
                  name={isFavorite ? 'heart' : 'heart-outline'}
                  size={20}
                  color="#E23744"
                />
              </Animated.View>
            </TouchableOpacity>

            <View className="ml-2.5 h-10 w-10 items-center justify-center overflow-hidden rounded-full">
              <Animated.View
                style={{
                  opacity: headerBackgroundOpacity.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1, 0],
                  }),
                  backgroundColor: 'rgba(0, 0, 0, 0.32)',
                  borderRadius: 39,
                }}
                className="absolute inset-0"
              />
              <Animated.View
                style={{ opacity: headerBackgroundOpacity }}
                className="absolute inset-0 rounded-full border border-slate-200 bg-slate-100"
              />

              <Animated.View
                style={{
                  opacity: headerBackgroundOpacity.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1, 0],
                  }),
                }}
                className="absolute items-center justify-center">
                <Svg width={20} height={20} viewBox="0 0 20 20" fill="none">
                  <Path
                    d="M19.1712 9.99989L17.1379 7.68322L17.4212 4.61655L14.4129 3.93322L12.8379 1.28322L10.0046 2.49989L7.17123 1.28322L5.59622 3.93322L2.58789 4.60822L2.87122 7.67489L0.837891 9.99989L2.87122 12.3166L2.58789 15.3916L5.59622 16.0749L7.17123 18.7249L10.0046 17.4999L12.8379 18.7166L14.4129 16.0666L17.4212 15.3832L17.1379 12.3166L19.1712 9.99989ZM8.33789 14.1666L5.00456 10.8332L6.17956 9.65822L8.33789 11.8082L13.8296 6.31655L15.0046 7.49989L8.33789 14.1666Z"
                    fill="white"
                  />
                </Svg>
              </Animated.View>

              <Animated.View
                style={{ opacity: headerBackgroundOpacity }}
                className="absolute items-center justify-center">
                <Svg width={20} height={20} viewBox="0 0 20 20" fill="none">
                  <Path
                    d="M19.1712 9.99989L17.1379 7.68322L17.4212 4.61655L14.4129 3.93322L12.8379 1.28322L10.0046 2.49989L7.17123 1.28322L5.59622 3.93322L2.58789 4.60822L2.87122 7.67489L0.837891 9.99989L2.87122 12.3166L2.58789 15.3916L5.59622 16.0749L7.17123 18.7249L10.0046 17.4999L12.8379 18.7166L14.4129 16.0666L17.4212 15.3832L17.1379 12.3166L19.1712 9.99989ZM8.33789 14.1666L5.00456 10.8332L6.17956 9.65822L8.33789 11.8082L13.8296 6.31655L15.0046 7.49989L8.33789 14.1666Z"
                    fill="#E23744"
                  />
                </Svg>
              </Animated.View>
            </View>
          </View>
        </SafeAreaView>
      </View>

      {/* 2. Scrollable Bottom Sheet Content */}
      <Animated.ScrollView
        scrollEnabled={true}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: true }
        )}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom + 90, 100) }}
        className="flex-1">
        {/* 1. Hero Image Carousel */}
        <Animated.View
          style={{
            height: HERO_HEIGHT,
            transform: [{ scale: heroScale }],
          }}
          className="relative w-full bg-transparent">
          {gym.photos.length > 0 ? (
            <>
              <Animated.ScrollView
                ref={scrollRef as any}
                horizontal
                pagingEnabled
                decelerationRate="fast"
                nestedScrollEnabled={true}
                showsHorizontalScrollIndicator={false}
                onScroll={Animated.event(
                  [{ nativeEvent: { contentOffset: { x: heroScrollX } } }],
                  { useNativeDriver: false }
                )}
                scrollEventThrottle={16}
                onScrollBeginDrag={() => {
                  isHeroInteracting.current = true;
                  if (heroInteractionTimeout.current) clearTimeout(heroInteractionTimeout.current);
                }}
                onScrollEndDrag={() => {
                  if (heroInteractionTimeout.current) clearTimeout(heroInteractionTimeout.current);
                  heroInteractionTimeout.current = setTimeout(() => {
                    isHeroInteracting.current = false;
                  }, 3000);
                }}
                onMomentumScrollEnd={(e) => {
                  let idx = Math.round(e.nativeEvent.contentOffset.x / screenWidth);
                  if (idx >= gym.photos.length) {
                    scrollRef.current?.scrollTo({ x: 0, animated: false });
                    idx = 0;
                  }
                  currentIndexRef.current = idx;
                  setActiveImageIndex(idx);
                  if (heroInteractionTimeout.current) clearTimeout(heroInteractionTimeout.current);
                  heroInteractionTimeout.current = setTimeout(() => {
                    isHeroInteracting.current = false;
                  }, 3000);
                }}>
                {slides.map((photo, idx) => (
                  <View
                    key={idx}
                    style={{ width: screenWidth, height: HERO_HEIGHT }}
                    className="relative overflow-hidden">
                    <ExpoImage
                      source={{ uri: photo.url }}
                      style={{ width: screenWidth, height: HERO_HEIGHT }}
                      contentFit="cover"
                      transition={400}
                    />

                    {/* Image Info Tag / Badge on the active photo */}
                    {Boolean(photo.imageInfo) && (
                      <View
                        style={{
                          position: 'absolute',
                          bottom: 48,
                          right: 16,
                          backgroundColor: 'rgba(15, 23, 42, 0.78)',
                          borderRadius: 20,
                          paddingHorizontal: 12,
                          paddingVertical: 6,
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 6,
                          borderWidth: 1,
                          borderColor: 'rgba(255, 255, 255, 0.25)',
                          maxWidth: screenWidth * 0.65,
                        }}>
                        <Ionicons name="camera-outline" size={13} color="#FFFFFF" />
                        <Text
                          numberOfLines={1}
                          style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '600' }}>
                          {photo.imageInfo}
                        </Text>
                      </View>
                    )}
                  </View>
                ))}
              </Animated.ScrollView>

              {/* Slide Indicators on the bottom left with dynamic morph animation */}
              {gym.photos.length > 1 && (
                <View className="absolute bottom-12 left-5 flex-row items-center">
                  {gym.photos.length <= 6 ? (
                    gym.photos.map((_, idx) => {
                      const inputRange = [
                        (idx - 1) * screenWidth,
                        idx * screenWidth,
                        (idx + 1) * screenWidth,
                      ];

                      const dotWidth = heroScrollX.interpolate({
                        inputRange,
                        outputRange: [6, 24, 6],
                        extrapolate: 'clamp',
                      });

                      const dotOpacity = heroScrollX.interpolate({
                        inputRange,
                        outputRange: [0.55, 1, 0.55],
                        extrapolate: 'clamp',
                      });

                      return (
                        <Animated.View
                          key={idx}
                          style={{
                            width: dotWidth,
                            opacity: dotOpacity,
                            marginRight: idx === gym.photos.length - 1 ? 0 : 6,
                            backgroundColor: idx === activeImageIndex ? '#E23744' : '#FFFFFF',
                          }}
                          className="h-1.5 rounded-full"
                        />
                      );
                    })
                  ) : (
                    <View
                      style={{
                        backgroundColor: 'rgba(15, 23, 42, 0.75)',
                        borderColor: 'rgba(255, 255, 255, 0.25)',
                      }}
                      className="flex-row items-center gap-1.5 rounded-full border px-2.5 py-1">
                      <Ionicons name="images-outline" size={12} color="#FFFFFF" />
                      <Text className="text-[11px] font-bold text-white">
                        {activeImageIndex + 1}/{gym.photos.length}
                      </Text>
                    </View>
                  )}
                </View>
              )}
            </>
          ) : (
            <View className="h-full w-full items-center justify-center bg-slate-800">
              <Ionicons name="barbell-outline" size={56} color="#64748B" />
              <Text className="mt-2 text-xs font-semibold text-slate-400">FitFob Partner Gym</Text>
            </View>
          )}
        </Animated.View>

        {/* 2. Curved Bottom Sheet Card */}
        <View
          style={Platform.select({
            ios: {
              shadowColor: '#000',
              shadowOffset: { width: 0, height: -4 },
              shadowOpacity: 0.08,
              shadowRadius: 12,
            },
            android: {
              borderTopWidth: 1,
              borderTopColor: '#F3F4F6',
            },
          })}
          className="-mt-9 min-h-screen rounded-t-[36px] bg-white px-5 pb-32 pt-3">
          {/* Bottom Sheet Pull Handle */}
          <View pointerEvents="none" className="mb-3 mt-1 items-center">
            <View className="h-1.5 w-12 rounded-full bg-slate-300" />
          </View>

          {/* Gym Header: Logo, Badges, Title, Owner, Address & Chat Button */}
          <View className="flex-row items-start justify-between">
            <View className="mr-3 flex-1">
              {/* Badges: Category, Club Category */}
              <View className="mb-2 flex-row flex-wrap items-center gap-1.5">
                {Boolean(gym.clubCategory) && (
                  <View className="flex-row items-center gap-1 rounded-full bg-amber-500/10 px-2.5 py-0.5 border border-amber-500/20">
                    <Ionicons name="sparkles" size={11} color="#D97706" />
                    <Text className="text-[11px] font-bold text-amber-700">
                      {gym.clubCategory}
                    </Text>
                  </View>
                )}
                {Boolean(gym.category) && gym.category !== gym.clubCategory && (
                  <View className="rounded-full bg-[#FFEAEF] px-2.5 py-0.5">
                    <Text className="text-[11px] font-bold text-[#E23744]">
                      {gym.category}
                    </Text>
                  </View>
                )}
                {isDetailFetching && !gym.clubCategory && !gym.category && (
                  <GymDetailSkeletonBox style={{ height: 20, width: 68, borderRadius: 10 }} />
                )}
              </View>

              {/* Title with Logo */}
              <View className="flex-row items-center gap-3">
                {Boolean(gym.logo) && (
                  <Image
                    source={{ uri: gym.logo }}
                    className="h-14 w-14 rounded-2xl border border-slate-200 bg-white"
                    resizeMode="cover"
                  />
                )}
                <View className="flex-1">
                  <Text className="font-bold text-2xl text-slate-900 leading-tight">
                    {gym.title}
                  </Text>
                  {Boolean(gym.ownerName) ? (
                    <View className="mt-1 flex-row items-center gap-1">
                      <Ionicons name="person-outline" size={12} color="#64748B" />
                      <Text className="text-xs font-medium text-slate-500">
                        Owner: <Text className="font-semibold text-slate-700">{gym.ownerName}</Text>
                      </Text>
                    </View>
                  ) : isDetailFetching ? (
                    <View className="mt-1.5">
                      <GymDetailSkeletonBox style={{ height: 12, width: 95, borderRadius: 4 }} />
                    </View>
                  ) : null}
                </View>
              </View>

            </View>

            {/* Red Circular Chat Button */}
            <TouchableOpacity
              onPress={() => router.push('/support/help-support' as any)}
              activeOpacity={0.85}
              className="h-12 w-12 items-center justify-center rounded-full bg-[#FFEAEF] shadow-xs">
              <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
                <Path
                  d="M4 18H6V22.081L11.101 18H16C17.103 18 18 17.103 18 16V8C18 6.897 17.103 6 16 6H4C2.897 6 2 6.897 2 8V16C2 17.103 2.897 18 4 18Z"
                  fill="#E23744"
                />
                <Path
                  d="M20 2H8C6.897 2 6 2.897 6 4H18C19.103 4 20 4.897 20 6V14C21.103 14 22 13.103 22 12V4C22 2.897 21.103 2 20 2Z"
                  fill="#E23744"
                />
              </Svg>
            </TouchableOpacity>
          </View>

          {/* Highlighted Address Card with Get Direction Button */}
          {Boolean(gym.address) && (
            <View className="mt-3.5 flex-row items-center justify-between rounded-2xl border border-slate-200/90 bg-slate-50 p-3 shadow-xs">
              <TouchableOpacity
                onPress={() => handleGetDirections()}
                activeOpacity={0.7}
                className="mr-2.5 flex-1 flex-row items-center gap-2.5">
                <View className="h-9 w-9 items-center justify-center rounded-xl bg-red-500/10">
                  <Ionicons name="location" size={18} color="#E23744" />
                </View>
                <View className="flex-1">
                  <Text className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Location
                  </Text>
                  <Text numberOfLines={2} className="font-semibold text-xs text-slate-800 leading-4">
                    {gym.address}
                  </Text>
                </View>
              </TouchableOpacity>

              {/* Get Direction Button */}
              <TouchableOpacity
                onPress={() => handleGetDirections()}
                activeOpacity={0.8}
                className="flex-row items-center gap-1.5 rounded-xl bg-[#E23744] px-3 py-2 shadow-xs">
                <Ionicons name="navigate" size={13} color="#FFFFFF" />
                <Text className="font-bold text-xs text-white">Get Direction</Text>
              </TouchableOpacity>
            </View>
          )}



          {/* Description Paragraph (Only if real description provided, skeleton while loading) */}
          {Boolean(gym.description) ? (
            <Text className="mt-4 font-sans text-xs leading-5 text-slate-600">
              {gym.description}
            </Text>
          ) : isDetailFetching ? (
            <View className="mt-4">
              <GymDetailSkeletonBox style={{ height: 12, width: '100%', borderRadius: 4, marginBottom: 8 }} />
              <GymDetailSkeletonBox style={{ height: 12, width: '92%', borderRadius: 4, marginBottom: 8 }} />
              <GymDetailSkeletonBox style={{ height: 12, width: '70%', borderRadius: 4 }} />
            </View>
          ) : null}

          {/* 3. Where you'll exercise */}
          <GymWhereYouExercise
            exerciseZones={gym.exerciseZones}
            gymTitle={gym.title}
            isDetailFetching={isDetailFetching}
            onViewerStateChange={(isOpen) => setIsZoneViewerOpen(isOpen)}
          />

          {/* Free Trial Section (Try Before You Buy - Only if gym offers trials) */}
          {Boolean(
            gym.trial &&
            (gym.trial.trialAvailable === true || (gym.trial as any).trialAvailable === 'true')
          ) && (
            <GymFreeTrialSection
              gymName={gym.title || 'Gym'}
              gymAddress={gym.address}
              gymCity={params.initialCity}
              gymId={gym.id}
              clubOwner={gym.clubOwner || gym.documentId || gym.id}
              trial={gym.trial}
              isMemberOfThisClub={isMemberOfThisClub}
            />
          )}

          {/* 4. Key Features / Amenities */}
          <GymKeyFeaturesSection
            amenities={gym.amenities}
            isDetailFetching={isDetailFetching}
          />

          {/* 5. Official Membership Plans */}
          <GymMembershipPlansSection
            membershipPlans={gym.membershipPlans}
            isAlreadyMember={isAlreadyMember}
            hasPendingApproval={hasPendingApproval}
            pendingGymName={pendingApproval?.gymName}
            membershipClubName={gym.membershipClubName}
            membershipClubDocumentId={gym.membershipClubDocumentId}
            gymTitle={gym.title}
            gymId={gym.id}
            isDetailFetching={isDetailFetching}
            activeSubscription={activeSubscription}
            isMemberOfThisClub={isMemberOfThisClub}
          />

          {/* 6. Open Hours (Only if timings provided, skeleton while loading) */}
          {(() => {
            const weeklyScheduleRows = buildWeeklyScheduleRows((gym as any).weekdayScheduling);
            const hasWeeklySchedule = weeklyScheduleRows.length > 0;
            if (hasWeeklySchedule || Boolean(gym.openHours)) {
              const todayKey = [
                'sunday',
                'monday',
                'tuesday',
                'wednesday',
                'thursday',
                'friday',
                'saturday',
              ][new Date().getDay()];

              return (
                <View className="mt-6">
                  <Text className="font-bold text-base text-slate-900">Open Hours</Text>

                  {hasWeeklySchedule ? (
                    <View className="mt-2.5 rounded-2xl border border-slate-100 bg-slate-50/90 px-4 py-3">
                      {weeklyScheduleRows.map((row, index) => {
                        const isToday = row.key === todayKey;
                        return (
                          <View
                            key={row.key}
                            className={`flex-row items-start justify-between py-2 ${
                              index < weeklyScheduleRows.length - 1
                                ? 'border-b border-slate-200/70'
                                : ''
                            }`}>
                            <View className="mr-3 flex-row items-center gap-1.5">
                              <Text
                                className={`text-xs ${
                                  isToday
                                    ? 'font-bold text-slate-900'
                                    : 'font-semibold text-slate-600'
                                }`}>
                                {row.label}
                              </Text>
                              {isToday && (
                                <View className="rounded-full bg-[#FFEAEF] px-1.5 py-0.5">
                                  <Text className="font-bold text-[9px] text-[#E23744]">
                                    Today
                                  </Text>
                                </View>
                              )}
                            </View>

                            {row.isClosed ? (
                              <View className="rounded-full bg-rose-50 px-2.5 py-0.5 border border-rose-100">
                                <Text className="font-semibold text-[11px] text-[#E23744]">
                                  Closed
                                </Text>
                              </View>
                            ) : (
                              <Text
                                className={`flex-1 text-right text-xs leading-4 ${
                                  isToday
                                    ? 'font-bold text-slate-900'
                                    : 'font-semibold text-slate-700'
                                }`}>
                                {row.timing}
                              </Text>
                            )}
                          </View>
                        );
                      })}
                    </View>
                  ) : (
                    <View className="mt-2.5 flex-row items-center gap-2.5 rounded-2xl border border-slate-100 bg-slate-50/90 px-4 py-3.5">
                      <Ionicons name="time-outline" size={19} color="#64748B" />
                      <Text className="flex-1 font-semibold text-xs text-slate-700">
                        {gym.openHours}
                      </Text>
                    </View>
                  )}

                  {/* Holidays list if any */}
                  {gym.holidays.length > 0 && (
                    <View className="mt-2.5 space-y-2">
                      {gym.holidays.map((h: any, i: number) => (
                        <View
                          key={i}
                          className="flex-row items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2">
                          <Ionicons name="calendar-outline" size={14} color="#D97706" />
                          <Text className="text-xs font-semibold text-amber-800">
                            Holiday: {h.title} ({h.startDate}) -{' '}
                            {h.closureType === 'full_day' ? 'Closed All Day' : 'Special Hours'}
                          </Text>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              );
            }

            if (isDetailFetching) {
              return (
                <View className="mt-6">
                  <GymDetailSkeletonBox style={{ height: 18, width: 100, borderRadius: 4, marginBottom: 12 }} />
                  <View className="flex-row items-center gap-2.5 rounded-2xl border border-slate-100 bg-slate-50/90 px-4 py-3.5">
                    <GymDetailSkeletonBox style={{ height: 20, width: 20, borderRadius: 10 }} />
                    <GymDetailSkeletonBox style={{ height: 14, width: '65%', borderRadius: 4 }} />
                  </View>
                </View>
              );
            }

            return null;
          })()}

          {/* 6. Where you'll be (Location & Map) */}
          <GymWhereYouWillBeSection
            title={gym.title}
            address={gym.address}
            coordinate={gym.coordinate}
            userLocation={userLocation}
            onGetDirections={() => handleGetDirections()}
            isDetailFetching={isDetailFetching}
          />

          {/* 7. Member Reviews (Only if real reviews exist) */}
          {gym.reviews.length > 0 && (
            <View className="mt-6">
              <Text className="font-bold text-base text-slate-900">Member Reviews</Text>

              {/* Centered Coverflow Reviews Carousel */}
              <View className="mt-4 -mx-5">
                <Animated.ScrollView
                  ref={reviewScrollRef as any}
                  horizontal
                  nestedScrollEnabled={true}
                  pagingEnabled={false}
                  decelerationRate="fast"
                  snapToInterval={reviewCardStep}
                  snapToAlignment="center"
                  showsHorizontalScrollIndicator={false}
                  onScroll={Animated.event(
                    [{ nativeEvent: { contentOffset: { x: reviewScrollX } } }],
                    { useNativeDriver: true }
                  )}
                  onScrollBeginDrag={() => {
                    isReviewInteracting.current = true;
                    if (reviewInteractionTimeout.current) clearTimeout(reviewInteractionTimeout.current);
                  }}
                  onScrollEndDrag={() => {
                    if (reviewInteractionTimeout.current) clearTimeout(reviewInteractionTimeout.current);
                    reviewInteractionTimeout.current = setTimeout(() => {
                      isReviewInteracting.current = false;
                    }, 3000);
                  }}
                  onMomentumScrollEnd={(e) => {
                    let idx = Math.round(e.nativeEvent.contentOffset.x / reviewCardStep);
                    reviewIndexRef.current = idx;
                    setActiveReviewIndex(idx % gym.reviews.length);
                    if (reviewInteractionTimeout.current) clearTimeout(reviewInteractionTimeout.current);
                    reviewInteractionTimeout.current = setTimeout(() => {
                      isReviewInteracting.current = false;
                    }, 3000);
                  }}
                  scrollEventThrottle={16}
                  contentContainerStyle={{ paddingHorizontal: sideInset, paddingVertical: 12 }}>
                  {reviewSlides.map((rev, idx) => {
                    const inputRange = [
                      (idx - 1) * reviewCardStep,
                      idx * reviewCardStep,
                      (idx + 1) * reviewCardStep,
                    ];

                    const scale = reviewScrollX.interpolate({
                      inputRange,
                      outputRange: [0.91, 1, 0.91],
                      extrapolate: 'clamp',
                    });

                    const opacity = reviewScrollX.interpolate({
                      inputRange,
                      outputRange: [0.62, 1, 0.62],
                      extrapolate: 'clamp',
                    });

                    return (
                      <Animated.View
                        key={idx}
                        style={{
                          width: reviewCardWidth,
                          minHeight: 120,
                          marginRight: reviewCardGap,
                          padding: 18,
                          transform: [{ scale }],
                          opacity,
                        }}
                        className="rounded-3xl border border-slate-100 bg-white shadow-sm">
                        {/* Header: Avatar, Name & Time */}
                        <View className="flex-row items-center gap-3">
                          {Boolean(rev.avatar) ? (
                            <Image
                              source={{ uri: rev.avatar }}
                              className="h-10 w-10 rounded-full border border-slate-200 bg-slate-200"
                            />
                          ) : (
                            <View className="h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-slate-100">
                              <Ionicons name="person" size={18} color="#94A3B8" />
                            </View>
                          )}
                          <View className="flex-1">
                            <Text className="font-bold text-sm text-slate-900" numberOfLines={1}>
                              {rev.name}
                            </Text>
                            <Text className="mt-0.5 text-xs text-slate-400">
                              {rev.time}
                            </Text>
                          </View>
                        </View>

                        {/* Review Comment */}
                        <Text className="mt-3 text-xs leading-5 text-slate-600">
                          {rev.comment}

                        </Text>
                      </Animated.View>
                    );
                  })}
                </Animated.ScrollView>
              </View>

              {/* Show All Reviews Button */}
              <TouchableOpacity
                onPress={() =>
                  router.push({
                    pathname: '/gym/reviews' as any,
                    params: { id: gym.id },
                  })
                }
                activeOpacity={0.8}
                className="mt-3 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 py-3.5">
                <Text className="font-bold text-xs text-slate-700">
                  Show All Reviews
                </Text>
              </TouchableOpacity>
            </View>
          )}


        </View>
      </Animated.ScrollView>

      {/* 9. Sticky Bottom Action Bar */}
      {!isZoneViewerOpen && (
        <View
          style={{
            paddingBottom: Math.max(insets.bottom + 10, Platform.OS === 'ios' ? 24 : 16),
            ...Platform.select({
              ios: {
                shadowColor: '#000',
                shadowOffset: { width: 0, height: -2 },
                shadowOpacity: 0.05,
                shadowRadius: 6,
              },
              android: {
                elevation: 0,
              },
            }),
          }}
          className="absolute bottom-0 left-0 right-0 flex-row items-center gap-3 border-t border-slate-100 bg-white px-4 pt-3">
          {/* Left indicator: Status if member, or Starting Price */}
          {isAlreadyMember ? (
            <View className="pr-1 justify-center max-w-[50%]">
              <View className="flex-row items-center gap-1">
                <View className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                <Text className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">
                  {isMemberOfThisClub ? 'Active Plan' : 'Active Member'}
                </Text>
              </View>
              <Text className="font-extrabold text-[13px] text-slate-900 leading-tight" numberOfLines={1}>
                {activeSubscription?.clubName || gym.title}
              </Text>
              {activeSubscription?.plan ? (
                <Text className="text-[11px] font-semibold text-slate-500" numberOfLines={1}>
                  {formatPlanName(activeSubscription.plan)}
                </Text>
              ) : null}
            </View>
          ) : lowestPlanPrice > 0 ? (
            <View className="pr-1 justify-center">
              <Text className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Starts at
              </Text>
              <Text className="font-extrabold text-[17px] text-slate-900 leading-tight">
                ₹{lowestPlanPrice.toLocaleString('en-IN')}
                <Text className="text-xs font-medium text-slate-400">/mo</Text>
              </Text>
            </View>
          ) : null}

          {/* Buy Membership Button / View Membership Active / Approval Pending */}
          {isAlreadyMember ? (
            <TouchableOpacity
              onPress={() => router.push('/(tabs)/membership' as any)}
              activeOpacity={0.85}
              className="flex-1 flex-row items-center justify-center gap-2 rounded-2xl bg-[#E23744] py-3.5 shadow-md shadow-[#E23744]/25">
              <Ionicons name="card-outline" size={17} color="#FFFFFF" />
              <Text className="font-bold text-sm text-white">View Membership</Text>
            </TouchableOpacity>
          ) : hasPendingApproval ? (
            <TouchableOpacity
              onPress={() => {
                Toast.show({
                  type: 'info',
                  text1: 'Approval Pending',
                  text2: `You have a pending approval request${
                    pendingApproval?.gymName ? ` at ${pendingApproval.gymName}` : ''
                  }.`,
                });
                router.push({
                  pathname: '/membership/checkout' as any,
                  params: {
                    initialStep: 'pending',
                    documentId: pendingApproval?.documentId,
                  },
                });
              }}
              activeOpacity={0.85}
              className="flex-1 flex-row items-center justify-center gap-2 rounded-2xl bg-[#D97706] py-3.5 shadow-md shadow-[#D97706]/25">
              <Ionicons name="time-outline" size={18} color="#FFFFFF" />
              <Text className="font-bold text-sm text-white">Approval Pending</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              onPress={() => {
                router.push({
                  pathname: '/membership/buy-membership' as any,
                  params: {
                    gymName: gym.title,
                    gymId: gym.id,
                    clubOwner: gym.clubOwner || gym.documentId || gym.id,
                    club_owner: gym.clubOwner || gym.documentId || gym.id,
                    gymAddress: gym.address,
                    plans:
                      gym.membershipPlans && gym.membershipPlans.length > 0
                        ? JSON.stringify(gym.membershipPlans)
                        : undefined,
                  },
                });
              }}
              activeOpacity={0.85}
              className="flex-1 items-center justify-center rounded-2xl bg-[#E23744] py-3.5 shadow-md shadow-[#E23744]/25">
              <Text className="font-bold text-sm text-white">Buy Membership</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
}
