import React from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import {
  countActiveGymFilters,
  GymFilterState,
  TIME_SLOT_OPTIONS,
} from '@/utility/gymFilters';
import type { FilterTabId } from '@/components/modules/GymFiltersSheet';

interface GymQuickFilterBarProps {
  filters: GymFilterState;
  onChangeFilters: (next: GymFilterState) => void;
  onOpenSheet: (tab?: FilterTabId) => void;
  containerStyle?: object;
  compact?: boolean;
}

export default function GymQuickFilterBar({
  filters,
  onChangeFilters,
  onOpenSheet,
  containerStyle,
  compact = false,
}: GymQuickFilterBarProps) {
  const activeCount = countActiveGymFilters(filters);

  const toggleWithHaptic = (updater: () => GymFilterState) => {
    Haptics.selectionAsync().catch(() => {});
    onChangeFilters(updater());
  };

  const toggleAmenity = (amenityId: string) => {
    toggleWithHaptic(() => {
      const exists = filters.amenities.includes(amenityId);
      return {
        ...filters,
        amenities: exists
          ? filters.amenities.filter((a) => a !== amenityId)
          : [...filters.amenities, amenityId],
      };
    });
  };

  const isWithin2Km = filters.maxDistanceKm === 2;
  const isUnder1500 = filters.maxPrice === 1500;
  const isRated4Plus = filters.minRating === 4.0;
  const hasParking = filters.amenities.includes('Parking');
  const hasAc = filters.amenities.includes('AC');
  const hasTimingFilter = filters.timeSlots.length > 0;
  const timingSummaryLabel = hasTimingFilter
    ? filters.timeSlots
        .map(
          (slot) =>
            TIME_SLOT_OPTIONS.find((opt) => opt.value === slot)?.label || slot
        )
        .join(', ')
    : 'Timing';

  const quickChips: {
    key: string;
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
    active: boolean;
    onPress: () => void;
  }[] = [
    {
      key: 'within2km',
      label: 'Within 2 km',
      icon: 'flash',
      active: isWithin2Km,
      onPress: () =>
        toggleWithHaptic(() => ({
          ...filters,
          maxDistanceKm: isWithin2Km ? null : 2,
        })),
    },
    {
      key: 'openNow',
      label: 'Open Now',
      icon: 'time-outline',
      active: filters.onlyOpen,
      onPress: () =>
        toggleWithHaptic(() => ({
          ...filters,
          onlyOpen: !filters.onlyOpen,
        })),
    },
    {
      key: 'under1500',
      label: 'Under ₹1,500',
      icon: 'pricetag-outline',
      active: isUnder1500,
      onPress: () =>
        toggleWithHaptic(() => ({
          ...filters,
          maxPrice: isUnder1500 ? null : 1500,
        })),
    },
    {
      key: 'rated4',
      label: 'Rated 4.0+',
      icon: 'star',
      active: isRated4Plus,
      onPress: () =>
        toggleWithHaptic(() => ({
          ...filters,
          minRating: isRated4Plus ? null : 4.0,
        })),
    },
    {
      key: 'verified',
      label: 'Verified',
      icon: 'shield-checkmark-outline',
      active: filters.onlyVerified,
      onPress: () =>
        toggleWithHaptic(() => ({
          ...filters,
          onlyVerified: !filters.onlyVerified,
        })),
    },
    {
      key: 'parking',
      label: 'Parking',
      icon: 'car-outline',
      active: hasParking,
      onPress: () => toggleAmenity('Parking'),
    },
    {
      key: 'ac',
      label: 'AC',
      icon: 'snow-outline',
      active: hasAc,
      onPress: () => toggleAmenity('AC'),
    },
  ];

  const chipShadow = compact
    ? {}
    : {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.04,
        shadowRadius: 2,
        elevation: 1,
      };

  const chipPadding = compact
    ? { paddingHorizontal: 10, paddingVertical: 6 }
    : { paddingHorizontal: 12, paddingVertical: 8 };

  return (
    <View style={containerStyle}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingVertical: compact ? 2 : 4,
          alignItems: 'center',
        }}>
        {/* Main Filters Sheet Button (Zomato-style) */}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            onOpenSheet();
          }}
          className={`mr-2 flex-row items-center rounded-xl border ${
            activeCount > 0
              ? 'border-[#E23744] bg-[#FFEAEF]'
              : 'border-[#E2E8F0] bg-white'
          }`}
          style={[chipPadding, chipShadow]}>
          <Ionicons
            name="options-outline"
            size={compact ? 14 : 15}
            color={activeCount > 0 ? '#E23744' : '#1E293B'}
          />
          <Text
            className={`ml-1.5 font-semibold text-xs ${
              activeCount > 0 ? 'text-[#E23744]' : 'text-[#1E293B]'
            }`}>
            Filters
          </Text>
          {activeCount > 0 && (
            <View
              style={{
                marginLeft: 6,
                minWidth: 18,
                height: 18,
                borderRadius: 9,
                paddingHorizontal: 4,
                backgroundColor: '#E23744',
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <Text
                style={{
                  fontSize: 11,
                  lineHeight: 13,
                  fontWeight: '700',
                  color: '#FFFFFF',
                  includeFontPadding: false,
                  textAlign: 'center',
                }}>
                {activeCount}
              </Text>
            </View>
          )}
          <Ionicons
            name="chevron-down"
            size={13}
            color={activeCount > 0 ? '#E23744' : '#475569'}
            style={{ marginLeft: 3 }}
          />
        </TouchableOpacity>

        {/* Filter by Timing Indicator / Trigger Pill */}
        <View
          className={`mr-2 flex-row items-center rounded-xl border ${
            hasTimingFilter
              ? 'border-[#E23744] bg-[#FFEAEF]'
              : 'border-[#E2E8F0] bg-white'
          }`}
          style={[chipPadding, chipShadow]}>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onOpenSheet('timing');
            }}
            className="flex-row items-center">
            <Ionicons
              name="sunny-outline"
              size={13}
              color={hasTimingFilter ? '#E23744' : '#64748B'}
            />
            <Text
              className={`ml-1.5 font-semibold text-xs ${
                hasTimingFilter ? 'text-[#E23744]' : 'text-[#1E293B]'
              }`}>
              {timingSummaryLabel}
            </Text>
            {!hasTimingFilter && (
              <Ionicons
                name="chevron-down"
                size={12}
                color="#475569"
                style={{ marginLeft: 3 }}
              />
            )}
          </TouchableOpacity>
          {hasTimingFilter && (
            <TouchableOpacity
              activeOpacity={0.75}
              hitSlop={{ top: 8, bottom: 8, left: 6, right: 8 }}
              onPress={() =>
                toggleWithHaptic(() => ({
                  ...filters,
                  timeSlots: [],
                }))
              }
              style={{ marginLeft: 5 }}>
              <Ionicons name="close-circle" size={14} color="#E23744" />
            </TouchableOpacity>
          )}
        </View>

        {/* Quick 1-Tap Filter Chips */}
        {quickChips.map((chip) => (
          <TouchableOpacity
            key={chip.key}
            activeOpacity={0.8}
            onPress={chip.onPress}
            className={`mr-2 flex-row items-center rounded-xl border ${
              chip.active
                ? 'border-[#E23744] bg-[#FFEAEF]'
                : 'border-[#E2E8F0] bg-white'
            }`}
            style={[chipPadding, chipShadow]}>
            <Ionicons
              name={chip.icon}
              size={13}
              color={
                chip.active
                  ? '#E23744'
                  : chip.key === 'within2km'
                    ? '#16A34A'
                    : chip.key === 'rated4'
                      ? '#F59E0B'
                      : '#64748B'
              }
            />
            <Text
              className={`ml-1.5 font-semibold text-xs ${
                chip.active ? 'text-[#E23744]' : 'text-[#1E293B]'
              }`}>
              {chip.label}
            </Text>
            {chip.active && (
              <Ionicons
                name="close"
                size={12}
                color="#E23744"
                style={{ marginLeft: 4 }}
              />
            )}
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}
