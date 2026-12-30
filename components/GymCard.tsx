/* eslint-disable @typescript-eslint/no-unused-vars */
import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  type ScrollViewInstance,
  Animated,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Image as ExpoImage } from 'expo-image';
import Svg, { Path } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { useToggleFavorite } from '@/hook/useClient';
import { getApiBaseUrl } from '@/store/useEnvStore';
import { resolveGymLocationAndDistance } from '@/utility/distance';

export interface HolidayItem {
  id?: number | string;
  documentId?: string;
  title?: string;
  closureType?: 'full_day' | 'partial_day' | string;
  startDate?: string;
  endDate?: string;
  startTime?: string;
  endtime?: string;
  endTime?: string;
}

export interface GymItem {
  id: string;
  documentId?: string;
  title: string;
  rating: string;
  amenities: string[];
  price: string;
  isOpen: boolean;
  isVerified: boolean;
  images: string[];
  category?: string;
  categories?: string[];
  services?: string[];
  city?: string;
  address?: string;
  distance?: string;
  distanceKm?: number | null;
  coordinate?: { latitude: number; longitude: number };
  description?: string;
  holidays?: HolidayItem[];
  membershipPlans?: any[];
}

export interface HolidayInfo {
  hasHoliday: boolean;
  isToday: boolean;
  isPartial: boolean;
  title: string;
  badgeLabel: string;
  noticeLabel: string;
  timing?: string;
  dateStr?: string;
}

// ─── Gym Title Capitalization Helper ─────────────────────────────────────────
/**
 * Ensures the first letter of each word in a gym name is always capitalized,
 * preserving uppercase acronyms (e.g. "MMA", "HIIT", "VIP", "24/7") and handling hyphens/parentheses.
 */
export const formatGymTitle = (rawName?: string): string => {
  if (!rawName) return '';
  const str = String(rawName).trim();
  if (!str) return '';
  return str.replace(/(?:^|[\s\-/.()\[\]])([a-z])/g, (match, letter) =>
    match.replace(letter, letter.toUpperCase())
  );
};

/**
 * Ensures the first letter of each word in a person's name is capitalized,
 * e.g. "shweta rana" -> "Shweta Rana".
 */
export const formatPersonName = (rawName?: string): string => {
  if (!rawName) return '';
  const str = String(rawName).trim();
  if (!str) return '';
  return str
    .toLowerCase()
    .replace(/(?:^|[\s\-/.()\[\]])([a-z])/g, (match, letter) =>
      match.replace(letter, letter.toUpperCase())
    );
};

// ─── Holiday Calculation Helper ─────────────────────────────────────────────
export const getHolidayInfo = (holidays?: HolidayItem[]): HolidayInfo | null => {
  if (!Array.isArray(holidays) || holidays.length === 0) return null;

  const now = new Date();
  const currentYMD = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  // 1. Check if today is a holiday
  const todayHoliday = holidays.find((h) => {
    if (!h.startDate) return false;
    const start = h.startDate.split('T')[0];
    const end = (h.endDate || h.startDate).split('T')[0];
    return currentYMD >= start && currentYMD <= end;
  });

  if (todayHoliday) {
    const isPartial = todayHoliday.closureType === 'partial_day';
    const title = todayHoliday.title || (isPartial ? 'Maintenance' : 'Closed');
    const startT = (todayHoliday.startTime || '').slice(0, 5);
    const endT = (todayHoliday.endtime || todayHoliday.endTime || '').slice(0, 5);
    const timing = startT && endT ? `${startT} - ${endT}` : startT || '';

    return {
      hasHoliday: true,
      isToday: true,
      isPartial,
      title,
      badgeLabel: isPartial
        ? `Partial Off${timing ? ` (${timing})` : ''}`
        : `Closed Today`,
      noticeLabel: isPartial
        ? `Partial Closure Today: ${title} (${timing})`
        : `Closed Today: ${title}`,
      timing,
      dateStr: todayHoliday.startDate,
    };
  }

  // 2. Scheduled/Upcoming holiday
  const nextHoliday = holidays[0];
  if (nextHoliday) {
    const isPartial = nextHoliday.closureType === 'partial_day';
    const title = nextHoliday.title || (isPartial ? 'Maintenance' : 'Holiday');
    const startT = (nextHoliday.startTime || '').slice(0, 5);
    const endT = (nextHoliday.endtime || nextHoliday.endTime || '').slice(0, 5);
    const timing = startT && endT ? `${startT} - ${endT}` : '';

    let dateFmt = nextHoliday.startDate || '';
    try {
      if (nextHoliday.startDate) {
        const d = new Date(nextHoliday.startDate);
        if (!isNaN(d.getTime())) {
          dateFmt = d.toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
        }
      }
    } catch (_) { }

    return {
      hasHoliday: true,
      isToday: false,
      isPartial,
      title,
      badgeLabel: `Off ${dateFmt}: ${title}`,
      noticeLabel: `Upcoming Holiday on ${dateFmt}: ${title}${timing ? ` (${timing})` : ''}`,
      timing,
      dateStr: nextHoliday.startDate,
    };
  }

  return null;
};

// ─── Feature Icons & Matching ───────────────────────────────────────────────
export const getFeatureIcon = (name: string): keyof typeof Ionicons.glyphMap => {
  const n = name.toLowerCase();
  if (n.includes('gym') || n.includes('fitness')) return 'barbell-outline';
  if (n.includes('ac') || n.includes('air') || n.includes('cool')) return 'snow-outline';
  if (n.includes('wifi') || n.includes('wi-fi') || n.includes('internet')) return 'wifi-outline';
  if (n.includes('park')) return 'car-outline';
  if (n.includes('train') || n.includes('coach') || n.includes('weight')) return 'barbell-outline';
  if (n.includes('shower') || n.includes('bath')) return 'water-outline';
  if (n.includes('yoga') || n.includes('meditat')) return 'body-outline';
  if (n.includes('box') || n.includes('punch')) return 'flame-outline';
  if (n.includes('dance') || n.includes('zumba')) return 'musical-notes-outline';
  if (n.includes('pool') || n.includes('swim')) return 'water-outline';
  if (n.includes('sauna') || n.includes('steam')) return 'thermometer-outline';
  if (n.includes('lock')) return 'lock-closed-outline';
  if (n.includes('crossfit') || n.includes('turf')) return 'trophy-outline';
  if (n.includes('pilates')) return 'leaf-outline';
  return 'checkmark-circle-outline';
};

export const getDisplayFeatures = (gym: GymItem, selectedCategory?: string): string[] => {
  const rawList: string[] = [];

  const formatName = (cat: string) => {
    if (!cat) return '';
    const clean = cat.trim();
    if (clean.toLowerCase() === 'gyms') return 'Gym';
    return clean;
  };

  // 1. If a category filter is active (not 'All'), place the matching category/service at index 0
  if (selectedCategory && selectedCategory !== 'All') {
    const target = selectedCategory.toLowerCase();
    let matchedItem: string | null = null;

    if (target === 'gyms' || target === 'gym') {
      matchedItem = 'Gym';
    } else {
      const foundInCat = [gym.category, ...(gym.categories || [])].find(
        (c) => c && c.toLowerCase().includes(target)
      );
      const foundInServices = (gym.services || []).find((s) => s.toLowerCase().includes(target));
      const foundInAmenities = (gym.amenities || []).find((a) => a.toLowerCase().includes(target));

      matchedItem = formatName(foundInCat || foundInServices || foundInAmenities || selectedCategory);
    }

    if (matchedItem) {
      rawList.push(matchedItem);
    }
  } else {
    // When 'All' or no filter, prioritize the gym's main category
    if (gym.category) {
      rawList.push(formatName(gym.category));
    }
  }

  // 2. Add services
  if (Array.isArray(gym.services)) {
    gym.services.forEach((s) => {
      const formatted = formatName(s);
      if (formatted) rawList.push(formatted);
    });
  }

  // 3. Add category & categories if not added
  if (gym.category) {
    rawList.push(formatName(gym.category));
  }
  if (Array.isArray(gym.categories)) {
    gym.categories.forEach((c) => {
      const formatted = formatName(c);
      if (formatted) rawList.push(formatted);
    });
  }

  // 4. Add amenities
  if (Array.isArray(gym.amenities)) {
    gym.amenities.forEach((a) => {
      if (a && a.trim()) rawList.push(a.trim());
    });
  }

  // Deduplicate case-insensitively while preserving insertion order
  const seen = new Set<string>();
  const uniqueFeatures: string[] = [];

  for (const item of rawList) {
    const lower = item.toLowerCase();
    if (!seen.has(lower)) {
      seen.add(lower);
      uniqueFeatures.push(item);
    }
  }

  // Return at most 5 items
  return uniqueFeatures.slice(0, 5);
};

export const gymMatchesCategory = (gym: GymItem, categoryId: string): boolean => {
  if (!categoryId || categoryId === 'All') return true;

  const catLower = categoryId.toLowerCase();

  const testList = (list?: string[], matcher?: (s: string) => boolean): boolean => {
    if (!list || !list.length) return false;
    return list.some((item) =>
      matcher ? matcher(item.toLowerCase()) : item.toLowerCase().includes(catLower)
    );
  };

  const titleLower = (gym.title || '').toLowerCase();
  const descLower = (gym.description || '').toLowerCase();
  const catDisplayLower = (gym.category || '').toLowerCase();

  switch (catLower) {
    case 'all':
      return true;

    case 'gyms':
    case 'gym':
      if (catDisplayLower.includes('gym') || catDisplayLower.includes('fitness')) return true;
      if (titleLower.includes('gym') || titleLower.includes('fitness') || titleLower.includes('club')) return true;
      if (
        testList(gym.services, (s) =>
          s.includes('gym') || s.includes('fitness') || s.includes('strength') || s.includes('weights') || s.includes('workout')
        )
      ) return true;
      if (
        testList(gym.amenities, (a) =>
          a.includes('gym') || a.includes('trainers') || a.includes('weights') || a.includes('cardio')
        )
      ) return true;
      const isExclusivelyOther = ['yoga', 'boxing', 'dance', 'pilates', 'zumba'].some(
        (other) => catDisplayLower.includes(other) && !catDisplayLower.includes('gym')
      );
      return !isExclusivelyOther;

    case 'yoga':
      return (
        catDisplayLower.includes('yoga') ||
        titleLower.includes('yoga') ||
        descLower.includes('yoga') ||
        testList(gym.services, (s) => s.includes('yoga') || s.includes('meditation') || s.includes('asana')) ||
        testList(gym.amenities, (a) => a.includes('yoga') || a.includes('meditation'))
      );

    case 'boxing':
      return (
        catDisplayLower.includes('box') ||
        titleLower.includes('box') ||
        descLower.includes('box') ||
        testList(gym.services, (s) => s.includes('box') || s.includes('kickbox') || s.includes('mma') || s.includes('combat')) ||
        testList(gym.amenities, (a) => a.includes('box') || a.includes('ring') || a.includes('punch'))
      );

    case 'dance':
      return (
        catDisplayLower.includes('dance') ||
        titleLower.includes('dance') ||
        descLower.includes('dance') ||
        testList(gym.services, (s) => s.includes('dance') || s.includes('dancing') || s.includes('aerobic') || s.includes('salsa')) ||
        testList(gym.amenities, (a) => a.includes('dance') || a.includes('studio') || a.includes('aerobics'))
      );

    case 'crossfit':
      return (
        catDisplayLower.includes('crossfit') ||
        catDisplayLower.includes('cross fit') ||
        titleLower.includes('crossfit') ||
        titleLower.includes('cross fit') ||
        descLower.includes('crossfit') ||
        testList(gym.services, (s) => s.includes('crossfit') || s.includes('cross fit') || s.includes('functional') || s.includes('hiit') || s.includes('turf')) ||
        testList(gym.amenities, (a) => a.includes('crossfit') || a.includes('turf') || a.includes('functional'))
      );

    case 'zumba':
      return (
        catDisplayLower.includes('zumba') ||
        titleLower.includes('zumba') ||
        descLower.includes('zumba') ||
        testList(gym.services, (s) => s.includes('zumba')) ||
        testList(gym.amenities, (a) => a.includes('zumba'))
      );

    case 'pilates':
      return (
        catDisplayLower.includes('pilates') ||
        titleLower.includes('pilates') ||
        descLower.includes('pilates') ||
        testList(gym.services, (s) => s.includes('pilates') || s.includes('reformer') || s.includes('core')) ||
        testList(gym.amenities, (a) => a.includes('pilates') || a.includes('reformer'))
      );

    default:
      return (
        catDisplayLower.includes(catLower) ||
        titleLower.includes(catLower) ||
        testList(gym.services, (s) => s.includes(catLower)) ||
        testList(gym.amenities, (a) => a.includes(catLower))
      );
  }
};

// ─── Data Extraction & Gym Mapping Helper ────────────────────────────────────
export const extractStringList = (val: any): string[] => {
  if (!val) return [];
  if (Array.isArray(val)) {
    return val
      .map((item) => {
        if (typeof item === 'string') return item.trim();
        if (item && typeof item === 'object') {
          return String(item.name || item.title || item.category || item.service || item.value || '').trim();
        }
        return String(item).trim();
      })
      .filter(Boolean);
  }
  if (typeof val === 'string') {
    return val.split(',').map((s) => s.trim()).filter(Boolean);
  }
  if (typeof val === 'object') {
    const text = val.name || val.title || val.category || val.service;
    if (text) return [String(text).trim()];
  }
  return [];
};

export interface FormattedPlanInfo {
  planName: string;
  monthDuration: number;
  price: number;
  validUpto: string;
}

export function formatPlanNameAndDuration(p: any): FormattedPlanInfo {
  if (!p) {
    return { planName: 'Monthly', monthDuration: 1, price: 0, validUpto: '1 Month access' };
  }

  // 1. Resolve Price (prefer customerPrice over price)
  const rawPrice = p.customerPrice ?? p.price ?? p.amount ?? p.fee ?? 0;
  const price = typeof rawPrice === 'number' ? rawPrice : Number(rawPrice) || 0;

  // 2. Resolve Duration
  let monthDuration = 1;
  const rawPlanSlug = String(p.plan || '').toLowerCase().trim();
  const rawPlanName = String(p.planName || p.name || '').toLowerCase().trim();

  if (p.monthDuration && !isNaN(Number(p.monthDuration)) && Number(p.monthDuration) > 0) {
    monthDuration = Number(p.monthDuration);
  } else if (p.durationInMonths && !isNaN(Number(p.durationInMonths)) && Number(p.durationInMonths) > 0) {
    monthDuration = Number(p.durationInMonths);
  } else if (
    rawPlanSlug.includes('twelve') ||
    rawPlanSlug.includes('12') ||
    rawPlanSlug.includes('year') ||
    rawPlanSlug.includes('annual')
  ) {
    monthDuration = 12;
  } else if (
    rawPlanSlug.includes('six') ||
    rawPlanSlug.includes('6') ||
    rawPlanSlug.includes('half')
  ) {
    monthDuration = 6;
  } else if (
    rawPlanSlug.includes('three') ||
    rawPlanSlug.includes('3') ||
    rawPlanSlug.includes('quarter')
  ) {
    monthDuration = 3;
  } else if (rawPlanSlug.includes('month') || rawPlanSlug.includes('1')) {
    monthDuration = 1;
  } else if (
    rawPlanName.includes('12 month') ||
    rawPlanName.includes('1 year') ||
    rawPlanName.includes('annual') ||
    rawPlanName.includes('yearly')
  ) {
    monthDuration = 12;
  } else if (
    rawPlanName.includes('6 month') ||
    rawPlanName.includes('six month') ||
    rawPlanName.includes('half year')
  ) {
    monthDuration = 6;
  } else if (
    rawPlanName.includes('3 month') ||
    rawPlanName.includes('three month') ||
    rawPlanName.includes('quarterly')
  ) {
    monthDuration = 3;
  } else if (rawPlanName.includes('1 month') || rawPlanName.includes('monthly')) {
    monthDuration = 1;
  }

  // 3. Resolve Clean Display Name
  let planName = '';
  if (p.planName && typeof p.planName === 'string' && p.planName.trim().length > 0) {
    planName = p.planName.trim();
  } else if (p.name && typeof p.name === 'string' && p.name.trim().length > 0) {
    planName = p.name.trim();
  } else if (rawPlanSlug) {
    if (rawPlanSlug === 'monthly' || rawPlanSlug === 'one_month' || rawPlanSlug === '1_month') {
      planName = 'Monthly';
    } else if (rawPlanSlug === 'three_months' || rawPlanSlug === '3_months' || rawPlanSlug === 'quarterly') {
      planName = '3 Months';
    } else if (rawPlanSlug === 'six_months' || rawPlanSlug === '6_months' || rawPlanSlug === 'half_yearly') {
      planName = '6 Months';
    } else if (
      rawPlanSlug === 'twelve_months' ||
      rawPlanSlug === '12_months' ||
      rawPlanSlug === 'yearly' ||
      rawPlanSlug === 'annual'
    ) {
      planName = '12 Months';
    } else {
      planName = rawPlanSlug
        .split('_')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
    }
  } else {
    planName = monthDuration === 1 ? 'Monthly' : `${monthDuration} Months`;
  }

  // 4. Resolve validUpto
  const validUpto =
    p.validUpto ||
    (monthDuration === 1 ? '1 Month access' : `${monthDuration} Months access`);

  return {
    planName,
    monthDuration,
    price,
    validUpto,
  };
}

export const mapClubOwnerToGym = (
  item: any,
  userCoords?: { latitude?: number | null; longitude?: number | null } | null
): GymItem => {
  if (!item) {
    return {
      id: Math.random().toString(),
      title: 'Fitness Club',
      rating: '4.5/5',
      amenities: [],
      price: '₹1200/Monthly',
      isOpen: true,
      isVerified: false,
      images: [],
      distanceKm: null,
    };
  }

  // Guard against Array.prototype.map passing (item, index, array) as second arg
  const validUserCoords =
    userCoords &&
    typeof userCoords === 'object' &&
    typeof userCoords.latitude === 'number' &&
    typeof userCoords.longitude === 'number'
      ? userCoords
      : null;

  // Handle nested club relations (e.g. { club: ... } or { clubOwner: ... })
  const clubData = item.club || item.clubOwner || item.gym || item;
  const data = clubData?.attributes ? { id: clubData.id, ...clubData.attributes } : clubData;

  const rawTitle =
    data.clubName ||
    data.businessName ||
    data.gymName ||
    data.name ||
    data.title ||
    data.club_name ||
    'Fitness Club';
  const title = formatGymTitle(rawTitle);

  const ratingVal = data.rating || data.avgRating || data.reviewsRating || 4.5;
  const rating =
    typeof ratingVal === 'string' && ratingVal.includes('/') ? ratingVal : `${ratingVal}/5`;

  const rawServices = extractStringList(data.services || data.service);
  const rawCategories = extractStringList(data.categories || data.category);
  const rawActivities = extractStringList(data.activities || data.activity);
  const rawFacilities = extractStringList(data.facilities || data.facility);
  const rawAmenities = extractStringList(data.amenities);
  const clubType = data.clubType || data.club_type || data.type || '';

  let category = 'Gyms';
  const lowerTitle = title.toLowerCase();
  if (rawCategories.length > 0) {
    category = rawCategories[0];
  } else if (rawServices.length > 0) {
    category = rawServices[0];
  } else if (clubType) {
    category = clubType;
  } else if (lowerTitle.includes('yoga')) {
    category = 'Yoga';
  } else if (lowerTitle.includes('box')) {
    category = 'Boxing';
  } else if (lowerTitle.includes('dance')) {
    category = 'Dance';
  } else if (lowerTitle.includes('crossfit')) {
    category = 'CrossFit';
  } else if (lowerTitle.includes('zumba')) {
    category = 'Zumba';
  } else if (lowerTitle.includes('pilates')) {
    category = 'Pilates';
  }

  let amenities: string[] = Array.from(new Set([...rawAmenities, ...rawFacilities]));
  if (!amenities.length) {
    amenities = ['AC', 'Wi-Fi', 'Trainers', 'Shower', 'Parking'];
  }

  const services: string[] = Array.from(
    new Set([...rawServices, ...rawActivities, ...rawCategories, category])
  );

  const rawPlans =
    data.membershipPlans ||
    item.membershipPlans ||
    clubData.membershipPlans ||
    data.plans ||
    item.plans ||
    clubData.plans ||
    [];

  let price = '';
  if (Array.isArray(rawPlans) && rawPlans.length > 0) {
    const activePlans = rawPlans.filter((p: any) => p && (p.isActive === undefined || p.isActive === true));
    if (activePlans.length > 0) {
      const monthlyPlan = activePlans.find((p: any) => {
        const slug = String(p.plan || '').toLowerCase();
        const name = String(p.planName || p.name || '').toLowerCase();
        return p.monthDuration === 1 || slug === 'monthly' || slug.includes('month') || name.includes('month');
      });
      const displayPlan = monthlyPlan || activePlans[0];
      const info = formatPlanNameAndDuration(displayPlan);
      if (info.price > 0) {
        price = `₹${info.price.toLocaleString('en-IN')}/Monthly`;
      }
    }
  }

  if (!price) {
    const rawFallbackPrice =
      data.price ||
      item.price ||
      data.monthlyPrice ||
      item.monthlyPrice ||
      data.startingPrice ||
      item.startingPrice;
    if (rawFallbackPrice) {
      const numPrice = Number(rawFallbackPrice);
      price = !isNaN(numPrice) ? `₹${numPrice.toLocaleString('en-IN')}/Monthly` : String(rawFallbackPrice);
    } else {
      price = '₹1200/Monthly';
    }
  }

  const isOpen = data.isOpen !== undefined ? Boolean(data.isOpen) : true;
  const isVerified =
    data.isVerified !== undefined
      ? Boolean(data.isVerified)
      : data.verification_status === 'approved' || true;

  const fallbackImages = [
    'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?q=80&w=1000&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?q=80&w=1000&auto=format&fit=crop',
    'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?q=80&w=1000&auto=format&fit=crop',
  ];

  let images: string[] = [];
  const rawImages =
    data.club_photos ||
    data.clubPhotos ||
    data.photos ||
    data.images ||
    data.gallery ||
    [];

  if (Array.isArray(rawImages) && rawImages.length > 0) {
    images = rawImages
      .map((img: any) => {
        const url =
          img?.url ||
          img?.formats?.large?.url ||
          img?.formats?.medium?.url ||
          img?.formats?.small?.url ||
          (typeof img === 'string' ? img : null);
        if (!url) return null;
        return url.startsWith('http') ? url : `${getApiBaseUrl()}${url}`;
      })
      .filter(Boolean) as string[];
  } else if (data.coverImage?.url || data.logo?.url) {
    const single = data.coverImage?.url || data.logo?.url;
    images = [single.startsWith('http') ? single : `${getApiBaseUrl()}${single}`];
  } else if (typeof data.logo === 'string' && data.logo.startsWith('http')) {
    images = [data.logo];
  }

  if (!images.length) {
    images = fallbackImages;
  }

  const docId = data.documentId || (typeof data.id === 'string' ? data.id : undefined);
  const { coordinate, distanceKm, distance } = resolveGymLocationAndDistance(
    { ...data, distance: data.distance ?? item.distance, distanceUnit: data.distanceUnit ?? item.distanceUnit },
    validUserCoords
  );

  return {
    id: String(data.documentId || data._id || data.id || Math.random().toString()),
    documentId: docId ? String(docId) : undefined,
    title,
    rating,
    amenities,
    price,
    isOpen,
    isVerified,
    images,
    category,
    categories: rawCategories,
    services,
    city: data.city || data.location?.city || '',
    address: data.address || data.location?.address || data.clubAddress || '',
    distance,
    distanceKm,
    coordinate,
    description: data.description || data.about || data.bio || '',
    holidays: Array.isArray(data.holidays) ? data.holidays : [],
    membershipPlans: Array.isArray(rawPlans) ? rawPlans : [],
  };
};

// ─── Shimmer & Skeleton ─────────────────────────────────────────────────────
function useShimmer() {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(anim, { toValue: 1, duration: 900, useNativeDriver: true }),
        Animated.timing(anim, { toValue: 0, duration: 900, useNativeDriver: true }),
      ])
    ).start();
  }, [anim]);
  return anim.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.8] });
}

function SkeletonBox({ style }: { style?: object }) {
  const opacity = useShimmer();
  return (
    <Animated.View
      style={[{ backgroundColor: '#E5E7EB', borderRadius: 10, opacity }, style]}
    />
  );
}

export function GymCardSkeleton() {
  const { width: screenWidth } = useWindowDimensions();
  const cardWidth = screenWidth - 32;
  return (
    <View
      style={{
        marginBottom: 20,
        borderRadius: 24,
        overflow: 'hidden',
        backgroundColor: '#fff',
        borderWidth: 1,
        borderColor: '#F3F4F6',
      }}>
      <SkeletonBox style={{ width: cardWidth, height: 240, borderRadius: 0 }} />
      <View style={{ padding: 16 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <SkeletonBox style={{ height: 18, width: '60%' }} />
          <SkeletonBox style={{ height: 14, width: 40, borderRadius: 6 }} />
        </View>
        <SkeletonBox style={{ height: 12, width: '45%', marginTop: 10 }} />
        <SkeletonBox style={{ height: 12, width: '80%', marginTop: 8 }} />
        <SkeletonBox style={{ height: 16, width: '35%', marginTop: 10 }} />
      </View>
    </View>
  );
}

// ─── Main GymCard Component ─────────────────────────────────────────────────
export interface GymCardProps {
  gym: GymItem;
  isFav?: boolean;
  isTopMatch?: boolean;
  selectedCategory?: string;
  onToggleFavorite?: () => void;
}

const GymCard = React.memo(function GymCard({
  gym,
  isFav = false,
  isTopMatch,
  selectedCategory,
  onToggleFavorite,
}: GymCardProps) {
  const router = useRouter();
  const [activeIndex, setActiveIndex] = useState(0);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const { width: screenWidth } = useWindowDimensions();
  const cardWidth = screenWidth - 32;

  const { toggleFavorite } = useToggleFavorite();
  const [localFav, setLocalFav] = useState<boolean>(Boolean(isFav));
  const userToggledRef = useRef(false);

  const heartScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!userToggledRef.current) {
      setLocalFav(Boolean(isFav));
    }
  }, [isFav]);

  const handleToggleFavorite = () => {
    const clubDocumentId = gym.documentId || gym.id;
    const nextState = !localFav;
    userToggledRef.current = true;

    setLocalFav(nextState);

    // Trigger haptic asynchronously so it never stalls Android UI thread
    setTimeout(() => {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch { }
    }, 0);

    // Instant native spring punch (0ms start delay, 60fps on Android UI thread)
    heartScale.setValue(0.75);
    Animated.spring(heartScale, {
      toValue: 1,
      friction: 3.5,
      tension: 220,
      useNativeDriver: true,
    }).start();

    if (onToggleFavorite) {
      onToggleFavorite();
    }

    // Fire API call asynchronously in background without blocking UI
    if (clubDocumentId) {
      toggleFavorite(clubDocumentId, localFav).catch(() => {
        setLocalFav(localFav);
      });
    }
  };

  const displayFeatures = useMemo(() => {
    return getDisplayFeatures(gym, selectedCategory);
  }, [gym, selectedCategory]);

  const holidayInfo = useMemo(() => {
    return getHolidayInfo(gym.holidays);
  }, [gym.holidays]);

  const slides = gym.images || [];

  const handleMomentScrollEnd = (e: any) => {
    if (!cardWidth) return;
    const scrollX = e.nativeEvent.contentOffset.x;
    const newIndex = Math.round(scrollX / cardWidth);
    setActiveIndex(newIndex);
  };

  const handleOpenDetail = () => {
    try {
      router.push({
        pathname: '/gym/gym-detail' as any,
        params: {
          id: gym.id,
          initialImages: gym.images && gym.images.length > 0 ? JSON.stringify(gym.images) : undefined,
          initialTitle: formatGymTitle(gym.title) || '',
          initialAddress: gym.address || '',
          initialCategory: gym.category || '',
          initialRating: gym.rating || '',
          initialCity: gym.city || '',
          initialDescription: gym.description || '',
          initialAmenities: gym.amenities ? JSON.stringify(gym.amenities) : undefined,
          initialLat: gym.coordinate?.latitude,
          initialLng: gym.coordinate?.longitude,
          initialIsFav: String(localFav),
          initialMembershipPlans:
            gym.membershipPlans && gym.membershipPlans.length > 0
              ? JSON.stringify(gym.membershipPlans)
              : undefined,
        },
      });
    } catch (e) {
      console.error('Navigation push error:', e);
    }
  };

  return (
    <View className="mb-5 overflow-hidden rounded-3xl border border-[#F3F4F6] bg-white shadow-sm">
      {/* Image Carousel & Badges */}
      <View className="relative h-60 w-full bg-gray-200">
        <ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          decelerationRate="fast"
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={handleMomentScrollEnd}
          scrollEventThrottle={16}>
          {slides.map((imgUrl, idx) => (
            <TouchableOpacity
              key={idx}
              activeOpacity={0.95}
              onPress={handleOpenDetail}>
              <ExpoImage
                source={{ uri: imgUrl }}
                style={{ width: cardWidth, height: 240 }}
                contentFit="cover"
                transition={500}
              />
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Top Left: Heart Favorite Button with Snappy Spring Reaction */}
        <TouchableOpacity
          onPress={handleToggleFavorite}
          activeOpacity={0.7}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          className="absolute left-3 top-3 z-10 h-8 w-8 items-center justify-center rounded-full bg-black/40">
          <Animated.View style={{ transform: [{ scale: heartScale }] }}>
            <Ionicons
              name={localFav ? 'heart' : 'heart-outline'}
              size={18}
              color={localFav ? '#E23744' : '#FFF'}
            />
          </Animated.View>
        </TouchableOpacity>

        {/* Top Right: Verified Badge */}
        {gym.isVerified && (
          <View className="absolute right-3 top-3 z-10 h-7 w-7 items-center justify-center rounded-full bg-[#E23744] shadow-sm">
            <Svg width={14} height={14} viewBox="0 0 13 13" fill="none">
              <Path
                d="M12.8333 6.10167L11.41 4.48L11.6083 2.33333L9.5025 1.855L8.4 0L6.41667 0.851667L4.43333 0L3.33083 1.855L1.225 2.3275L1.42333 4.47417L0 6.10167L1.42333 7.72333L1.225 9.87583L3.33083 10.3542L4.43333 12.2092L6.41667 11.3517L8.4 12.2033L9.5025 10.3483L11.6083 9.87L11.41 7.72333L12.8333 6.10167ZM5.25 9.01833L2.91667 6.685L3.73917 5.8625L5.25 7.3675L9.09417 3.52333L9.91667 4.35167L5.25 9.01833Z"
                fill="#FFFFFF"
              />
            </Svg>
          </View>
        )}

        {/* Bottom Left: Holiday Badge / Open Now Badge, Category & Top Match Badge */}
        <View className="absolute bottom-3 left-3 z-10 flex-row flex-wrap items-center space-x-1.5">
          {holidayInfo ? (
            <View
              className={`flex-row items-center rounded-full px-2.5 py-1 shadow-sm ${holidayInfo.isToday && !holidayInfo.isPartial
                ? 'bg-red-600'
                : holidayInfo.isToday && holidayInfo.isPartial
                  ? 'bg-amber-600'
                  : 'bg-orange-600'
                }`}>
              <Ionicons
                name={holidayInfo.isToday ? 'alert-circle' : 'calendar'}
                size={12}
                color="#FFF"
                style={{ marginRight: 4 }}
              />
              <Text className="font-bold text-[11px] text-white">
                {holidayInfo.badgeLabel}
              </Text>
            </View>
          ) : gym.isOpen ? (
            <View className="rounded-full bg-white px-2.5 py-1 shadow-sm">
              <Text className="font-semibold text-xs text-[#E23744]">Open now</Text>
            </View>
          ) : (
            <View className="rounded-full bg-black/60 px-2.5 py-1 shadow-sm">
              <Text className="font-medium text-xs text-white">Closed</Text>
            </View>
          )}
        </View>

        {/* Bottom Right: Dynamic Carousel Pagination Dots */}
        {gym.images && gym.images.length > 1 && (
          <View className="absolute bottom-3 right-3 z-10 flex-row items-center">
            {gym.images.map((_, idx) => (
              <View
                key={idx}
                style={{ marginRight: idx === gym.images.length - 1 ? 0 : 6 }}
                className={`h-1.5 rounded-full ${idx === activeIndex ? 'w-5 bg-[#E23744]' : 'w-1.5 bg-white/70'}`}
              />
            ))}
          </View>
        )}
      </View>

      {/* Card Details */}
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={handleOpenDetail}
        className="p-4">
        {/* Title & Rating */}
        <View className="flex-row items-center justify-between">
          <Text className="mr-2 flex-1 font-bold text-lg text-darkText" numberOfLines={1}>
            {formatGymTitle(gym.title)}
          </Text>
          {/* <View className="flex-row items-center space-x-1">
            <Ionicons name="star" size={14} color="#F59E0B" />
            <Text className="ml-1 font-medium text-xs text-secondaryText">{gym.rating}</Text>
          </View> */}
        </View>

        {/* Location & Distance */}
        {(Boolean(gym.distance) || Boolean(gym.address || gym.city)) && (
          <View className="mt-1.5 flex-row items-center">
            {Boolean(gym.distance) && (
              <View className="mr-2 flex-row items-center rounded-full bg-[#FFEAEF] px-2.5 py-0.5">
                <Ionicons name="navigate" size={11} color="#E23744" />
                <Text className="ml-1 font-semibold text-xs text-[#E23744]">
                  {gym.distance} away
                </Text>
              </View>
            )}
            {Boolean(gym.address || gym.city) && (
              <Text className="flex-1 font-regular text-xs text-secondaryText" numberOfLines={1}>
                {gym.address || gym.city}
              </Text>
            )}
          </View>
        )}

        {/* Holiday Notice Pill Banner */}
        {holidayInfo && (
          <View
            className={`mt-2 flex-row items-center rounded-xl px-2.5 py-1.5 ${holidayInfo.isToday && !holidayInfo.isPartial
              ? 'border border-red-200 bg-red-50'
              : 'border border-amber-200 bg-amber-50'
              }`}>
            <Ionicons
              name={holidayInfo.isToday ? 'information-circle' : 'calendar-outline'}
              size={14}
              color={holidayInfo.isToday && !holidayInfo.isPartial ? '#DC2626' : '#D97706'}
              style={{ marginRight: 5 }}
            />
            <Text
              className={`flex-1 font-medium text-xs ${holidayInfo.isToday && !holidayInfo.isPartial ? 'text-red-700' : 'text-amber-800'
                }`}
              numberOfLines={1}>
              {holidayInfo.noticeLabel}
            </Text>
          </View>
        )}

        {/* Key Features (Max 5, Active filter shown 1st) */}
        {displayFeatures.length > 0 && (
          <View className="mt-2.5">
            <View className="flex-row flex-wrap gap-1.5">
              {displayFeatures.map((item, idx) => {
                const isFilterActive = Boolean(selectedCategory && selectedCategory !== 'All');
                const isMatchedFilterChip = isFilterActive && idx === 0;

                return (
                  <View
                    key={`${item}-${idx}`}
                    className={`flex-row items-center rounded-lg px-2 py-1 ${isMatchedFilterChip
                      ? 'border border-[#E23744]/40 bg-[#FFEAEF]'
                      : 'border border-slate-100 bg-slate-50'
                      }`}>
                    <Ionicons
                      name={getFeatureIcon(item)}
                      size={12}
                      color="#E23744"
                      style={{ marginRight: 4 }}
                    />
                    <Text
                      className={`font-medium text-[11px] ${isMatchedFilterChip ? 'font-bold text-[#E23744]' : 'text-slate-700'
                        }`}>
                      {item}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {/* Membership Pricing Section */}
        {Boolean(gym.price) && (
          <View className="mt-3 flex-row items-center justify-between border-t border-slate-100 pt-2.5">
            <View>
              <Text className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Membership
              </Text>
              <View className="flex-row items-baseline gap-1 mt-0.5">
                <Text className="font-extrabold text-base text-slate-900">
                  {gym.price.replace(/\/monthly/i, '')}
                </Text>
                <Text className="text-xs font-semibold text-slate-500">/month</Text>
              </View>
            </View>
            <View className="flex-row items-center gap-1 rounded-xl bg-rose-50 px-3 py-1.5 border border-rose-100">
              <Text className="text-xs font-bold text-[#E23744]">View Plans</Text>
              <Ionicons name="chevron-forward" size={12} color="#E23744" />
            </View>
          </View>
        )}
      </TouchableOpacity>
    </View>
  );
});

export default GymCard;
