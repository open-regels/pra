// The explanation page of a regulation (2024 Figure 25): organisation, title, reading time
// and bookmark, the general explanation, the check (Figure 26), contact, and the laws.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { useServiceContent } from '@/features/regulations/content';
import { ContactPoints, openHref, ReviewNotice } from '@/features/regulations/parts';
import { StatusLine } from '@/features/regulations/RegulationCard';
import { findRegulation, useRegulations } from '@/features/regulations/store';
import { useT } from '@/i18n';
import { bookmarks, useBookmarked } from '@/infra/bookmarks';
import { useMyData } from '@/infra/mydata-store';
import { AssistantBubble, Disclosure, EmptyState, Gutter, Icon, Screen, Text, TextLink, tokens } from '@/ui';

export default function RegulationPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, language } = useT();
  const [dutch, setDutch] = useState(false);
  const { content, failed } = useServiceContent(id, language, dutch);
  const data = useMyData();
  const regulation = findRegulation(useRegulations(language), id);
  const bookmarked = useBookmarked(id);
  const empty = Object.keys(data.fields).length === 0 && data.incomeSources.length === 0;

  if (!content) {
    return (
      <Screen title={t('regulations.title')} back>
        {failed ? <EmptyState icon="alert-triangle" title={t('regulation.notFound')} body={t('regulations.statusUnavailable')} /> : <ActivityIndicator color={tokens.role.action} />}
      </Screen>
    );
  }
  const { service, explanation } = content;
  const s = service.doc;
  const e = explanation.doc;

  return (
    <Screen title={s.title} back assistantFocus={id}>
      <Gutter>
        <View style={{ gap: 4 }}>
          <Text variant="smallBold" color={tokens.role.accent}>
            {s.competentAuthority.name}
          </Text>
          <Text variant="h1">{s.title}</Text>
        </View>

        <View style={styles.meta}>
          <Icon name="clock" size={20} />
          <Text variant="smallBold" style={{ flex: 1 }}>
            {t('common.readTime', { count: e.readingTimeMinutes })}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={bookmarked ? t('common.bookmarked') : t('common.bookmark')}
            accessibilityState={{ selected: bookmarked }}
            onPress={() => bookmarks.toggle(id)}
            hitSlop={10}
          >
            <Icon name="bookmark" size={24} color={bookmarked ? tokens.role.accent : tokens.role.heading} />
          </Pressable>
        </View>

        <Text variant="body">{s.description}</Text>
        <ReviewNotice doc={explanation} dutch={dutch} onToggle={() => setDutch((d) => !d)} />

        {empty ? (
          <AssistantBubble
            title={t('regulation.fillTitle')}
            linkLabel={t('regulation.fillAction')}
            onLink={() => router.push({ pathname: '/mydata/regeling/[id]', params: { id, from: 'service' } })}
          >
            {t('regulation.fillBody')}
          </AssistantBubble>
        ) : (
          <AssistantBubble
            title={t('regulation.checkTitle')}
            linkLabel={t('regulation.doCheck')}
            onLink={() => router.push({ pathname: '/regeling/[id]/uitkomst', params: { id } })}
          >
            {t('regulation.checkBody')}
          </AssistantBubble>
        )}
        {regulation && !empty && <StatusLine regulation={regulation} />}
        <TextLink
          label={t('regulation.editData')}
          icon="user-circle"
          onPress={() => router.push({ pathname: '/mydata/regeling/[id]', params: { id, from: 'service' } })}
        />

        {e.sections.map((section) => (
          <Disclosure key={section.id} title={section.title}>
            <Text variant="body">{section.body}</Text>
          </Disclosure>
        ))}

        {s.contactPoints.length > 0 && (
          <Disclosure title={t('regulation.contact')}>
            <ContactPoints points={s.contactPoints} />
          </Disclosure>
        )}

        {s.legalResources.length > 0 && (
          <Disclosure title={t('regulation.laws')} initiallyOpen={false}>
            {s.legalResources.map((r) => (
              <TextLink key={r.uri} label={r.title} icon="scale" onPress={() => openHref(r.uri)} />
            ))}
          </Disclosure>
        )}
      </Gutter>
    </Screen>
  );
}

const styles = StyleSheet.create({
  meta: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: tokens.role.surface, borderRadius: tokens.radius.lg, padding: 16 },
});
