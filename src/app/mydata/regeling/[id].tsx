// The My Data one service reads (plan phase 8a), as one form: the person and address fields
// it uses, then the fields that are about this service only. A field other services read too
// says so: changing it here changes it for them as well, and they are checked again.
// Opened from the service (from=service), saving goes back there.
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';

import type { FieldGroup } from '@/domain/mydata/catalogue';
import { focusService, setField, valueOf } from '@/domain/mydata/mydata';
import type { ServiceData } from '@/domain/mydata/service-fields';
import { FieldInput } from '@/features/mydata/FieldInput';
import { useServiceData } from '@/features/mydata/service-data';
import { useFieldForm } from '@/features/mydata/useFieldForm';
import { useT } from '@/i18n';
import { myData, useMyData } from '@/infra/mydata-store';
import { Button, EmptyState, Gutter, ListGroup, ListRow, Screen, Text, TextLink, tokens } from '@/ui';

export default function ServiceDataScreen() {
  const { id, from } = useLocalSearchParams<{ id: string; from?: string }>();
  const { t, language } = useT();
  const { services, status } = useServiceData(language);
  const data = services.find((s) => s.service.identifier === id);

  useEffect(() => {
    myData.update((d) => focusService(d, id));
  }, [id]);

  return (
    <Screen title={t('mydata.serviceDataTitle')} back>
      {status !== 'ready' ? (
        <ActivityIndicator color={tokens.role.action} />
      ) : !data ? (
        <EmptyState icon="alert-triangle" title={t('regulation.notFound')} body={t('regulations.statusUnavailable')} />
      ) : (
        <Form data={data} fromService={from === 'service'} />
      )}
    </Screen>
  );
}

const ORDER: FieldGroup[] = ['person', 'address', 'assessment', 'service'];

function Form({ data, fromService }: { data: ServiceData; fromService: boolean }) {
  const { t } = useT();
  const stored = useMyData();
  const form = useFieldForm(
    data.fields.map((f) => f.def),
    (fid) => valueOf(myData.get(), fid),
  );
  const id = data.service.identifier;

  const save = () => {
    const values = form.submit();
    if (!values) return;
    myData.update((d) => Object.entries(values).reduce((acc, [fid, v]) => setField(acc, fid, v), d));
    router.back();
  };

  const heading = (g: FieldGroup) => (g === 'service' ? t('mydata.groupService') : t(`mydata.sections.${g}`));
  const groups = ORDER.map((g) => ({ g, fields: data.fields.filter((f) => f.def.group === g) })).filter((x) => x.fields.length > 0);

  return (
    <>
      <Gutter>
        <Text variant="smallBold" color={tokens.role.accent}>
          {data.service.title}
        </Text>
        <Text variant="h1">{t('mydata.serviceDataTitle')}</Text>
        <Text variant="body">{t('mydata.serviceDataIntro', { service: data.service.title })}</Text>
        {!fromService && (
          <TextLink label={t('mydata.viewResult')} icon="chevron-right" onPress={() => router.push({ pathname: '/regeling/[id]/uitkomst', params: { id } })} />
        )}
      </Gutter>

      {groups.length === 0 && !data.usesIncome && (
        <Gutter>
          <Text variant="body">{t('mydata.noFields')}</Text>
        </Gutter>
      )}

      {groups.map(({ g, fields }) => (
        <Gutter key={g} gap={24}>
          <Text variant="h2">{heading(g)}</Text>
          {fields.map((f) => {
            const others = f.usedBy.filter((s) => s.identifier !== id);
            return (
              <FieldInput
                key={f.def.id}
                def={f.def}
                labels={f.labels}
                footer={others.length > 0 ? t('mydata.alsoUsedBy', { services: others.map((s) => s.title).join(', ') }) : undefined}
                draft={form.drafts[f.def.id]}
                onChange={(v) => form.set(f.def.id, v)}
                error={form.errors[f.def.id]}
                stored={stored.fields[f.def.id]}
              />
            );
          })}
        </Gutter>
      ))}

      {data.usesIncome && (
        <Gutter>
          <Text variant="h2">{t('mydata.sections.income')}</Text>
          <ListGroup>
            <ListRow
              icon="cash"
              label={t('mydata.sections.income')}
              value={t('mydata.sectionHints.income', { count: stored.incomeSources.length })}
              onPress={() => router.push('/mydata')}
              last
            />
          </ListGroup>
        </Gutter>
      )}

      <Gutter>
        <View style={{ gap: 8 }}>
          {groups.length > 0 && <Button label={fromService ? t('mydata.saveAndBack') : t('mydata.save')} onPress={save} />}
          <Button label={t('mydata.cancel')} appearance="subtle" onPress={() => router.back()} />
        </View>
      </Gutter>
    </>
  );
}
