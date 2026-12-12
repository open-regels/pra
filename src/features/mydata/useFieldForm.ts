import { useState } from 'react';

import type { FieldDef } from '@/domain/mydata/catalogue';
import type { Value } from '@/domain/mydata/mydata';
import { validateField, type FieldError } from '@/domain/mydata/validate';
import { useT } from '@/i18n';

import { fromDraft, toDraft, type Draft } from './format';

/** Form state over catalogue fields: drafts while typing, parsed and validated on submit. */
export function useFieldForm(defs: FieldDef[], initial: (id: string) => Value) {
  const { language } = useT();
  const [drafts, setDrafts] = useState<Record<string, Draft>>(() =>
    Object.fromEntries(defs.map((d) => [d.id, toDraft(d, initial(d.id), language)])),
  );
  const [errors, setErrors] = useState<Record<string, FieldError | null>>({});

  const set = (id: string, d: Draft) => {
    setDrafts((prev) => ({ ...prev, [id]: d }));
    setErrors((prev) => (prev[id] ? { ...prev, [id]: null } : prev));
  };

  /**
   * Parses every field. Returns the values, or null and shows the errors. `extra` adds
   * checks across fields (they win over nothing, not over a field's own error).
   */
  const submit = (extra?: (values: Record<string, Value>) => Record<string, FieldError | undefined>): Record<string, Value> | null => {
    const values: Record<string, Value> = {};
    const errs: Record<string, FieldError | null> = {};
    for (const def of defs) {
      const v = fromDraft(def, drafts[def.id]);
      if (v === undefined) {
        errs[def.id] = def.type === 'date' ? 'date' : def.type === 'postcode' ? 'postcode' : 'amount';
        continue;
      }
      values[def.id] = v;
      errs[def.id] = validateField(def.id as never, v);
    }
    for (const [id, e] of Object.entries(extra?.(values) ?? {})) if (e && !errs[id]) errs[id] = e;
    setErrors(errs);
    return Object.values(errs).some(Boolean) ? null : values;
  };

  return { drafts, set, errors, submit };
}
