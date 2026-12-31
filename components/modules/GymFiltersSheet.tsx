import React, { useMemo, useRef, useState } from 'react';
import {
  Modal,
  ScrollView,
  type ScrollViewInstance,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { GymItem } from '@/components/GymCard';
import { getBottomSheetPadding } from '@/utility/safeArea';
import {
  AMENITY_FILTER_OPTIONS,
  applyGymFilters,
  BUDGET_FILTER_OPTIONS,
  countActiveGymFilters,
  DEFAULT_GYM_FILTERS,
  DISTANCE_FILTER_OPTIONS,
  GymFilterState,
  GymTimeSlot,
  RATING_FILTER_OPTIONS,
  SORT_OPTIONS,
  TIME_SLOT_OPTIONS,
} from '@/utility/gymFilters';

export type FilterTabId =
  | 'timing'
  | 'sort'
  | 'distance'
  | 'budget'
  | 'rating'
  | 'amenities'
  | 'trust';

const FILTER_TABS: {
  id: FilterTabId;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { id: 'timing', label: 'Timing', icon: 'sunny-outline' },
  { id: 'sort', label: 'Sort By', icon: 'swap-vertical-outline' },
  { id: 'distance', label: 'Distance', icon: 'navigate-outline' },
  { id: 'budget', label: 'Budget', icon: 'pricetag-outline' },
  { id: 'rating', label: 'Rating', icon: 'star-outline' },
  { id: 'amenities', label: 'Amenities', icon: 'fitness-outline' },
  { id: 'trust', label: 'Trust & Open', icon: 'shield-checkmark-outline' },
];

interface GymFiltersSheetProps {
  visible: boolean;
  filters: GymFilterState;
  allGyms: GymItem[];
  searchRadius: number;
  selectedCategory?: string;
  searchQuery?: string;
  initialTab?: FilterTabId;
  onClose: () => void;
  onApply: (nextFilters: GymFilterState) => void;
}

export default function GymFiltersSheet(props: GymFiltersSheetProps) {
  if (!props.visible) {
    return null;
  }
  return <GymFiltersSheetContent {...props} />;
}

function GymFiltersSheetContent({
  visible,
  filters,
  allGyms,
  searchRadius,
  selectedCategory = 'All',
  searchQuery = '',
  initialTab = 'timing',
  onClose,
  onApply,
}: GymFiltersSheetProps) {
  const insets = useSafeAreaInsets();
  const { height: screenHeight } = useWindowDimensions();
  const rightScrollRef = useRef<ScrollViewInstance>(null);
  const sectionOffsetsRef = useRef<Record<FilterTabId, number>>({
    timing: 0,
    sort: 0,
    distance: 0,
    budget: 0,
    rating: 0,
    amenities: 0,
    trust: 0,
  });

  const [activeTab, setActiveTab] = useState<FilterTabId>(initialTab);
  const [draft, setDraft] = useState<GymFilterState>(filters);

  const draftActiveCount = countActiveGymFilters(draft);
  const timingSelectionChanged =
    draft.timeSlots.join(',') !== filters.timeSlots.join(',');

  const previewMatches = useMemo(() => {
    const effectiveRadius =
      draft.maxDistanceKm !== null ? draft.maxDistanceKm : searchRadius;
    return applyGymFilters({
      gyms: allGyms,
      filters: draft,
      searchRadius: effectiveRadius,
      selectedCategory,
      searchQuery,
    });
  }, [allGyms, draft, searchRadius, selectedCategory, searchQuery]);

  const handleSelectTab = (tabId: FilterTabId) => {
    setActiveTab(tabId);
    Haptics.selectionAsync().catch(() => {});
    const y = sectionOffsetsRef.current[tabId] ?? 0;
    rightScrollRef.current?.scrollTo({ y: Math.max(0, y - 8), animated: true });
  };

  const toggleTimeSlot = (slot: GymTimeSlot) => {
    Haptics.selectionAsync().catch(() => {});
    setDraft((prev) => {
      const exists = prev.timeSlots.includes(slot);
      return {
        ...prev,
        timeSlots: exists
          ? prev.timeSlots.filter((s) => s !== slot)
          : [...prev.timeSlots, slot],
      };
    });
  };

  const toggleAmenity = (amenityId: string) => {
    Haptics.selectionAsync().catch(() => {});
    setDraft((prev) => {
      const exists = prev.amenities.includes(amenityId);
      return {
        ...prev,
        amenities: exists
          ? prev.amenities.filter((a) => a !== amenityId)
          : [...prev.amenities, amenityId],
      };
    });
  };

  const handleClearAll = () => {
    Haptics.selectionAsync().catch(() => {});
    setDraft(DEFAULT_GYM_FILTERS);
  };

  const sheetMaxHeight = Math.round(screenHeight * 0.78);

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="slide"
      onRequestClose={onClose}>
      <View className="flex-1 justify-end" style={{ backgroundColor: 'rgba(15, 23, 42, 0.48)' }}>
        <TouchableOpacity
          activeOpacity={1}
          onPress={onClose}
          className="flex-1"
        />

        <View
          style={{ maxHeight: sheetMaxHeight }}
          className="overflow-hidden rounded-t-[28px] bg-white">
          {/* Header */}
          <View className="flex-row items-center justify-between border-b border-slate-100 px-5 pb-3.5 pt-4">
            <View className="flex-row items-center">
              <Text className="font-bold text-lg text-[#0F172A]">
                Filters and sorting
              </Text>
              {draftActiveCount > 0 && (
                <View
                  style={{
                    marginLeft: 8,
                    minWidth: 22,
                    height: 22,
                    borderRadius: 11,
                    paddingHorizontal: 6,
                    backgroundColor: '#FFEAEF',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                  <Text
                    style={{
                      fontSize: 12,
                      lineHeight: 14,
                      fontWeight: '700',
                      color: '#E23744',
                      includeFontPadding: false,
                      textAlign: 'center',
                    }}>
                    {draftActiveCount}
                  </Text>
                </View>
              )}
            </View>

            <View className="flex-row items-center gap-3">
              <TouchableOpacity
                onPress={handleClearAll}
                disabled={draftActiveCount === 0}
                activeOpacity={0.7}>
                <Text
                  className={`font-semibold text-sm ${
                    draftActiveCount > 0 ? 'text-[#E23744]' : 'text-slate-300'
                  }`}>
                  Clear
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={onClose}
                activeOpacity={0.7}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                className="h-8 w-8 items-center justify-center rounded-full bg-slate-100">
                <Ionicons name="close" size={18} color="#475569" />
              </TouchableOpacity>
            </View>
          </View>

          {/* 2-Column Body (Left Rail + Right Options Pane) */}
          <View className="flex-row" style={{ height: Math.round(screenHeight * 0.54) }}>
            {/* Left Sidebar Rail */}
            <View className="w-[106px] border-r border-slate-100 bg-white">
              <ScrollView showsVerticalScrollIndicator={false}>
                {FILTER_TABS.map((tab) => {
                  const isActive = activeTab === tab.id;
                  return (
                    <TouchableOpacity
                      key={tab.id}
                      activeOpacity={0.75}
                      onPress={() => handleSelectTab(tab.id)}
                      className={`relative items-center justify-center border-b border-slate-50 px-2 py-4 ${
                        isActive ? 'bg-[#FFF5F7]' : 'bg-white'
                      }`}>
                      {isActive && (
                        <View
                          style={{
                            position: 'absolute',
                            left: 0,
                            top: 8,
                            bottom: 8,
                            width: 3.5,
                            borderTopRightRadius: 4,
                            borderBottomRightRadius: 4,
                            backgroundColor: '#E23744',
                          }}
                        />
                      )}
                      <Ionicons
                        name={tab.icon}
                        size={19}
                        color={isActive ? '#E23744' : '#64748B'}
                      />
                      <Text
                        className={`mt-1 text-center text-[11px] ${
                          isActive
                            ? 'font-bold text-[#E23744]'
                            : 'font-medium text-slate-600'
                        }`}
                        numberOfLines={2}>
                        {tab.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>

            {/* Right Scrollable Options Panel */}
            <ScrollView
              ref={rightScrollRef}
              showsVerticalScrollIndicator={false}
              className="flex-1 bg-[#F8FAFC]"
              contentContainerStyle={{ padding: 12, paddingBottom: 24 }}>
              {/* 0. Filter by Timing */}
              <View
                onLayout={(e) => {
                  sectionOffsetsRef.current.timing = e.nativeEvent.layout.y;
                  if (initialTab === 'timing' && activeTab === 'timing') {
                    rightScrollRef.current?.scrollTo({ y: 0, animated: false });
                  }
                }}
                className="mb-3 rounded-2xl border border-slate-100 bg-white p-3.5">
                <View className="mb-1 flex-row items-center justify-between">
                  <Text className="font-bold text-sm text-[#0F172A]">
                    Filter by Timing
                  </Text>
                  {draft.timeSlots.length > 0 && (
                    <View className="rounded-full bg-[#FFEAEF] px-2 py-0.5">
                      <Text className="font-bold text-[10px] text-[#E23744]">
                        {draft.timeSlots.length} selected
                      </Text>
                    </View>
                  )}
                </View>
                <Text className="mb-2.5 font-regular text-[11px] text-slate-400">
                  Select one or more preferred slots
                </Text>
                <View className="flex-row flex-wrap">
                  {TIME_SLOT_OPTIONS.map((slot) => {
                    const selected = draft.timeSlots.includes(slot.value);
                    return (
                      <TouchableOpacity
                        key={slot.value}
                        activeOpacity={0.8}
                        onPress={() => toggleTimeSlot(slot.value)}
                        className={`mb-2 mr-2 flex-row items-center rounded-full border px-3.5 py-2 ${
                          selected
                            ? 'border-[#E23744] bg-[#FFEAEF]'
                            : 'border-slate-200 bg-white'
                        }`}>
                        <Text
                          className={`text-xs ${
                            selected
                              ? 'font-bold text-[#E23744]'
                              : 'font-medium text-slate-700'
                          }`}>
                          {slot.label}
                        </Text>
                        {selected && (
                          <Ionicons
                            name="checkmark"
                            size={13}
                            color="#E23744"
                            style={{ marginLeft: 4 }}
                          />
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* 1. Sort By */}
              <View
                onLayout={(e) => {
                  sectionOffsetsRef.current.sort = e.nativeEvent.layout.y;
                }}
                className="mb-3 rounded-2xl border border-slate-100 bg-white p-3.5">
                <Text className="mb-2.5 font-bold text-sm text-[#0F172A]">Sort by</Text>
                <View className="flex-row flex-wrap">
                  {SORT_OPTIONS.map((opt) => {
                    const selected = draft.sortBy === opt.value;
                    return (
                      <TouchableOpacity
                        key={opt.value}
                        activeOpacity={0.8}
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          setDraft((prev) => ({ ...prev, sortBy: opt.value }));
                        }}
                        className={`mb-2 mr-2 rounded-xl border px-3 py-2 ${
                          selected
                            ? 'border-[#E23744] bg-[#FFEAEF]'
                            : 'border-slate-200 bg-white'
                        }`}>
                        <Text
                          className={`text-xs ${
                            selected
                              ? 'font-bold text-[#E23744]'
                              : 'font-medium text-slate-700'
                          }`}>
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* 2. Distance */}
              <View
                onLayout={(e) => {
                  sectionOffsetsRef.current.distance = e.nativeEvent.layout.y;
                }}
                className="mb-3 rounded-2xl border border-slate-100 bg-white p-3.5">
                <Text className="mb-1 font-bold text-sm text-[#0F172A]">
                  Distance from location
                </Text>
                <Text className="mb-2.5 font-regular text-[11px] text-slate-400">
                  Active range: {draft.maxDistanceKm ?? searchRadius} km
                </Text>
                <View className="flex-row flex-wrap">
                  {DISTANCE_FILTER_OPTIONS.map((opt) => {
                    const effectiveRadius = draft.maxDistanceKm ?? searchRadius;
                    const selected = effectiveRadius === opt.value;
                    return (
                      <TouchableOpacity
                        key={opt.value}
                        activeOpacity={0.8}
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          setDraft((prev) => ({
                            ...prev,
                            maxDistanceKm:
                              prev.maxDistanceKm === opt.value ? null : opt.value,
                          }));
                        }}
                        className={`mb-2 mr-2 flex-row items-center rounded-xl border px-3 py-2 ${
                          selected
                            ? 'border-[#E23744] bg-[#FFEAEF]'
                            : 'border-slate-200 bg-white'
                        }`}>
                        <Ionicons
                          name="navigate-outline"
                          size={12}
                          color={selected ? '#E23744' : '#64748B'}
                        />
                        <Text
                          className={`ml-1.5 text-xs ${
                            selected
                              ? 'font-bold text-[#E23744]'
                              : 'font-medium text-slate-700'
                          }`}>
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* 3. Monthly Budget */}
              <View
                onLayout={(e) => {
                  sectionOffsetsRef.current.budget = e.nativeEvent.layout.y;
                }}
                className="mb-3 rounded-2xl border border-slate-100 bg-white p-3.5">
                <Text className="mb-2.5 font-bold text-sm text-[#0F172A]">
                  Monthly Budget
                </Text>
                <View className="flex-row flex-wrap">
                  {BUDGET_FILTER_OPTIONS.map((opt) => {
                    const selected = draft.maxPrice === opt.value;
                    return (
                      <TouchableOpacity
                        key={String(opt.value)}
                        activeOpacity={0.8}
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          setDraft((prev) => ({ ...prev, maxPrice: opt.value }));
                        }}
                        className={`mb-2 mr-2 rounded-xl border px-3 py-2 ${
                          selected
                            ? 'border-[#E23744] bg-[#FFEAEF]'
                            : 'border-slate-200 bg-white'
                        }`}>
                        <Text
                          className={`text-xs ${
                            selected
                              ? 'font-bold text-[#E23744]'
                              : 'font-medium text-slate-700'
                          }`}>
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* 4. Gym Rating */}
              <View
                onLayout={(e) => {
                  sectionOffsetsRef.current.rating = e.nativeEvent.layout.y;
                }}
                className="mb-3 rounded-2xl border border-slate-100 bg-white p-3.5">
                <Text className="mb-2.5 font-bold text-sm text-[#0F172A]">
                  Gym Rating
                </Text>
                <View className="flex-row flex-wrap">
                  {RATING_FILTER_OPTIONS.map((opt) => {
                    const selected = draft.minRating === opt.value;
                    return (
                      <TouchableOpacity
                        key={String(opt.value)}
                        activeOpacity={0.8}
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          setDraft((prev) => ({ ...prev, minRating: opt.value }));
                        }}
                        className={`mb-2 mr-2 flex-row items-center rounded-xl border px-3 py-2 ${
                          selected
                            ? 'border-[#E23744] bg-[#FFEAEF]'
                            : 'border-slate-200 bg-white'
                        }`}>
                        {opt.value !== null && (
                          <Ionicons
                            name="star"
                            size={12}
                            color={selected ? '#E23744' : '#F59E0B'}
                            style={{ marginRight: 4 }}
                          />
                        )}
                        <Text
                          className={`text-xs ${
                            selected
                              ? 'font-bold text-[#E23744]'
                              : 'font-medium text-slate-700'
                          }`}>
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* 5. Amenities */}
              <View
                onLayout={(e) => {
                  sectionOffsetsRef.current.amenities = e.nativeEvent.layout.y;
                }}
                className="mb-3 rounded-2xl border border-slate-100 bg-white p-3.5">
                <Text className="mb-2.5 font-bold text-sm text-[#0F172A]">
                  Amenities
                </Text>
                <View className="flex-row flex-wrap">
                  {AMENITY_FILTER_OPTIONS.map((amenity) => {
                    const selected = draft.amenities.includes(amenity.id);
                    return (
                      <TouchableOpacity
                        key={amenity.id}
                        activeOpacity={0.8}
                        onPress={() => toggleAmenity(amenity.id)}
                        className={`mb-2 mr-2 rounded-xl border px-3 py-2 ${
                          selected
                            ? 'border-[#E23744] bg-[#FFEAEF]'
                            : 'border-slate-200 bg-white'
                        }`}>
                        <Text
                          className={`text-xs ${
                            selected
                              ? 'font-bold text-[#E23744]'
                              : 'font-medium text-slate-700'
                          }`}>
                          {amenity.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* 6. Availability & Trust */}
              <View
                onLayout={(e) => {
                  sectionOffsetsRef.current.trust = e.nativeEvent.layout.y;
                }}
                className="rounded-2xl border border-slate-100 bg-white p-3.5">
                <Text className="mb-2.5 font-bold text-sm text-[#0F172A]">
                  Availability & Trust
                </Text>
                <View className="flex-row flex-wrap">
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setDraft((prev) => ({ ...prev, onlyOpen: !prev.onlyOpen }));
                    }}
                    className={`mb-2 mr-2 flex-row items-center rounded-xl border px-3 py-2 ${
                      draft.onlyOpen
                        ? 'border-[#E23744] bg-[#FFEAEF]'
                        : 'border-slate-200 bg-white'
                    }`}>
                    <Ionicons
                      name="time-outline"
                      size={13}
                      color={draft.onlyOpen ? '#E23744' : '#64748B'}
                    />
                    <Text
                      className={`ml-1.5 text-xs ${
                        draft.onlyOpen
                          ? 'font-bold text-[#E23744]'
                          : 'font-medium text-slate-700'
                      }`}>
                      Open Now
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setDraft((prev) => ({
                        ...prev,
                        onlyVerified: !prev.onlyVerified,
                      }));
                    }}
                    className={`mb-2 mr-2 flex-row items-center rounded-xl border px-3 py-2 ${
                      draft.onlyVerified
                        ? 'border-[#E23744] bg-[#FFEAEF]'
                        : 'border-slate-200 bg-white'
                    }`}>
                    <Ionicons
                      name="shield-checkmark-outline"
                      size={13}
                      color={draft.onlyVerified ? '#E23744' : '#64748B'}
                    />
                    <Text
                      className={`ml-1.5 text-xs ${
                        draft.onlyVerified
                          ? 'font-bold text-[#E23744]'
                          : 'font-medium text-slate-700'
                      }`}>
                      FitFob Verified
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </ScrollView>
          </View>

          {/* Sticky Bottom Action Bar */}
          <View
            style={{ paddingBottom: getBottomSheetPadding(insets.bottom) }}
            className="flex-row items-center border-t border-slate-100 bg-white px-5 pt-3">
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setDraft(DEFAULT_GYM_FILTERS);
                onApply(DEFAULT_GYM_FILTERS);
                onClose();
              }}
              className="mr-3 flex-1 items-center justify-center rounded-2xl border border-slate-200 py-3.5">
              <Text className="font-bold text-sm text-[#0F172A]">Reset</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                onApply(draft);
                onClose();
              }}
              className="flex-[1.5] items-center justify-center rounded-2xl bg-[#E23744] py-3.5 shadow-sm">
              <Text className="font-bold text-sm text-white">
                {timingSelectionChanged || draft.timeSlots.length > 0
                  ? 'Apply Filter'
                  : previewMatches.length === 1
                    ? 'Apply Filter (1 gym)'
                    : `Apply Filter (${previewMatches.length})`}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}
