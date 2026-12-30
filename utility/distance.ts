export interface Coordinates {
  latitude: number;
  longitude: number;
}

/**
 * Parse a latitude/longitude value into a finite number if valid.
 */
export function parseCoordinate(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const num = typeof val === 'number' ? val : Number(String(val).trim());
  return Number.isFinite(num) ? num : null;
}

/**
 * Validate a coordinate pair and reject placeholder (0, 0) / out-of-range values.
 */
export function isValidCoordinate(lat: unknown, lng: unknown): boolean {
  const parsedLat = parseCoordinate(lat);
  const parsedLng = parseCoordinate(lng);
  if (parsedLat === null || parsedLng === null) return false;
  if (parsedLat < -90 || parsedLat > 90 || parsedLng < -180 || parsedLng > 180) return false;
  if (parsedLat === 0 && parsedLng === 0) return false;
  return true;
}

/**
 * Extract valid gym coordinates from common API field shapes without fake fallbacks.
 */
export function extractGymCoordinates(data: any): Coordinates | undefined {
  if (!data || typeof data !== 'object') return undefined;
  const rawLat =
    data.latitude ?? data.lat ?? data.location?.latitude ?? data.location?.lat;
  const rawLng =
    data.longitude ?? data.lng ?? data.location?.longitude ?? data.location?.lng;

  const lat = parseCoordinate(rawLat);
  const lng = parseCoordinate(rawLng);
  if (lat === null || lng === null || !isValidCoordinate(lat, lng)) {
    return undefined;
  }
  return { latitude: lat, longitude: lng };
}

/**
 * Calculate straight-line Haversine distance in kilometers (rounded to 1 decimal).
 */
export function calculateDistanceKm(
  lat1: unknown,
  lon1: unknown,
  lat2: unknown,
  lon2: unknown
): number | null {
  if (!isValidCoordinate(lat1, lon1) || !isValidCoordinate(lat2, lon2)) {
    return null;
  }
  const pLat1 = parseCoordinate(lat1)!;
  const pLon1 = parseCoordinate(lon1)!;
  const pLat2 = parseCoordinate(lat2)!;
  const pLon2 = parseCoordinate(lon2)!;

  const R = 6371; // Earth's radius in km
  const dLat = ((pLat2 - pLat1) * Math.PI) / 180;
  const dLon = ((pLon2 - pLon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((pLat1 * Math.PI) / 180) *
      Math.cos((pLat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(1));
}

/**
 * Format a kilometer value consistently (e.g. "1.4 km" or "0.0 km").
 */
export function formatDistanceKm(km: number): string {
  const safeKm = Math.max(0, km);
  return `${safeKm.toFixed(1)} km`;
}

/**
 * Resolve gym coordinates, numeric distance in km, and display label.
 * Prefers valid backend-supplied distance and falls back to client-side Haversine.
 */
export function resolveGymLocationAndDistance(
  data: any,
  userCoords?: { latitude?: number | null; longitude?: number | null } | null
): {
  coordinate?: Coordinates;
  distanceKm: number | null;
  distance?: string;
} {
  const coordinate = extractGymCoordinates(data);

  if (data && data.distance !== undefined && data.distance !== null && data.distance !== '') {
    const rawStr = String(data.distance).trim();
    const parsed = typeof data.distance === 'number' ? data.distance : parseFloat(rawStr);
    if (Number.isFinite(parsed) && parsed >= 0) {
      const unitStr = String(data.distanceUnit || '').trim().toLowerCase();
      const inMeters =
        unitStr === 'm' ||
        unitStr === 'meter' ||
        unitStr === 'meters' ||
        (!unitStr && /\bm\b/i.test(rawStr) && !/\bkm\b/i.test(rawStr));
      const kmValue = inMeters ? parsed / 1000 : parsed;
      const roundedKm = Number(kmValue.toFixed(1));
      return {
        coordinate,
        distanceKm: roundedKm,
        distance: formatDistanceKm(roundedKm),
      };
    }
  }

  if (
    coordinate &&
    userCoords &&
    isValidCoordinate(userCoords.latitude, userCoords.longitude)
  ) {
    const calculatedKm = calculateDistanceKm(
      userCoords.latitude,
      userCoords.longitude,
      coordinate.latitude,
      coordinate.longitude
    );
    if (calculatedKm !== null) {
      return {
        coordinate,
        distanceKm: calculatedKm,
        distance: formatDistanceKm(calculatedKm),
      };
    }
  }

  return {
    coordinate,
    distanceKm: null,
    distance: undefined,
  };
}

/**
 * Sort gyms ascending by distanceKm, placing gyms without coordinates at the end.
 */
export function sortGymsByNearest<T extends { distanceKm?: number | null }>(gyms: T[]): T[] {
  return [...gyms].sort((a, b) => {
    const aDist =
      typeof a.distanceKm === 'number' && Number.isFinite(a.distanceKm)
        ? a.distanceKm
        : Number.MAX_SAFE_INTEGER;
    const bDist =
      typeof b.distanceKm === 'number' && Number.isFinite(b.distanceKm)
        ? b.distanceKm
        : Number.MAX_SAFE_INTEGER;
    return aDist - bDist;
  });
}
