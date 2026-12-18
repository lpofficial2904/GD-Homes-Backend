export const propertySectionOptions = ['overview', 'description', 'specifications', 'resources', 'brochure', 'nearby'] as const;
export type PropertySection = typeof propertySectionOptions[number];
export type PropertyPresentation = {
  eyebrow?: string; overviewHeading?: string; descriptionHeading?: string; cardAction?: string; cardBadge?: string; resourcesHeading?: string; specificationsHeading?: string; brochureHeading?: string;
  hiddenSections: PropertySection[];
  facts: { label: string; value: string }[];
  sections: { title: string; body: string }[];
};

export function parsePropertyPresentation(input: unknown): PropertyPresentation | undefined {
  if (input === undefined) return undefined;
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Enter valid page customization settings.');
  const value = input as Record<string, unknown>;
  const text = (input: unknown, max: number) => {
    if (input == null || input === '') return '';
    if (typeof input !== 'string' || input.trim().length > max) throw new Error(`Customization text must be no longer than ${max} characters.`);
    return input.trim();
  };
  const rows = (input: unknown, max: number) => {
    if (input === undefined) return [];
    if (!Array.isArray(input) || input.length > max || input.some(row => !row || typeof row !== 'object' || Array.isArray(row))) throw new Error(`Use up to ${max} valid customization rows.`);
    return input as Record<string, unknown>[];
  };
  const hidden = value.hiddenSections ?? [];
  if (!Array.isArray(hidden) || hidden.some(section => !propertySectionOptions.includes(section as PropertySection))) throw new Error('Choose valid property sections to hide.');
  const facts = rows(value.facts, 16).map(row => ({ label: text(row.label, 80), value: text(row.value, 200) }));
  const sections = rows(value.sections, 12).map(row => ({ title: text(row.title, 120), body: text(row.body, 5000) }));
  if (facts.some(row => !row.label || !row.value) || sections.some(row => !row.title || !row.body)) throw new Error('Complete the title and content of each customization row, or remove the empty row.');
  return { eyebrow: text(value.eyebrow, 100), overviewHeading: text(value.overviewHeading, 120), descriptionHeading: text(value.descriptionHeading, 120), cardAction: text(value.cardAction, 60), cardBadge: text(value.cardBadge, 40), resourcesHeading: text(value.resourcesHeading, 120), specificationsHeading: text(value.specificationsHeading, 120), brochureHeading: text(value.brochureHeading, 120), hiddenSections: [...new Set(hidden)] as PropertySection[], facts, sections };
}
