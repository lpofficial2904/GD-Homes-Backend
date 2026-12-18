import type { Property } from './properties.ts';

export function furnishingPrices(property: Pick<Property, 'type' | 'purpose' | 'description' | 'details'>) {
  if (property.type === 'Plot' || property.purpose !== 'Buy') return [];
  const values = property.details?.values || {};
  // Compatibility for existing listings imported before dedicated price fields existed.
  const legacySemi = property.description.match(/final price of INR\s*([\d.]+)\s*lakh for the semi-furnished option/i);
  const legacyFully = property.description.match(/fully furnished option at INR\s*([\d.]+)\s*lakh/i);
  const rows = [
    { label: 'Semi-furnished', value: values.semiFurnishedPrice ?? (legacySemi ? Number(legacySemi[1]) * 100000 : undefined) },
    { label: 'Fully furnished', value: values.fullyFurnishedPrice ?? (legacyFully ? Number(legacyFully[1]) * 100000 : undefined) },
  ];
  return rows.flatMap(row => {
    const price = Number(row.value);
    return row.value !== '' && Number.isFinite(price) && price > 0 && price <= 100000000000 ? [{ label: row.label, price }] : [];
  });
}
