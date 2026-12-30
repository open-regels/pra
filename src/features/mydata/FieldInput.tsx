import { StyleSheet, View } from 'react-native';

import type { FieldLabels } from '@/domain/content/types';
import type { FieldDef } from '@/domain/mydata/catalogue';
import type { FieldValue } from '@/domain/mydata/mydata';
import type { FieldError } from '@/domain/mydata/validate';
import i18n, { useT } from '@/i18n';
import { ChoiceChips, Icon, Text, TextField } from '@/ui';
import { role } from '@/ui/tokens';

import type { Draft } from './format';

/**
 * One My Data field: label, input by type, hint, error, and where the stored value came from.
 * The app's own fields take their words from the i18n catalogue; a field a service declares
 * brings them (`labels`) from the service's content.
 */
export function FieldInput({
  def,
  draft,
  onChange,
  error,
  stored,
  labels,
  footer,
}: {
  def: FieldDef;
  draft: Draft;
  onChange: (d: Draft) => void;
  error?: FieldError | null;
  stored?: FieldValue;
  labels?: FieldLabels | null;
  /** Extra line under the field (which services use it). */
  footer?: string;
}) {
  const { t } = useT();
  const label = labels ? labels.label : t(`mydata.fields.${def.id}`);
  const hintKey = `mydata.hints.${def.id}`;
  const hint = labels ? (labels.hint ?? null) : i18n.exists(hintKey) ? t(hintKey) : null;
  const optionLabel = (o: string) => (labels ? (labels.options?.[o] ?? o) : t(`mydata.codes.${def.id}.${o}`));

  let input;
  if (def.type === 'boolean') {
    input = (
      <ChoiceChips<'yes' | 'no' | ''>
        label={label}
        value={draft === true ? 'yes' : draft === false ? 'no' : ''}
        onChange={(v) => onChange(v === 'yes' ? true : v === 'no' ? false : null)}
        options={[
          { value: 'yes', label: t('mydata.yes') },
          { value: 'no', label: t('mydata.no') },
        ]}
      />
    );
  } else if (def.type === 'code') {
    input = (
      <ChoiceChips<string>
        label={label}
        value={typeof draft === 'string' ? draft : ''}
        onChange={(v) => onChange(v)}
        options={(def.options ?? []).map((o) => ({ value: o, label: optionLabel(o) }))}
      />
    );
  } else {
    input = (
      <TextField
        label={label}
        value={typeof draft === 'string' ? draft : ''}
        onChangeText={onChange}
        placeholder={def.type === 'date' ? t('mydata.datePlaceholder') : def.type === 'euro' ? '0' : undefined}
        keyboardType={def.type === 'euro' ? 'decimal-pad' : def.type === 'date' ? 'numbers-and-punctuation' : 'default'}
        autoCapitalize={def.type === 'postcode' ? 'characters' : 'sentences'}
        accessibilityHint={hint ?? undefined}
        inputMode={def.type === 'euro' ? 'decimal' : undefined}
      />
    );
  }

  return (
    <View style={styles.field}>
      {(def.type === 'boolean' || def.type === 'code') && <Text variant="bodyBold">{label}</Text>}
      {input}
      {hint && (
        <Text variant="small" color={role.textSubtle}>
          {hint}
        </Text>
      )}
      {error && (
        <View style={styles.error} accessibilityLiveRegion="polite">
          <Icon name="alert-triangle" size={16} color={role.statusRed} />
          <Text variant="smallBold" color={role.statusRed} style={{ flex: 1 }}>
            {t(`mydata.errors.${error}`)}
          </Text>
        </View>
      )}
      {footer && (
        <Text variant="small" color={role.textSubtle}>
          {footer}
        </Text>
      )}
      {stored && <ProvenanceTag value={stored} />}
    </View>
  );
}

export function ProvenanceTag({ value }: { value: FieldValue }) {
  const { t } = useT();
  const p = value.provenance;
  return (
    <View style={styles.tag}>
      <Icon name={p.origin === 'user' ? 'pencil' : 'building-bank'} size={14} color={role.textSubtle} />
      <Text variant="small" color={role.textSubtle}>
        {p.origin === 'user' ? t('mydata.provenance.user') : t('mydata.provenance.demo', { registry: p.registry })}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  error: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  tag: { flexDirection: 'row', gap: 4, alignItems: 'center' },
});
