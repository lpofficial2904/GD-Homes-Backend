import type { Property } from './properties.ts';
import { localityLabel } from './property-localities.ts';

export type MapPoint = { latitude: number; longitude: number };
export type SearchResult = Property & { distanceKm?: number };
export function hasMapPoint(value: { latitude?: unknown; longitude?: unknown }): value is MapPoint {
  return typeof value.latitude === 'number' && Number.isFinite(value.latitude) && Math.abs(value.latitude) <= 90
    && typeof value.longitude === 'number' && Number.isFinite(value.longitude) && Math.abs(value.longitude) <= 180;
}
// Great-circle distance, not driving distance. City names never stand in for map points.
export function distanceKm(from: MapPoint, to: MapPoint): number {
  const radians = (degrees: number) => degrees * Math.PI / 180;
  const dLat = radians(to.latitude - from.latitude);
  const dLon = radians(to.longitude - from.longitude);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(radians(from.latitude)) * Math.cos(radians(to.latitude)) * Math.sin(dLon / 2) ** 2;
  return 6371.0088 * 2 * Math.atan2(Math.sqrt(Math.min(1, a)), Math.sqrt(Math.max(0, 1 - a)));
}
export type SearchFilters = {
  purpose: string; type: string; query: string; budget: string; sort: string;
  origin?: MapPoint | null; radiusKm?: number; savedIds?: string[]; onlySaved?: boolean; includeAllByDistance?: boolean;
};
export function searchProperties(properties: Property[], filters: SearchFilters): SearchResult[] {
  if (filters.origin && !hasMapPoint(filters.origin)) return [];
  const origin = filters.origin && hasMapPoint(filters.origin) ? filters.origin : null;
  const radius = filters.radiusKm ?? 10;
  if (origin && (!Number.isFinite(radius) || radius <= 0)) return [];
  const results: SearchResult[] = [];
  for (const property of properties) {
    if (filters.purpose !== 'All' && property.purpose !== filters.purpose) continue;
    if (filters.type !== 'All' && property.type !== filters.type) continue;
    if (filters.onlySaved && !filters.savedIds?.includes(property.id)) continue;
    if (filters.budget !== 'All' && property.price > Number(filters.budget)) continue;
    if (origin) {
      if (!hasMapPoint(property)) { if (filters.includeAllByDistance) results.push(property); continue; }
      const distance = distanceKm(origin, property);
      if (filters.includeAllByDistance || distance <= radius) results.push({ ...property, distanceKm: distance });
    } else if (`${property.title} ${property.city} ${property.locality} ${property.details?.values.pincode||''}`.toLowerCase().includes(localityLabel(filters.query).toLowerCase())) {
      results.push(property);
    }
  }
  return results.sort((a, b) => filters.sort === 'low' ? a.price - b.price
    : filters.sort === 'high' ? b.price - a.price
    : origin ? (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity) || Number(b.featured) - Number(a.featured)
    : Number(b.featured) - Number(a.featured));
}
export function formatDistance(distance: number) {
  return distance < 1 ? `${Math.max(1, Math.round(distance * 1000))} m` : `${distance.toFixed(1)} km`;
}
