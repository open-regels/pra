// My Data per service (plan phase 8a): the services the citizen looked at or gave data for
// first, then the others. Each opens the data that service reads.
import { router } from 'expo-router';
import { ActivityIndicator } from 'react-native';

import { orderServices, ownFields, type ServiceData } from '@/domain/mydata/service-fields';
import { useServiceData } from '@/features/mydata/service-data';
import { useT } from '@/i18n';
import { useMyData } from '@/infra/mydata-store';
import { Gutter, ListGroup, ListRow, Screen, Text, tokens } from '@/ui';

export default function PerServiceScreen() {
  const { t, language } = useT();
  const d = useMyData();
  const { services, status } = useServiceData(language);
  const isFilled = (id: string) => (d.fields[id]?.value ?? null) !== null;
  const ordered = orderServices(services, d.focus ?? [], isFilled);
  const yours = ordered.filter((s) => (d.focus ?? []).includes(s.service.identifier) || ownFields(s).some((f) => isFilled(f.def.id)));
  const others = ordered.filter((s) => !yours.includes(s));

  const filled = (s: ServiceData) => {
    const n = s.fields.filter((f) => isFilled(f.def.id)).length;
    return n === 0 ? t('mydata.notFilled') : t('mydata.filledOf', { n, total: s.fields.length });
  };
  const group = (title: string, list: ServiceData[]) =>
    list.length > 0 && (
      <Gutter>
        <Text variant="h2">{title}</Text>
        <ListGroup>
          {list.map((s, i) => (
            <ListRow
              key={s.service.identifier}
              label={s.service.title}
              value={filled(s)}
              onPress={() => router.push({ pathname: '/mydata/regeling/[id]', params: { id: s.service.identifier } })}
              last={i === list.length - 1}
            />
          ))}
        </ListGroup>
      </Gutter>
    );

  return (
    <Screen title={t('mydata.perService')} back>
      <Gutter>
        <Text variant="h1">{t('mydata.perService')}</Text>
        <Text variant="body">{t('mydata.perServiceIntro')}</Text>
      </Gutter>
      {status !== 'ready' ? (
        <ActivityIndicator color={tokens.role.action} />
      ) : (
        <>
          {group(t('mydata.yourServices'), yours)}
          {group(yours.length > 0 ? t('mydata.otherServices') : t('mydata.perService'), others)}
        </>
      )}
    </Screen>
  );
}
