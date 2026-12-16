import type { Property } from './properties.ts';

/** Summarise explicit advertiser declarations; never infer approval from an address. */
export function propertyApprovalHighlights(property: Pick<Property, 'details' | 'projectResources'>) {
  const values = property.details?.values ?? {};
  const hidden = new Set(property.details?.hiddenFields ?? []);
  const projectClaim = property.projectResources?.approval || '';
  const jda = typeof values.approvedBy === 'string' ? values.approvedBy : projectClaim;
  const rera = typeof values.reraStatus === 'string' ? values.reraStatus : projectClaim;
  const negative = /\b(?:not\s+(?:(?:JDA|RERA)\s+)?(?:approved|registered)|unapproved|unregistered|pending|applied|not applicable|not provided|no approval)\b/i;
  const highlights: { value: string; label: string }[] = [];
  if (!hidden.has('approvedBy') && /\bJDA\b/i.test(jda) && !negative.test(jda) && !/\b(?:near|nearby|adjacent)\b/i.test(jda)) {
    highlights.push({ value: 'JDA approved', label: 'Advertiser declared' });
  }
  if (!hidden.has('reraStatus') && !negative.test(rera) && (/^registered$/i.test(rera.trim()) || /\bRERA\b.*\b(?:approval|approved|registered)\b/i.test(rera))) {
    highlights.push({ value: /^registered$/i.test(rera.trim()) ? 'RERA registered' : 'RERA approved', label: 'Advertiser declared' });
  }
  return highlights;
}
