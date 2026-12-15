import type { Property } from './properties.ts';

export function samePropertyCategory(current: Property, candidate: Property) {
  return candidate.purpose === current.purpose && (current.type === 'Plot' ? candidate.type === 'Plot' : candidate.type !== 'Plot');
}
export function collectionMatches(property: Property, filters: { purpose?: string; propertyType?: string; excludePlots?: boolean; locality?: string }) {
  return (!filters.purpose || property.purpose === filters.purpose)
    && (!filters.propertyType || property.type === filters.propertyType)
    && (!filters.excludePlots || property.type !== 'Plot')
    && (!filters.locality || property.locality.trim().toLowerCase() === filters.locality.trim().toLowerCase());
}
