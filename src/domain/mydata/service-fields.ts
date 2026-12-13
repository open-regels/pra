// Fields that services add to My Data (plan phase 8a). A binding declares the fields its
// rules need that the app does not have; the service's content gives their words. Two
// services that declare the same id mean the same fact, so the citizen answers once and both
// use it. Where a service needs the fact in another form, its binding converts (`map`).

import type { FieldLabels, ServiceSummary } from '../content/types';
import type { DeclaredField } from '../rules/binding';
import type { FieldDef } from './catalogue';

export type ServiceField = FieldDef & {
  group: 'service';
  /** Words from the first service that declares it, in the content language. */
  labels: FieldLabels | null;
  /** The services that use it. */
  usedBy: Pick<ServiceSummary, 'identifier' | 'title'>[];
};

export type FieldDeclaration = {
  service: Pick<ServiceSummary, 'identifier' | 'title'>;
  fields: DeclaredField[];
  labels?: Record<string, FieldLabels>;
};

/**
 * One field per id, in the order services declare them. The first declaration fixes type and
 * options; a later one with another type is a different fact under a clashing name and is
 * left out (the register's validation is the place to refuse it).
 */
export function collectServiceFields(declarations: FieldDeclaration[]): ServiceField[] {
  const byId = new Map<string, ServiceField>();
  for (const { service, fields, labels } of declarations) {
    for (const f of fields) {
      const known = byId.get(f.id);
      if (known) {
        if (known.type !== f.type) continue;
        known.usedBy.push(service);
        known.labels ??= labels?.[f.id] ?? null;
        continue;
      }
      byId.set(f.id, { id: f.id, concept: f.id, type: f.type, options: f.options, group: 'service', optional: true, labels: labels?.[f.id] ?? null, usedBy: [service] });
    }
  }
  return [...byId.values()];
}
