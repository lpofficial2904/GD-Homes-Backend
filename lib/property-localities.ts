import type { Property } from './properties.ts';

export function localityLabel(value: string) {
  const aliases:Record<string,string>={'अजमेर रोड':'Ajmer Road','डिग्गी रोड':'Diggi Road','मानसरोवर':'Mansarovar','वैशाली नगर':'Vaishali Nagar','जगतपुरा':'Jagatpura','सांगानेर':'Sanganer','सोडाला':'Sodala','नारायण विहार':'Narayan Vihar','मालवीय नगर':'Malviya Nagar'};
  value=aliases[value.trim()]||value;
  const label = value.trim().replace(/\s+/g, ' ').replace(/,?\s+Jaipur(?:,?\s+Rajasthan)?\s*$/i, '').trim();
  if (/\bdiggi\s+r(?:oa|ao)d\b/i.test(label)) return 'Diggi Road';
  if (/\bajmer\s+r(?:oa|ao)d\b/i.test(label)) return 'Ajmer Road';
  return label;
}
export function matchesLocality(property: Pick<Property, 'locality'>, locality: string) {
  return localityLabel(property.locality).toLocaleLowerCase('en-IN') === localityLabel(locality).toLocaleLowerCase('en-IN');
}
export function propertyLocalities(properties: Pick<Property, 'id' | 'locality' | 'status'>[]) {
  const groups = new Map<string, { label: string; propertyIds: string[] }>();
  for (const property of properties) {
    if (property.status && property.status !== 'published') continue;
    const label = localityLabel(property.locality);
    if (!label) continue;
    const key = label.toLocaleLowerCase('en-IN');
    const group = groups.get(key) || { label, propertyIds: [] };
    if (!group.propertyIds.includes(property.id)) group.propertyIds.push(property.id);
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => a.label.localeCompare(b.label, 'en-IN'));
}
