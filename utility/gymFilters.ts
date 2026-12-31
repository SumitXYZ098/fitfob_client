import { GymItem, gymMatchesCategory, getHolidayInfo } from '@/components/GymCard';
import { sortGymsByNearest } from '@/utility/distance';

export type GymSortOption = 'nearest' | 'price_low' | 'price_high' | 'rating_high';
export type GymTimeSlot = 'morning' | 'afternoon' | 'evening';

export interface GymFilterState {
  sortBy: GymSortOption;
  timeSlots: GymTimeSlot[];
  maxDistanceKm: number | null;
  maxPrice: number | null;
  minRating: number | null;
  amenities: string[];
  onlyOpen: boolean;
  onlyVerified: boolean;
}

export const DEFAULT_GYM_FILTERS: GymFilterState = {
  sortBy: 'nearest',
  timeSlots: [],
  maxDistanceKm: null,
  maxPrice: null,
  minRating: null,
  amenities: [],
  onlyOpen: false,
  onlyVerified: false,
};

export const TIME_SLOT_OPTIONS: { value: GymTimeSlot; label: string }[] = [
  { value: 'morning', label: 'Morning' },
  { value: 'afternoon', label: 'Afternoon' },
  { value: 'evening', label: 'Evening' },
];

/**
 * Serialize selected timing slots into comma-separated query param (or undefined when empty).
 */
export function serializeTimeSlots(timeSlots: GymTimeSlot[]): string | undefined {
  if (!timeSlots || timeSlots.length === 0) return undefined;
  return timeSlots.join(',');
}

export const SORT_OPTIONS: { value: GymSortOption; label: string }[] = [
  { value: 'nearest', label: 'Nearest First' },
  { value: 'price_low', label: 'Price: Low to High' },
  { value: 'price_high', label: 'Price: High to Low' },
  { value: 'rating_high', label: 'Rating: High to Low' },
];

export const DISTANCE_FILTER_OPTIONS: { value: number; label: string }[] = [
  { value: 2, label: 'Within 2 km' },
  { value: 5, label: 'Within 5 km' },
  { value: 10, label: 'Within 10 km' },
  { value: 20, label: 'Within 20 km' },
];

export const BUDGET_FILTER_OPTIONS: { value: number | null; label: string }[] = [
  { value: null, label: 'Any Budget' },
  { value: 1000, label: 'Under ₹1,000' },
  { value: 1500, label: 'Under ₹1,500' },
  { value: 2500, label: 'Under ₹2,500' },
];

export const RATING_FILTER_OPTIONS: { value: number | null; label: string }[] = [
  { value: null, label: 'Any Rating' },
  { value: 3.5, label: 'Rated 3.5+' },
  { value: 4.0, label: 'Rated 4.0+' },
  { value: 4.5, label: 'Rated 4.5+' },
];

export const AMENITY_FILTER_OPTIONS: { id: string; label: string; keywords: string[] }[] = [
  { id: 'AC', label: 'AC', keywords: ['ac', 'air condition'] },
  { id: 'Parking', label: 'Parking', keywords: ['parking', 'valet'] },
  { id: 'Shower', label: 'Shower', keywords: ['shower', 'bath'] },
  { id: 'Wi-Fi', label: 'Wi-Fi', keywords: ['wi-fi', 'wifi', 'internet'] },
  { id: 'Trainers', label: 'Trainers', keywords: ['trainer', 'coach'] },
  { id: 'Locker', label: 'Locker', keywords: ['locker'] },
  { id: 'Sauna', label: 'Sauna / Steam', keywords: ['sauna', 'steam', 'spa'] },
];

/**
 * Parse numeric monthly price from formatted price string (e.g. "₹1,200/Monthly" -> 1200).
 */
export function parseGymPrice(priceStr?: string): number {
  if (!priceStr) return 0;
  const digits = priceStr.replace(/[^\d]/g, '');
  const parsed = parseInt(digits, 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Parse numeric rating out of rating string (e.g. "4.5/5" -> 4.5).
 */
export function parseGymRating(ratingStr?: string): number {
  if (!ratingStr) return 0;
  const parsed = parseFloat(ratingStr);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Check whether the gym is currently open and not closed today for a full-day holiday.
 */
export function isGymOpenNow(gym: GymItem): boolean {
  if (!gym.isOpen) return false;
  const holiday = getHolidayInfo(gym.holidays);
  if (holiday && holiday.isToday && !holiday.isPartial) {
    return false;
  }
  return true;
}

/**
 * Check if a gym provides all selected amenities.
 */
function matchesSelectedAmenities(gym: GymItem, selectedAmenities: string[]): boolean {
  if (selectedAmenities.length === 0) return true;
  const haystack = [...(gym.amenities || []), ...(gym.services || [])]
    .map((item) => item.toLowerCase());

  return selectedAmenities.every((amenityId) => {
    const config = AMENITY_FILTER_OPTIONS.find((a) => a.id === amenityId);
    const terms = config ? config.keywords : [amenityId.toLowerCase()];
    return haystack.some((entry) => terms.some((kw) => entry.includes(kw)));
  });
}

/**
 * Count active non-default filters for UI badges.
 */
export function countActiveGymFilters(filters: GymFilterState): number {
  let count = 0;
  if (filters.sortBy !== 'nearest') count += 1;
  if (filters.maxDistanceKm !== null) count += 1;
  if (filters.maxPrice !== null) count += 1;
  if (filters.minRating !== null) count += 1;
  if (filters.onlyOpen) count += 1;
  if (filters.onlyVerified) count += 1;
  count += filters.amenities.length;
  count += filters.timeSlots.length;
  return count;
}

export function getSortLabel(sortBy: GymSortOption): string {
  return SORT_OPTIONS.find((opt) => opt.value === sortBy)?.label || 'Nearest First';
}

function sortByOption(items: GymItem[], sortBy: GymSortOption): GymItem[] {
  if (sortBy === 'price_low') {
    return [...items].sort((a, b) => parseGymPrice(a.price) - parseGymPrice(b.price));
  }
  if (sortBy === 'price_high') {
    return [...items].sort((a, b) => parseGymPrice(b.price) - parseGymPrice(a.price));
  }
  if (sortBy === 'rating_high') {
    return [...items].sort((a, b) => parseGymRating(b.rating) - parseGymRating(a.rating));
  }
  return sortGymsByNearest(items);
}

/**
 * Apply search query, distance radius, practical filters, sorting, and category priority.
 */
export function applyGymFilters({
  gyms,
  filters,
  searchRadius,
  selectedCategory = 'All',
  searchQuery = '',
}: {
  gyms: GymItem[];
  filters: GymFilterState;
  searchRadius: number;
  selectedCategory?: string;
  searchQuery?: string;
}): GymItem[] {
  const activeSearch = searchQuery.trim().toLowerCase();
  const effectiveMaxKm =
    filters.maxDistanceKm !== null ? filters.maxDistanceKm : searchRadius;

  let list = gyms.filter((gym) => {
    // 1. Instant Search Query Filter
    if (activeSearch) {
      const inTitle = (gym.title || '').toLowerCase().includes(activeSearch);
      const inCity =
        (gym.city || '').toLowerCase().includes(activeSearch) ||
        (gym.city && activeSearch.includes(gym.city.toLowerCase()));
      const inAddress = (gym.address || '').toLowerCase().includes(activeSearch);
      const inCategory = (gym.category || '').toLowerCase().includes(activeSearch);
      const inCategories = gym.categories?.some((c) => c.toLowerCase().includes(activeSearch));
      const inAmenities = gym.amenities?.some((a) => a.toLowerCase().includes(activeSearch));
      const inServices = gym.services?.some((s) => s.toLowerCase().includes(activeSearch));
      const inDesc = (gym.description || '').toLowerCase().includes(activeSearch);

      if (
        !(
          inTitle ||
          inCity ||
          inAddress ||
          inCategory ||
          inCategories ||
          inAmenities ||
          inServices ||
          inDesc
        )
      ) {
        return false;
      }
    }

    // 2. Distance Filter (km)
    if (typeof gym.distanceKm === 'number' && Number.isFinite(gym.distanceKm)) {
      if (gym.distanceKm > effectiveMaxKm) return false;
    }

    // 3. Open Now
    if (filters.onlyOpen && !isGymOpenNow(gym)) {
      return false;
    }

    // 4. Verified Only
    if (filters.onlyVerified && !gym.isVerified) {
      return false;
    }

    // 5. Monthly Budget Cap
    if (filters.maxPrice !== null) {
      const price = parseGymPrice(gym.price);
      if (price <= 0 || price > filters.maxPrice) return false;
    }

    // 6. Minimum Rating
    if (filters.minRating !== null) {
      if (parseGymRating(gym.rating) < filters.minRating) return false;
    }

    // 7. Amenities
    if (!matchesSelectedAmenities(gym, filters.amenities)) {
      return false;
    }

    return true;
  });

  // Sort results
  if (activeSearch) {
    list = [...list].sort((a, b) => {
      const aName = (a.title || '').toLowerCase();
      const bName = (b.title || '').toLowerCase();
      const aStarts = aName.startsWith(activeSearch);
      const bStarts = bName.startsWith(activeSearch);
      if (aStarts && !bStarts) return -1;
      if (!aStarts && bStarts) return 1;

      const aIncludes = aName.includes(activeSearch);
      const bIncludes = bName.includes(activeSearch);
      if (aIncludes && !bIncludes) return -1;
      if (!aIncludes && bIncludes) return 1;

      const sortedPair = sortByOption([a, b], filters.sortBy);
      return sortedPair[0].id === a.id ? -1 : 1;
    });
  } else {
    list = sortByOption(list, filters.sortBy);
  }

  // Category prioritization (keeps selected category cards first while preserving sort order)
  if (!selectedCategory || selectedCategory === 'All') {
    return list;
  }

  const matching = list.filter((g) => gymMatchesCategory(g, selectedCategory));
  const others = list.filter((g) => !gymMatchesCategory(g, selectedCategory));
  return [...matching, ...others];
}
