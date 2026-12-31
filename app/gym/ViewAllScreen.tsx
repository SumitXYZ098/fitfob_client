import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  RefreshControl,
  StatusBar,
} from 'react-native';
import { Ionicons, Feather } from '@expo/vector-icons';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Svg, { Path, Polygon, Line, Circle } from 'react-native-svg';
import * as Location from 'expo-location';
import CategoryPillItem, { CATEGORIES } from '@/components/CategoryPillItem';
import { useNearbyGyms, useGetFavorites, extractFavoriteIds } from '@/hook/useClient';
import { useLocationStore } from '@/store/useLocationStore';
import { getBottomSheetPadding } from '@/utility/safeArea';
import {
  applyGymFilters,
  DEFAULT_GYM_FILTERS,
  GymFilterState,
  serializeTimeSlots,
} from '@/utility/gymFilters';
import GymQuickFilterBar from '@/components/modules/GymQuickFilterBar';
import GymFiltersSheet, { FilterTabId } from '@/components/modules/GymFiltersSheet';
import GymCard, {
  GymCardSkeleton,
  GymItem,
  gymMatchesCategory,
  mapClubOwnerToGym,
} from '@/components/GymCard';

export { GymItem };
// ─── ViewAllScreen Component ──────────────────────────────────────────────


export default function ViewAllScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [categoryAnimTrigger, setCategoryAnimTrigger] = useState<{ id: string; time: number }>({
    id: 'All',
    time: 0,
  });

  const handleSelectCategory = (catId: string) => {
    if (selectedCategory === catId) {
      setSelectedCategory('All');
      setCategoryAnimTrigger({ id: 'All', time: Date.now() });
    } else {
      setSelectedCategory(catId);
      setCategoryAnimTrigger({ id: catId, time: Date.now() });
    }
  };
  const [searchQuery, setSearchQuery] = useState('');
  const [favorites, setFavorites] = useState<{ [key: string]: boolean }>({});
  const { data: favoritesData } = useGetFavorites();
  const favoriteIds = useMemo(() => extractFavoriteIds(favoritesData), [favoritesData]);
  const [isFilterModalVisible, setIsFilterModalVisible] = useState(false);
  const [filterInitialTab, setFilterInitialTab] = useState<FilterTabId>('timing');
  const [filters, setFilters] = useState<GymFilterState>(DEFAULT_GYM_FILTERS);

  const {
    coords,
    searchRadius,
    isLocationSet,
    setLocation,
    setSearchRadius,
    initializeLocation,
  } = useLocationStore();
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    initializeLocation();
  }, [initializeLocation]);

  // Auto-detect user GPS location on first load if no location has been set yet
  useEffect(() => {
    if (isLocationSet) return;
    let isMounted = true;
    (async () => {
      try {
        const { status } = await Location.getForegroundPermissionsAsync();
        if (status === 'granted') {
          const fresh = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
          if (fresh && isMounted) {
            let detectedCity = '';
            try {
              const [geo] = await Location.reverseGeocodeAsync({
                latitude: fresh.coords.latitude,
                longitude: fresh.coords.longitude,
              });
              if (geo?.city) detectedCity = geo.city.toLowerCase();
            } catch {
              // ignore reverse geocode failure
            }
            setLocation({
              latitude: fresh.coords.latitude,
              longitude: fresh.coords.longitude,
              ...(detectedCity ? { city: detectedCity } : {}),
            });
          }
        }
      } catch (e) {
        // Location fallback
      }
    })();
    return () => {
      isMounted = false;
    };
  }, [isLocationSet, setLocation]);

  const activeTimeSlot = useMemo(
    () => serializeTimeSlots(filters.timeSlots),
    [filters.timeSlots]
  );

  // Hook to fetch nearby gyms from backend endpoint: /api/club-owners/search
  const {
    data: nearbyData,
    isLoading,
    isPending,
    refetch,
  } = useNearbyGyms({
    latitude: coords.latitude,
    longitude: coords.longitude,
    radius: searchRadius,
    timeSlot: activeTimeSlot,
  });

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refetch();
    } finally {
      setRefreshing(false);
    }
  }, [refetch]);

  const rawGyms: GymItem[] = useMemo(() => {
    if (!nearbyData) return [];

    const rawList = Array.isArray(nearbyData)
      ? nearbyData
      : Array.isArray(nearbyData?.data)
        ? nearbyData.data
        : Array.isArray(nearbyData?.clubs)
          ? nearbyData.clubs
          : Array.isArray(nearbyData?.results)
            ? nearbyData.results
            : [];

    return rawList.map((item: any) => mapClubOwnerToGym(item, coords));
  }, [nearbyData, coords]);

  const toggleFavorite = (id: string) => {
    setFavorites((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const effectiveRadius = filters.maxDistanceKm ?? searchRadius;

  const handleApplyFilters = (nextFilters: GymFilterState) => {
    setFilters(nextFilters);
    if (nextFilters.maxDistanceKm !== null && nextFilters.maxDistanceKm > searchRadius) {
      setSearchRadius(nextFilters.maxDistanceKm);
    }
  };

  // Filter by radius, practical filters & sort (matching category cards appear first!)
  const filteredGyms = useMemo(() => {
    return applyGymFilters({
      gyms: rawGyms,
      filters,
      searchRadius: effectiveRadius,
      selectedCategory,
      searchQuery,
    });
  }, [rawGyms, filters, effectiveRadius, selectedCategory, searchQuery]);

  return (
    <SafeAreaView className="flex-1 bg-[#FAF7F8]" edges={['top']}>
      <StatusBar barStyle="dark-content" />
      {/* 1. Header Bar with Back Button & Search */}
      <View className="flex-row items-center px-4 pb-2 pt-2">
        <TouchableOpacity
          onPress={() => router.back()}
          className="mr-2 h-10 w-10 items-center justify-center rounded-full bg-white"
          style={{
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 1 },
            shadowOpacity: 0.08,
            shadowRadius: 2,
            elevation: 2,
          }}
          activeOpacity={0.7}>
          <Ionicons name="chevron-back" size={22} color="#1F2937" />
        </TouchableOpacity>

        <View
          className="flex-1 flex-row items-center rounded-full border border-[#E5E7EB] bg-white pl-4 pr-1.5 py-1"
          style={{
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 1 },
            shadowOpacity: 0.06,
            shadowRadius: 2,
            elevation: 1,
          }}>
          <TextInput
            placeholder="Search gyms, yoga...."
            placeholderTextColor="#9CA3AF"
            value={searchQuery}
            onChangeText={setSearchQuery}
            className="font-regular flex-1 py-1.5 pr-2 text-sm text-darkText"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity
              onPress={() => setSearchQuery('')}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              className="mr-1 p-1">
              <Ionicons name="close-circle" size={18} color="#9CA3AF" />
            </TouchableOpacity>
          )}
          <TouchableOpacity className="h-9 w-9 items-center justify-center rounded-full bg-[#E23744]">
            <Feather name="search" size={16} color="#FFF" />
          </TouchableOpacity>
        </View>
      </View>

      {/* 2. Category Horizontal Scroll */}
      <View className="my-2.5">
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16 }}>
          {CATEGORIES.map((cat) => (
            <CategoryPillItem
              key={cat.id}
              cat={cat}
              isSelected={selectedCategory === cat.id}
              animTrigger={categoryAnimTrigger.id === cat.id ? categoryAnimTrigger.time : 0}
              onPress={() => handleSelectCategory(cat.id)}
            />
          ))}
        </ScrollView>
      </View>

      {/* 2.5 Quick Filter Chips */}
      <GymQuickFilterBar
        filters={filters}
        onChangeFilters={handleApplyFilters}
        onOpenSheet={(tab) => {
          setFilterInitialTab(tab || 'timing');
          setIsFilterModalVisible(true);
        }}
        containerStyle={{ marginBottom: 8 }}
      />

      {/* 3. Section Header */}
      <View className="mb-3 flex-row items-center justify-between px-4">
        <Text className="font-bold text-xl text-darkText">Nearby gyms</Text>
        <Text className="font-regular text-xs text-slate-400">
          {filteredGyms.length} within {effectiveRadius} km
        </Text>
      </View>

      {/* 4. Content: Gym List */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#E23744']}
            tintColor="#E23744"
          />
        }
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingBottom: Math.max(insets.bottom + 92, 110),
        }}>
        {(isLoading || (isPending && !nearbyData)) ? (
          <View style={{ width: '100%' }}>
            <GymCardSkeleton />
            <GymCardSkeleton />
            <GymCardSkeleton />
          </View>
        ) : filteredGyms.length === 0 ? (
          <View
            className="my-6 items-center justify-center rounded-3xl border border-slate-100 bg-white p-6"
            style={{
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 1 },
              shadowOpacity: 0.06,
              shadowRadius: 3,
              elevation: 2,
            }}>
            <Image
              source={require('@/assets/images/empty-gyms.png')}
              style={{ width: 180, height: 180, borderRadius: 24 }}
              resizeMode="contain"
            />
            <Text className="mt-3 text-center font-bold text-lg text-darkText">
              {filters.timeSlots.length > 0
                ? 'No gyms open in the selected timing slot'
                : 'No Gyms Found Nearby'}
            </Text>
            <Text className="mt-1 px-4 text-center font-regular text-xs text-secondaryText leading-5">
              {filters.timeSlots.length > 0
                ? 'Try picking another timing slot or clear the filter to load all nearby gyms.'
                : 'No fitness clubs found matching your selected category or filters. Try resetting filters or choosing another city.'}
            </Text>
            <TouchableOpacity
              onPress={() => {
                if (filters.timeSlots.length > 0 && rawGyms.length === 0) {
                  setFilters((prev) => ({ ...prev, timeSlots: [] }));
                } else {
                  setSearchQuery('');
                  setSelectedCategory('All');
                  setFilters(DEFAULT_GYM_FILTERS);
                }
              }}
              activeOpacity={0.85}
              className="mt-5 rounded-full bg-[#E23744] px-6 py-2.5"
              style={{
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 1 },
                shadowOpacity: 0.08,
                shadowRadius: 2,
                elevation: 1,
              }}>
              <Text className="font-semibold text-xs text-white">
                {filters.timeSlots.length > 0 ? 'Clear Filter' : 'Reset Filters'}
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          filteredGyms.map((gym) => {
            const isTopMatch =
              selectedCategory !== 'All' && gymMatchesCategory(gym, selectedCategory);
            const isGymFav =
              favorites[gym.id] !== undefined
                ? favorites[gym.id]
                : favoriteIds.has(String(gym.documentId || gym.id));
            return (
              <GymCard
                key={gym.id}
                gym={gym}
                isTopMatch={isTopMatch}
                selectedCategory={selectedCategory}
                isFav={isGymFav}
                onToggleFavorite={() => toggleFavorite(gym.id)}
              />
            );
          })
        )}
      </ScrollView>

      {/* 5. Floating "Map View" Button */}
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={() => router.push('/gym/Mapviewscreen' as any)}
        className="absolute self-center z-30 flex-row items-center rounded-full bg-[#E23744] px-6 py-3"
        style={{
          bottom: getBottomSheetPadding(insets.bottom),
          shadowColor: '#E23744',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.35,
          shadowRadius: 8,
          elevation: 6,
        }}>
        {/* Custom Map with Pin SVG */}
        <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
          <Polygon
            points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Line x1="8" y1="2" x2="8" y2="18" stroke="#FFFFFF" strokeWidth="2" />
          <Line x1="16" y1="6" x2="16" y2="22" stroke="#FFFFFF" strokeWidth="2" />
          <Circle cx="12" cy="11" r="2" fill="#FFFFFF" />
        </Svg>
        <Text className="ml-2 font-bold text-base text-white">Map View</Text>
      </TouchableOpacity>

      {/* 6. Practical Filters & Sorting Sheet */}
      <GymFiltersSheet
        visible={isFilterModalVisible}
        filters={filters}
        allGyms={rawGyms}
        searchRadius={searchRadius}
        selectedCategory={selectedCategory}
        searchQuery={searchQuery}
        initialTab={filterInitialTab}
        onClose={() => setIsFilterModalVisible(false)}
        onApply={handleApplyFilters}
      />
    </SafeAreaView>
  );
}
