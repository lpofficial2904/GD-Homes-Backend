import type { Property } from './properties.ts';

export const initialPropertyFilters = { bedrooms: 'Any', furnishing: 'Any', listedBy: 'Any', parking: 'Any', minimum: '', maximum: '', sort: 'recommended' };
export type PropertyFilters = typeof initialPropertyFilters;
export function priceRangeError(filters: PropertyFilters) {
  if ((filters.minimum && (!Number.isFinite(Number(filters.minimum)) || Number(filters.minimum) < 0)) || (filters.maximum && (!Number.isFinite(Number(filters.maximum)) || Number(filters.maximum) < 0)) || (filters.minimum && filters.maximum && Number(filters.minimum) > Number(filters.maximum))) return 'Enter a valid price range. Maximum must be at least the minimum.';
  return null;
}
export function filterDetailedProperties(properties: Property[], filters: PropertyFilters) {
  const invalidRange = priceRangeError(filters);
  const matches = properties.filter(property => {
    const values = property.details?.values;
    if (filters.bedrooms !== 'Any' && (property.type === 'Plot' || (filters.bedrooms === '4+' ? property.beds < 4 : property.beds !== Number(filters.bedrooms)))) return false;
    if (filters.furnishing !== 'Any' && values?.furnishing !== filters.furnishing) return false;
    if (filters.listedBy !== 'Any' && values?.listedBy !== filters.listedBy) return false;
    if (filters.parking !== 'Any') {
      if (typeof values?.coveredParking !== 'number' || typeof values?.openParking !== 'number') return false;
      const parking = values.coveredParking + values.openParking;
      if (filters.parking === 'Available' ? parking === 0 : parking > 0) return false;
    }
    if (!invalidRange && filters.minimum && property.price < Number(filters.minimum)) return false;
    if (!invalidRange && filters.maximum && property.price > Number(filters.maximum)) return false;
    return true;
  });
  if (filters.sort !== 'recommended') matches.sort((a, b) => filters.sort === 'low' ? a.price - b.price : b.price - a.price);
  return matches;
}
