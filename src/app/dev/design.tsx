// Developer catalogue of the design-system components, for reviewing them side by side
// with the 2024 Figma frames and Storybook snapshots.
import { useState } from 'react';
import { View } from 'react-native';

import { Button, ChoiceChips, Gutter, Icon, ListGroup, ListRow, Notice, Pictogram, Screen, SearchField, Text, TextLink, type TextVariant } from '@/ui';
import { hasProprietaryAssets } from '@/ui/proprietary.generated';
import { color, role } from '@/ui/tokens';

const TYPE: TextVariant[] = ['h1', 'h2', 'h3', 'h4', 'h5', 'lead', 'body', 'bodyBold', 'small', 'label'];
const SWATCHES = [
  ['heading', role.heading],
  ['text', role.text],
  ['accent', role.accent],
  ['accentSoft', role.accentSoft],
  ['attention', role.attention],
  ['newsCard', role.newsCard],
  ['iconCircle', role.iconCircle],
  ['page', role.page],
  ['statusGreen', role.statusGreen],
  ['statusRed', role.statusRed],
] as const;

export default function DesignCatalogue() {
  const [choice, setChoice] = useState<'a' | 'b'>('a');
  return (
    <Screen title="Ontwerpsysteem" back>
      <Gutter>
        <Text variant="small" color={role.textSubtle}>
          {hasProprietaryAssets ? 'Rijksoverheid Sans en 2024-pictogrammen geladen (lokaal).' : 'Zonder 2024-assets: systeemlettertype en Tabler-iconen.'}
        </Text>
        {TYPE.map((v) => (
          <Text key={v} variant={v}>
            {v} · Belasting 2026: moet ik bijbetalen?
          </Text>
        ))}
      </Gutter>

      <Gutter gap={12}>
        <Text variant="h3">Kleuren</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {SWATCHES.map(([name, hex]) => (
            <View key={name} style={{ width: 96, gap: 4 }}>
              <View style={{ height: 40, borderRadius: 8, backgroundColor: hex, borderWidth: 1, borderColor: color.gray200 }} />
              <Text variant="small">{name}</Text>
              <Text variant="small" color={role.textSubtle}>{hex}</Text>
            </View>
          ))}
        </View>
      </Gutter>

      <Gutter gap={12}>
        <Text variant="h3">Knoppen en links</Text>
        <Button label="Doe de check" />
        <Button label="Gegevens toevoegen" appearance="secondary" />
        <Button label="Herinner mij later" appearance="subtle" />
        <Button label="Aanvragen" disabled />
        <TextLink label="Bekijk pagina" />
        <TextLink label="Print stappenplan" icon="printer" />
      </Gutter>

      <Gutter gap={12}>
        <Text variant="h3">Formulieren</Text>
        <SearchField placeholder="Waar bent u naar op zoek?" />
        <ChoiceChips label="Aanspreekvorm" value={choice} onChange={setChoice} options={[{ value: 'a', label: 'Je/jij' }, { value: 'b', label: 'U' }]} />
        <Notice>Let op: dit is een indicatie. De Belastingdienst stelt het definitieve bedrag vast.</Notice>
      </Gutter>

      <Gutter gap={12}>
        <Text variant="h3">Iconen</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16, alignItems: 'center' }}>
          {(['layout-grid', 'list-check', 'settings', 'search', 'clock', 'bookmark', 'bookmark-filled', 'printer', 'mail', 'phone', 'map-pin'] as const).map((n) => (
            <Icon key={n} name={n} />
          ))}
          <Pictogram name="Gezicht" fallback="mood-smile" size={40} />
          <Pictogram name="Belastingen" fallback="receipt-tax" size={40} />
        </View>
        <ListGroup>
          <ListRow icon="id" label="Mijn gegevens" onPress={() => {}} />
          <ListRow icon="info-circle" label="Over de PRA" value="v1.0.0" last />
        </ListGroup>
      </Gutter>
    </Screen>
  );
}
