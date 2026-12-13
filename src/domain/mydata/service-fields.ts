// My Data per service (plan phase 8a): the fields services add, and which fields each
// service reads.
//
// Fields that services add to My Data. A binding declares the fields its
// rules need that the app does not have; the service's content gives their words. Two
// services that declare the same id mean the same fact, so the citizen answers once and both
// use it. Where a service needs the fact in another form, its binding converts (`map`).

import type { FieldLabels, ServiceSummary } from '../content/types';
import { isCollection, isLeaf, type DecisionBinding, type DeclaredField, type InputSpec } from '../rules/binding';
import { FIELDS, type FieldDef } from './catalogue';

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

// ---- My Data per service ----

type ServiceRef = Pick<ServiceSummary, 'identifier' | 'title'>;

/** The My Data a binding reads: its own fields in order, and whether it reads the income list. */
export function fieldsOfBinding(binding: DecisionBinding): { fields: string[]; usesIncome: boolean } {
  const fields: string[] = [];
  let usesIncome = false;
  const walk = (spec: InputSpec) => {
    if (isCollection(spec)) {
      usesIncome = true; // Its item fields belong to the income sources.
      return;
    }
    if (isLeaf(spec)) {
      if ('field' in spec && !fields.includes(spec.field)) fields.push(spec.field);
      if ('confirmation' in spec) usesIncome = true;
      return;
    }
    Object.values(spec).forEach(walk);
  };
  Object.values(binding.inputs).forEach(walk);
  return { fields, usesIncome };
}

export type ServiceDataField = {
  def: FieldDef;
  /** Words from the service content, for a declared field; null: the app's own words. */
  labels: FieldLabels | null;
  /** Every service that reads this field. */
  usedBy: ServiceRef[];
};

export type ServiceData = {
  service: ServiceRef;
  fields: ServiceDataField[];
  usesIncome: boolean;
};

export type ServiceBindingEntry = { service: ServiceRef; binding: DecisionBinding; labels?: Record<string, FieldLabels> };

/**
 * For each service, the My Data fields it reads: the app's own (not the income list's, which
 * has its own screen) and the ones services declare. A field read by several services is the
 * same field everywhere, so changing it on one service's page changes it for all of them.
 */
export function serviceData(entries: ServiceBindingEntry[]): ServiceData[] {
  const declared = collectServiceFields(entries.map((e) => ({ service: e.service, fields: e.binding.fields ?? [], labels: e.labels })));
  const read = entries.map((e) => ({ ...e, ...fieldsOfBinding(e.binding) }));
  const defOf = (id: string): Pick<ServiceDataField, 'def' | 'labels'> | null => {
    const own = FIELDS.find((f) => f.id === id);
    if (own) return own.group === 'income' ? null : { def: own, labels: null };
    const d = declared.find((f) => f.id === id);
    return d ? { def: d, labels: d.labels } : null;
  };
  return read.map((e) => ({
    service: e.service,
    usesIncome: e.usesIncome,
    fields: e.fields.flatMap((id) => {
      const known = defOf(id);
      return known ? [{ ...known, usedBy: read.filter((o) => o.fields.includes(id)).map((o) => o.service) }] : [];
    }),
  }));
}

/** The fields that are about this service only: not the person or the address, which every service may read. */
export const ownFields = (s: ServiceData) => s.fields.filter((f) => f.def.group !== 'person' && f.def.group !== 'address');

/**
 * The order of the "per service" list: the services the citizen looked at last, then those
 * with some of their own data filled in, then the rest by title.
 */
export function orderServices(services: ServiceData[], focus: readonly string[], filled: (id: string) => boolean): ServiceData[] {
  const rank = (s: ServiceData) => {
    const i = focus.indexOf(s.service.identifier);
    if (i >= 0) return i;
    return ownFields(s).some((f) => filled(f.def.id)) ? focus.length : focus.length + 1;
  };
  return [...services].sort((a, b) => rank(a) - rank(b) || a.service.title.localeCompare(b.service.title));
}
