// Read address fields only. A shop, landmark or road name is not a neighbourhood.
export type FullAddress = {
  fullAddress: string; building: string; street: string; locality: string;
  city: string; region: string; postcode: string; country: string;
};
export function addressFromGoogle(data: unknown): FullAddress | null {
  if (!data || typeof data !== 'object') return null;
  const results = (data as Record<string, unknown>).results;
  if (!Array.isArray(results)) return null;
  const score = (result: Record<string, unknown>) => {
    const types = Array.isArray(result.types) ? result.types : [];
    return types.includes('subpremise') ? 6 : types.includes('premise') ? 5
      : types.includes('street_address') ? 4 : types.includes('route') ? 3
      : types.includes('neighborhood') || types.includes('sublocality') ? 2 : 0;
  };
  const result = results.filter((value): value is Record<string, unknown> => value && typeof value === 'object'
    && typeof value.formatted_address === 'string' && value.formatted_address.trim()
    && Array.isArray(value.address_components))
    .sort((a, b) => score(b) - score(a))[0];
  if (!result || score(result) < 2) return null;
  // All parts come from one result. Do not mix buildings from nearby addresses.
  const components = result.address_components as Array<{ long_name?: unknown; types?: unknown }>;
  const part = (...types: string[]) => {
    for (const type of types) {
      const component = components.find(value => Array.isArray(value?.types) && value.types.includes(type) && typeof value.long_name === 'string');
      if (component) return (component.long_name as string).trim();
    }
    return '';
  };
  return {
    fullAddress: (result.formatted_address as string).trim(),
    building: part('premise'), street: [part('street_number'), part('route')].filter(Boolean).join(' '),
    locality: part('neighborhood', 'sublocality_level_5', 'sublocality_level_4', 'sublocality_level_3', 'sublocality_level_2', 'sublocality_level_1', 'sublocality'),
    city: part('locality', 'postal_town'), region: part('administrative_area_level_1'),
    postcode: part('postal_code'), country: part('country'),
  };
}

export function areaFromGoogle(data: unknown): string {
  if (!data || typeof data !== 'object') return '';
  const results = (data as Record<string, unknown>).results;
  if (!Array.isArray(results)) return '';
  const components = results.flatMap(result => Array.isArray(result?.address_components) ? result.address_components : []);
  for (const type of ['neighborhood', 'sublocality_level_5', 'sublocality_level_4', 'sublocality_level_3', 'sublocality_level_2', 'sublocality_level_1', 'sublocality']) {
    const component = components.find(component => Array.isArray(component?.types) && component.types.includes(type)
      && typeof component.long_name === 'string' && /\p{L}/u.test(component.long_name)
      && !/^(?:ward|zone)\s*(?:no\.?|#)?\s*\d+$/i.test(component.long_name.trim()));
    if (component) return component.long_name.trim();
  }
  return '';
}

export function areaFromPhoton(data: unknown): string {
  if (!data || typeof data !== 'object') return '';
  const features = (data as Record<string, unknown>).features;
  if (!Array.isArray(features)) return '';
  const named = (value: unknown): value is string => typeof value === 'string' && /\p{L}/u.test(value)
    && !/^(?:ward|zone|division)\s*(?:no\.?|number|#)?\s*\d+$/i.test(value.trim());
  for (const feature of features) {
    const p = feature?.properties;
    if (!p || typeof p !== 'object') continue;
    for (const key of ['locality', 'district']) if (named(p[key])) return p[key].trim();
    if (p.osm_key === 'place' && ['neighbourhood', 'suburb', 'quarter', 'village', 'hamlet'].includes(p.osm_value) && named(p.name)) return p.name.trim();
  }
  return '';
}
