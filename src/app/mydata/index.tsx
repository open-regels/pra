// My Data overview (plan phase 3): sections, the income list with the completeness
// confirmation, demo profiles, and erase.
import { router } from 'expo-router';
import { Alert, Pressable, StyleSheet, Switch, View } from 'react-native';

import { fieldsIn, type ProfileFieldId } from '@/domain/mydata/catalogue';
import { confirmIncomeList, sourceValue, type MyData } from '@/domain/mydata/mydata';
import { formatEuro } from '@/features/mydata/format';
import { useServiceFields } from '@/features/mydata/service-fields';
import { useT } from '@/i18n';
import { myData, useMyData } from '@/infra/mydata-store';
import { Button, Gutter, Icon, ListGroup, ListRow, Notice, Screen, Text } from '@/ui';
import { radius, role } from '@/ui/tokens';

const filled = (d: MyData, group: 'person' | 'address' | 'assessment') =>
  fieldsIn(group).filter((f) => (d.fields[f.id as ProfileFieldId]?.value ?? null) !== null).length;

export default function MyDataOverview() {
  const { t, language } = useT();
  const d = useMyData();
  const serviceFields = useServiceFields(language).fields;
  const serviceFilled = serviceFields.filter((f) => (d.fields[f.id]?.value ?? null) !== null).length;

  const sectionValue = (group: 'person' | 'address' | 'assessment') => {
    const n = filled(d, group);
    return n === 0 ? t('mydata.notFilled') : `${n}/${fieldsIn(group).length}`;
  };

  const clear = () =>
    Alert.alert(t('mydata.clearAll'), t('mydata.clearConfirm'), [
      { text: t('mydata.cancel'), style: 'cancel' },
      { text: t('mydata.clearAll'), style: 'destructive', onPress: () => myData.clear() },
    ]);

  return (
    <Screen title={t('mydata.title')} back>
      <Gutter>
        <Text variant="h1">{t('mydata.title')}</Text>
        <Text variant="body">{t('mydata.intro')}</Text>
        {d.demoProfile && <Notice icon="info-circle">{t('mydata.demoBanner', { name: t(`mydata.demos.${d.demoProfile}.name`) })}</Notice>}
      </Gutter>

      <Gutter>
        <ListGroup>
          <ListRow icon="id" label={t('mydata.sections.person')} value={sectionValue('person')} onPress={() => router.push('/mydata/person')} />
          <ListRow icon="map-2" label={t('mydata.sections.address')} value={sectionValue('address')} onPress={() => router.push('/mydata/address')} />
          <ListRow icon="receipt-tax" label={t('mydata.sections.assessment')} value={sectionValue('assessment')} onPress={() => router.push('/mydata/assessment')} last={serviceFields.length === 0} />
          {serviceFields.length > 0 && (
            <ListRow
              icon="list-check"
              label={t('mydata.sections.service')}
              value={serviceFilled === 0 ? t('mydata.notFilled') : `${serviceFilled}/${serviceFields.length}`}
              onPress={() => router.push('/mydata/regelingen')}
              last
            />
          )}
        </ListGroup>
      </Gutter>

      <Gutter>
        <Text variant="h2">{t('mydata.sections.income')}</Text>
        {d.incomeSources.length === 0 ? (
          <Text variant="body" color={role.textSubtle}>
            {t('mydata.incomeEmpty')}
          </Text>
        ) : (
          <View style={{ gap: 12 }}>
            {d.incomeSources.map((s) => {
              const type = sourceValue(s, 'D06');
              const gross = ((sourceValue(s, 'D11') as number | null) ?? 0) + ((sourceValue(s, 'D12') as number | null) ?? 0);
              return (
                <Pressable
                  key={s.id}
                  accessibilityRole="button"
                  onPress={() => router.push({ pathname: '/mydata/income/[id]', params: { id: s.id } })}
                  style={({ pressed }) => [styles.source, pressed && { backgroundColor: role.iconCircle }]}
                >
                  <View style={styles.sourceIcon}>
                    <Icon name={type === 'AOW' ? 'users' : type === 'LIJFRENTE' ? 'cash' : 'building-bank'} size={20} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text variant="bodyBold" color={role.heading}>
                      {(sourceValue(s, 'D09') as string | null) ?? t('mydata.newIncome')}
                    </Text>
                    <Text variant="small">
                      {[type ? t(`mydata.codes.D06.${type}`) : null, gross ? formatEuro(gross, language) : null].filter(Boolean).join(' · ')}
                    </Text>
                    <Text variant="small" color={role.textSubtle}>
                      {s.herkomst === 'BURGER' ? t('mydata.sourceFromYou') : t('mydata.sourceFromRegistry', { registry: 'UWV Polisadministratie' })}
                    </Text>
                  </View>
                  <Icon name="chevron-right" size={20} color={role.textSubtle} />
                </Pressable>
              );
            })}
          </View>
        )}
        <Button label={t('mydata.addIncome')} appearance="secondary" icon="plus" onPress={() => router.push({ pathname: '/mydata/income/[id]', params: { id: 'new' } })} />
      </Gutter>

      {d.incomeSources.length > 0 && (
        <Gutter>
          <View style={styles.confirm}>
            <Text variant="h3">{t('mydata.confirmTitle')}</Text>
            <Text variant="body">{t('mydata.confirmBody')}</Text>
            <View style={styles.switchRow}>
              <Text variant="bodyBold" color={role.heading} style={{ flex: 1 }}>
                {t('mydata.confirmSwitch')}
              </Text>
              <Switch
                accessibilityLabel={t('mydata.confirmSwitch')}
                value={d.incomeListConfirmed?.value === true}
                trackColor={{ true: role.accent }}
                onValueChange={(on) => myData.update((x) => confirmIncomeList(x, on))}
              />
            </View>
          </View>
        </Gutter>
      )}

      <Gutter>
        <ListGroup>
          <ListRow icon="user-circle" label={t('mydata.demoTitle')} onPress={() => router.push('/mydata/demo')} />
          <ListRow icon="trash" label={t('mydata.clearAll')} onPress={clear} last />
        </ListGroup>
      </Gutter>
    </Screen>
  );
}

const styles = StyleSheet.create({
  source: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: radius.card, backgroundColor: role.surface },
  sourceIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: role.iconCircle, alignItems: 'center', justifyContent: 'center' },
  confirm: { gap: 8, padding: 16, borderRadius: radius.card, backgroundColor: role.surface },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 4 },
});
