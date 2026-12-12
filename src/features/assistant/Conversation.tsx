// The conversation (2024 "Zoeken"): the assistant's answers in white bubbles under its face,
// the citizen's questions in navy on the right, links onward under each answer, and the next
// questions as chips above the input.

import { router, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, type ScrollViewInstance } from 'react-native';

import type { Answer, Link } from '@/domain/assistant/types';
import { useT } from '@/i18n';
import { type Message } from '@/infra/assistant/chats';
import { Icon, Pictogram, Text, tokens, useFontFamilies } from '@/ui';

const { role, radius, layout, color } = tokens;

export function openLink(href: string) {
  if (/^(https?|tel|mailto):/.test(href)) return void Linking.openURL(href);
  // The assistant is a modal: close it, then go where the link points.
  router.dismiss();
  router.push(href as Href);
}

function LinkChip({ link }: { link: Link }) {
  const tel = link.href.startsWith('tel:');
  const external = /^https?:/.test(link.href);
  return (
    <Pressable accessibilityRole="link" onPress={() => openLink(link.href)} style={({ pressed }) => [styles.linkChip, pressed && { opacity: 0.7 }]}>
      <Icon name={tel ? 'phone' : external ? 'external-link' : 'arrow-right'} size={18} color={role.action} />
      <Text variant="smallBold" color={role.action}>
        {link.label}
      </Text>
    </Pressable>
  );
}

function AssistantMessage({ answer }: { answer: Answer }) {
  const { t } = useT();
  const sources = [...new Map(answer.facts.filter((f) => f.source).map((f) => [f.source!.href, f.source!])).values()];
  const shownLinks = answer.links.length > 0 ? answer.links : sources;
  return (
    <View style={styles.assistantRow}>
      <View style={styles.face}>
        <Pictogram name="Gezicht" fallback="mood-smile" size={28} />
      </View>
      <View style={styles.assistantCol}>
        <View style={styles.assistantBubble}>
          <Text variant="body" color={role.heading}>
            {answer.text}
          </Text>
          {answer.provider === 'model' && sources.length > 0 && (
            <Text variant="small" color={role.textSubtle}>
              {t('assistant.sources')}: {sources.map((s) => s.label).join(', ')}
            </Text>
          )}
        </View>
        {shownLinks.length > 0 && (
          <View style={styles.links}>
            {shownLinks.map((l) => (
              <LinkChip key={l.href} link={l} />
            ))}
          </View>
        )}
      </View>
    </View>
  );
}

function UserMessage({ text }: { text: string }) {
  return (
    <View style={styles.userBubble}>
      <Text variant="body" color={color.white}>
        {text}
      </Text>
    </View>
  );
}

export function Conversation({
  messages,
  busy,
  onAsk,
  notice,
}: {
  messages: Message[];
  busy: boolean;
  onAsk: (question: string) => void;
  notice: string;
}) {
  const { t } = useT();
  const fonts = useFontFamilies();
  const [draft, setDraft] = useState('');
  const scroll = useRef<ScrollViewInstance>(null);
  const last = messages[messages.length - 1];
  const suggestions = last?.role === 'assistant' ? last.answer.suggestions : [t('assistant.suggest.about'), t('assistant.suggest.start'), t('assistant.suggest.result')];

  useEffect(() => {
    const id = setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
    return () => clearTimeout(id);
  }, [messages.length, busy]);

  const send = (text: string) => {
    const q = text.trim();
    if (!q || busy) return;
    setDraft('');
    onAsk(q);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}>
      <ScrollView ref={scroll} contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
        <Text variant="small" color={role.textSubtle} center>
          {notice}
        </Text>
        {messages.length === 0 && (
          <AssistantMessage answer={{ intent: 'greeting', text: t('assistant.facts.greeting'), facts: [], links: [], suggestions: [], provider: 'scripted' }} />
        )}
        {messages.map((m, i) => (m.role === 'user' ? <UserMessage key={i} text={m.text} /> : <AssistantMessage key={i} answer={m.answer} />))}
        {busy && (
          <View style={styles.thinking} accessibilityLiveRegion="polite">
            <ActivityIndicator color={role.action} />
            <Text variant="small" color={role.textSubtle}>
              {t('assistant.thinking')}
            </Text>
          </View>
        )}
      </ScrollView>

      <View style={styles.bottom}>
        {!busy && suggestions.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.suggestions} keyboardShouldPersistTaps="handled">
            {suggestions.map((s) => (
              <Pressable key={s} accessibilityRole="button" onPress={() => send(s)} style={({ pressed }) => [styles.suggestion, pressed && { opacity: 0.7 }]}>
                <Text variant="smallBold" color={role.heading}>
                  {s}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        )}
        <View style={styles.inputRow}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder={t('assistant.placeholder')}
            placeholderTextColor={role.placeholder}
            accessibilityLabel={t('assistant.placeholder')}
            returnKeyType="send"
            onSubmitEditing={() => send(draft)}
            style={[styles.input, fonts.regular]}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('assistant.send')}
            disabled={busy || !draft.trim()}
            onPress={() => send(draft)}
            style={[styles.send, (busy || !draft.trim()) && { opacity: 0.4 }]}
          >
            <Icon name="send" size={22} color={color.white} />
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  list: { padding: layout.gutter, gap: 16, paddingBottom: 24 },
  assistantRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  face: { width: 40, height: 40, borderRadius: radius.round, backgroundColor: role.surface, alignItems: 'center', justifyContent: 'center', ...tokens.shadow.card },
  assistantCol: { flex: 1, gap: 8 },
  assistantBubble: { backgroundColor: role.surface, borderRadius: radius.lg, borderTopLeftRadius: radius.sm, padding: 16, gap: 8, ...tokens.shadow.card },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  linkChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: layout.minTouch,
    paddingHorizontal: 12,
    borderRadius: radius.round,
    borderWidth: 1,
    borderColor: role.action,
    backgroundColor: role.surface,
  },
  userBubble: { alignSelf: 'flex-end', maxWidth: '85%', backgroundColor: role.action, borderRadius: radius.lg, borderBottomRightRadius: radius.sm, paddingHorizontal: 16, paddingVertical: 12 },
  thinking: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 48 },
  bottom: { borderTopWidth: 1, borderTopColor: role.border, backgroundColor: role.surface, paddingBottom: 24 },
  suggestions: { paddingHorizontal: layout.gutter, paddingTop: 12, gap: 8 },
  suggestion: { minHeight: layout.minTouch, justifyContent: 'center', paddingHorizontal: 14, borderRadius: radius.round, backgroundColor: role.accentSoft },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: layout.gutter, paddingTop: 12 },
  input: { flex: 1, minHeight: 48, borderWidth: 1, borderColor: role.formBorder, borderRadius: radius.input, paddingHorizontal: 16, fontSize: 16, color: role.text },
  send: { width: 48, height: 48, borderRadius: radius.round, backgroundColor: role.action, alignItems: 'center', justifyContent: 'center' },
});
