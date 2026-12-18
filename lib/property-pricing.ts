import type { Property } from './properties.ts';
import { formatPrice } from './properties.ts';

// Here gaj is square yard (9 square feet), not a linear measurement.
export function areaToSquareFeet(value: number, unit: string) {
  const factor = unit === 'Sq.yd' || unit === 'Gaj (sq.yd)' ? 9 : unit === 'Sq.m' ? 10.76391041671 : 1;
  return Math.round(value * factor * 100) / 100;
}
export function draftPropertyPricing(draft: Record<string, string>) {
  const areaSqFt = areaToSquareFeet(Number(draft.area), draft.areaUnit);
  const areaGaj = areaSqFt / 9;
  const enteredPrice = Number(draft.price);
  const totalPrice = Math.round((draft.type === 'Plot' ? enteredPrice * areaGaj : enteredPrice) * 100) / 100;
  return { areaSqFt, areaGaj, totalPrice, ratePerGaj: draft.type === 'Plot' ? enteredPrice : undefined };
}
export function listingPriceLabel(draft: Record<string, string>) {
  return draft.type === 'Plot' ? `Price per gaj (INR)${draft.purpose === 'Rent' ? ' / month' : ''}` : draft.purpose === 'Rent' ? 'Monthly rent (INR)' : 'Total price (INR)';
}
export function propertyPrice(property: Pick<Property, 'type' | 'purpose' | 'price' | 'area' | 'pricing' | 'plotOffer'>) {
  const plot = property.type === 'Plot';
  const rental = property.purpose === 'Rent';
  const rate = plot ? property.pricing?.ratePerGaj ?? (property.area > 0 ? property.price * 9 / property.area : undefined) : undefined;
  return {
    label: plot && rate !== undefined ? property.pricing?.from ? 'Starting price per gaj' : 'Price per gaj' : rental ? 'Monthly rent' : 'Total price',
    text: plot && rate !== undefined ? `${property.pricing?.from ? 'From ' : ''}₹${rate.toLocaleString('en-IN', { maximumFractionDigits: 2 })}` : formatPrice(property.price),
    suffix: plot && rate !== undefined ? rental ? '/ gaj / month' : '/ gaj' : rental ? '/ month' : '',
    totalLabel: rental ? 'Total monthly rent' : property.pricing?.from ? 'Base-rate total price' : 'Total price',
    totalText: plot && property.area === 0 && !property.plotOffer ? 'Contact for plot price' : property.plotOffer && rate !== undefined ? formatPrice(rate * property.plotOffer.minGaj) + ' - ' + formatPrice(rate * property.plotOffer.maxGaj) : formatPrice(property.price),
    plot,
  };
}
