export type LocalPlace = { id: string; name: string; latitude: number; longitude: number; type: string };

// A gazetteer point is not a neighbourhood boundary. Always qualify its name as
// "Near" and never move the user's search origin to this representative point.
export function nearestNamedArea(latitude: number, longitude: number, places: LocalPlace[]) {
  if (!Number.isFinite(latitude) || Math.abs(latitude) > 90 || !Number.isFinite(longitude) || Math.abs(longitude) > 180) return null;
  const rad = (value: number) => value * Math.PI / 180;
  let nearest: (LocalPlace & { distanceKm: number }) | null = null;
  for (const place of places) {
    if (!Number.isFinite(place.latitude) || !Number.isFinite(place.longitude) || !/\p{L}/u.test(place.name)) continue;
    const a = Math.sin(rad(place.latitude - latitude) / 2) ** 2 + Math.cos(rad(latitude)) * Math.cos(rad(place.latitude)) * Math.sin(rad(place.longitude - longitude) / 2) ** 2;
    const distanceKm = 6371.0088 * 2 * Math.atan2(Math.sqrt(Math.min(1, a)), Math.sqrt(Math.max(0, 1 - a)));
    if (distanceKm <= 3 && (!nearest || distanceKm < nearest.distanceKm)) nearest = { ...place, distanceKm };
  }
  return nearest;
}
