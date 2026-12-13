// Edit one general My Data section: personal details or address. The data of one service
// (such as the tax assessment) is on that service's page, mydata/regeling/[id].
import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { fieldsIn, type ProfileFieldId } from '@/domain/mydata/catalogue';
import { setField, valueOf } from '@/domain/mydata/mydata';
import { FieldInput } from '@/features/mydata/FieldInput';
import { useFieldForm } from '@/features/mydata/useFieldForm';
import { useT } from '@/i18n';
import { myData } from '@/infra/mydata-store';
import { Button, Gutter, Screen, Text } from '@/ui';

const SECTIONS = ['person', 'address'] as const;
type Section = (typeof SECTIONS)[number];

export default function SectionScreen() {
  const { section } = useLocalSearchParams<{ section: string }>();
  const s: Section = (SECTIONS as readonly string[]).includes(section) ? (section as Section) : 'person';
  return <SectionForm key={s} section={s} />;
}

function SectionForm({ section }: { section: Section }) {
  const { t } = useT();
  const defs = fieldsIn(section);
  const stored = myData.get();
  const form = useFieldForm(defs, (id) => valueOf(stored, id as ProfileFieldId));

  const save = () => {
    const values = form.submit();
    if (!values) return;
    myData.update((d) => Object.entries(values).reduce((acc, [id, v]) => setField(acc, id as ProfileFieldId, v), d));
    router.back();
  };

  return (
    <Screen title={t(`mydata.sections.${section}`)} back>
      <Gutter>
        <Text variant="h1">{t(`mydata.sections.${section}`)}</Text>
        <Text variant="body">{t(`mydata.sectionHints.${section}`)}</Text>
      </Gutter>
      <Gutter gap={24}>
        {defs.map((def) => (
          <FieldInput
            key={def.id}
            def={def}
            draft={form.drafts[def.id]}
            onChange={(v) => form.set(def.id, v)}
            error={form.errors[def.id]}
            stored={stored.fields[def.id as ProfileFieldId]}
          />
        ))}
      </Gutter>
      <Gutter>
        <View style={{ gap: 8 }}>
          <Button label={t('mydata.save')} onPress={save} />
          <Button label={t('mydata.cancel')} appearance="subtle" onPress={() => router.back()} />
        </View>
      </Gutter>
    </Screen>
  );
}
