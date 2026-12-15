import type { Property } from './properties.ts';
import { distanceKm, hasMapPoint, type SearchResult } from './nearby.ts';
import { isJaipurCity } from './service-area.ts';
import { samePropertyCategory } from './property-category.ts';

export type PropertySuggestions = { mode: 'distance' | 'locality'; properties: SearchResult[]; radiusKm: number };
const localityKey = (value: string) => value.trim().toLowerCase().replace(/\s+/g, ' ');

export function nearbyPropertySuggestions(current: Property, properties: Property[], radiusKm = 10): PropertySuggestions {
  const mapped = hasMapPoint(current);
  const empty: PropertySuggestions = { mode: mapped ? 'distance' : 'locality', properties: [], radiusKm };
  if (!isJaipurCity(current.city) || !Number.isFinite(radiusKm) || radiusKm <= 0) return empty;
  const seen = new Set([current.id]);
  const candidates = properties.filter(property => {
    if (seen.has(property.id) || !isJaipurCity(property.city) || !samePropertyCategory(current, property)) return false;
    seen.add(property.id);
    return true;
  });
  if (mapped) {
    const nearby = candidates.flatMap(property => {
      if (!hasMapPoint(property)) return [];
      const distance = distanceKm(current, property);
      return distance <= radiusKm ? [{ ...property, distanceKm: distance }] : [];
    }).sort((a, b) => a.distanceKm - b.distanceKm);
    if (nearby.length) return { mode: 'distance', properties: nearby, radiusKm };
  }
  const locality = localityKey(current.locality);
  const sameLocality = locality ? candidates.filter(property => localityKey(property.locality) === locality && (!mapped || !hasMapPoint(property))) : [];
  return { mode: sameLocality.length ? 'locality' : empty.mode, properties: sameLocality, radiusKm };
}
