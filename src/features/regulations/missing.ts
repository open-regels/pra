// Where the citizen fills in a missing item: the My Data screen that holds it.
import type { Href } from 'expo-router';

import { FIELDS } from '@/domain/mydata/catalogue';
import type { CodeItem } from '@/domain/rules/test-result';

/** `serviceFields`: the ids of the fields services declare (they have their own screen). */
export function missingTarget(item: CodeItem, serviceFields: readonly string[] = []): Href | null {
  if (item.code === 'D05') return { pathname: '/mydata/income/[id]', params: { id: 'new' } };
  if (item.sourceId) return { pathname: '/mydata/income/[id]', params: { id: item.sourceId } };
  if (serviceFields.includes(item.code)) return '/mydata/regelingen';
  const field = FIELDS.find((f) => f.id === item.code);
  if (!field) return null; // Not something the citizen enters (the tax year, the reference date).
  if (field.group === 'income') return '/mydata';
  return { pathname: '/mydata/[section]', params: { section: field.group } };
}
