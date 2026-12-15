export const SERVICE_CITY = 'Jaipur';
export const JAIPUR_AREAS = ['Mansarovar', 'Vaishali Nagar', 'Jagatpura', 'Sanganer', 'Malviya Nagar', 'Ajmer Road'];
export function isJaipurCity(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  return /^jaipur(?:\s*,\s*rajasthan)?$/i.test(value.trim());
}
