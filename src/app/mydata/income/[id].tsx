// Add or edit one income source.
import { router, useLocalSearchParams } from 'expo-router';
import { Alert, View } from 'react-native';

import { fieldsIn, type IncomeFieldId } from '@/domain/mydata/catalogue';
import { removeIncomeSource, saveIncomeSource, sourceValue, type Value } from '@/domain/mydata/mydata';
import { validateIncomeSource } from '@/domain/mydata/validate';
import { FieldInput } from '@/features/mydata/FieldInput';
import { useFieldForm } from '@/features/mydata/useFieldForm';
import { useT } from '@/i18n';
import { myData } from '@/infra/mydata-store';
import { Button, Gutter, Notice, Screen, Text } from '@/ui';

export default function IncomeSourceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <IncomeForm key={id} id={id === 'new' ? null : id} />;
}

function IncomeForm({ id }: { id: string | null }) {
  const { t } = useT();
  const stored = myData.get();
  const source = id ? stored.incomeSources.find((s) => s.id === id) : undefined;
  const defs = fieldsIn('income');
  const form = useFieldForm(defs, (f) => (source ? sourceValue(source, f as IncomeFieldId) : null));
  const title = source ? ((sourceValue(source, 'D09') as string | null) ?? t('mydata.newIncome')) : t('mydata.newIncome');

  const save = () => {
    const values = form.submit((v) => validateIncomeSource(v as Partial<Record<IncomeFieldId, Value>>));
    if (!values) return;
    myData.update((d) => saveIncomeSource(d, source?.id ?? null, values as Partial<Record<IncomeFieldId, Value>>).data);
    router.back();
  };

  const remove = () =>
    Alert.alert(t('mydata.removeIncome'), t('mydata.removeConfirm'), [
      { text: t('mydata.cancel'), style: 'cancel' },
      {
        text: t('mydata.remove'),
        style: 'destructive',
        onPress: () => {
          myData.update((d) => removeIncomeSource(d, source!.id));
          router.back();
        },
      },
    ]);

  return (
    <Screen title={t('mydata.sections.income')} back>
      <Gutter>
        <Text variant="h1">{title}</Text>
        {source && (
          <Notice icon={source.herkomst === 'BURGER' ? 'pencil' : 'building-bank'}>
            {source.herkomst === 'BURGER' ? t('mydata.sourceFromYou') : t('mydata.sourceFromRegistry', { registry: 'UWV Polisadministratie' })}
          </Notice>
        )}
      </Gutter>
      <Gutter gap={24}>
        {defs.map((def) => (
          <FieldInput
            key={def.id}
            def={def}
            draft={form.drafts[def.id]}
            onChange={(v) => form.set(def.id, v)}
            error={form.errors[def.id]}
            stored={source?.fields[def.id as IncomeFieldId]}
          />
        ))}
      </Gutter>
      <Gutter>
        <View style={{ gap: 8 }}>
          <Button label={t('mydata.save')} onPress={save} />
          {source && <Button label={t('mydata.removeIncome')} appearance="secondary" icon="trash" onPress={remove} />}
          <Button label={t('mydata.cancel')} appearance="subtle" onPress={() => router.back()} />
        </View>
      </Gutter>
    </Screen>
  );
}
