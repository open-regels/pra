// Where the citizen fills in a missing item: an income source on its own screen, any other
// field on the service's data page (which goes back to the service when saved).
import type { Href } from 'expo-router';

import { FIELDS } from '@/domain/mydata/catalogue';
import type { CodeItem } from '@/domain/rules/test-result';

/** `declared`: the ids of the fields services declare (not in the app's catalogue). */
export function missingTarget(item: CodeItem, serviceId: string, declared: readonly string[] = []): Href | null {
  if (item.code === 'D05') return { pathname: '/mydata/income/[id]', params: { id: 'new' } };
  if (item.sourceId) return { pathname: '/mydata/income/[id]', params: { id: item.sourceId } };
  const field = FIELDS.find((f) => f.id === item.code);
  if (!field && !declared.includes(item.code)) return null; // Not something the citizen enters (the tax year, the reference date).
  if (field?.group === 'income') return '/mydata';
  return { pathname: '/mydata/regeling/[id]', params: { id: serviceId, from: 'service' } };
}
