// The My Data fields that services declare (plan phase 8a): one answer per fact, used by
// every service that declares it.
import { router } from 'expo-router';
import { View } from 'react-native';

import type { ServiceField } from '@/domain/mydata/service-fields';
import { setField, valueOf } from '@/domain/mydata/mydata';
import { FieldInput } from '@/features/mydata/FieldInput';
import { useServiceFields } from '@/features/mydata/service-fields';
import { useFieldForm } from '@/features/mydata/useFieldForm';
import { useT } from '@/i18n';
import { myData } from '@/infra/mydata-store';
import { Button, EmptyState, Gutter, Screen, Text } from '@/ui';

export default function ServiceFieldsScreen() {
  const { t, language } = useT();
  const { fields, status } = useServiceFields(language);
  return (
    <Screen title={t('mydata.sections.service')} back>
      <Gutter>
        <Text variant="h1">{t('mydata.sections.service')}</Text>
        <Text variant="body">{t('mydata.sectionHints.service')}</Text>
      </Gutter>
      {status === 'ready' && fields.length === 0 ? (
        <EmptyState icon="list-check" title={t('mydata.sections.service')} body={t('mydata.serviceFieldsEmpty')} />
      ) : (
        status === 'ready' && <Form key={fields.map((f) => f.id).join()} fields={fields} />
      )}
    </Screen>
  );
}

function Form({ fields }: { fields: ServiceField[] }) {
  const { t } = useT();
  const stored = myData.get();
  const form = useFieldForm(fields, (id) => valueOf(stored, id));

  const save = () => {
    const values = form.submit();
    if (!values) return;
    myData.update((d) => Object.entries(values).reduce((acc, [id, v]) => setField(acc, id, v), d));
    router.back();
  };

  return (
    <>
      <Gutter gap={24}>
        {fields.map((f) => (
          <FieldInput
            key={f.id}
            def={f}
            labels={f.labels ?? { label: f.id }}
            footer={t('mydata.usedBy', { services: f.usedBy.map((s) => s.title).join(', ') })}
            draft={form.drafts[f.id]}
            onChange={(v) => form.set(f.id, v)}
            error={form.errors[f.id]}
            stored={stored.fields[f.id]}
          />
        ))}
      </Gutter>
      <Gutter>
        <View style={{ gap: 8 }}>
          <Button label={t('mydata.save')} onPress={save} />
          <Button label={t('mydata.cancel')} appearance="subtle" onPress={() => router.back()} />
        </View>
      </Gutter>
    </>
  );
}
