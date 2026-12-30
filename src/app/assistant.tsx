// The assistant (plan §7, 2024 "Zoeken", "PRAatjes" and "Meldingen"). Opened from the header's
// face, the dashboard search, or a regulation (then that regulation is what it talks about).

import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Conversation } from '@/features/assistant/Conversation';
import { buildContext } from '@/features/assistant/context';
import { notifications } from '@/features/assistant/notifications';
import { useRegulations } from '@/features/regulations/store';
import { useT } from '@/i18n';
import { chats, useChats, type Chat, type Message } from '@/infra/assistant/chats';
import { assistant, sentenceModel } from '@/infra/assistant/model';
import { Button, EmptyState, Icon, ListGroup, ListRow, Text, tokens } from '@/ui';

const { role, layout, radius } = tokens;
type Tab = 'search' | 'chats' | 'notifications';

const newChat = (): Chat => ({ id: `${Date.now()}`, startedAt: new Date().toISOString(), title: '', messages: [] });

export default function Assistant() {
  const { t, language } = useT();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ focus?: string; q?: string }>();
  const [tab, setTab] = useState<Tab>('search');
  const [chat, setChat] = useState<Chat>(newChat);
  const [busy, setBusy] = useState(false);
  // In the web demo the sentence model downloads on first use: start it now, not on the first question.
  useEffect(() => sentenceModel.prepare?.(), []);
  const saved = useChats();
  const regulations = useRegulations(language);
  const asked = useRef(false);

  const ask = async (question: string) => {
    const before: Message[] = [...chat.messages, { role: 'user', text: question }];
    setChat((c) => ({ ...c, messages: before }));
    setBusy(true);
    const history = chat.messages.map((m) => (m.role === 'user' ? { role: 'user' as const, text: m.text } : { role: 'assistant' as const, text: m.answer.text }));
    const ctx = await buildContext(language, t, params.focus);
    const answer = await assistant.ask(question, ctx, history);
    const next: Chat = { ...chat, title: chat.title || question, messages: [...before, { role: 'assistant', answer }] };
    setChat(next);
    chats.put(next);
    setBusy(false);
  };

  // A question typed in the dashboard search is asked straight away.
  useEffect(() => {
    if (params.q && !asked.current) {
      asked.current = true;
      void ask(params.q);
    }
    // Asked once, when the screen opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Answers are scripted from the app's texts and outcomes; the model only recognises the question.
  const notice = t('assistant.scripted');
  const items = notifications(regulations.items, t);
  const tabs: { id: Tab; icon: 'search' | 'messages' | 'bell'; label: string }[] = [
    { id: 'search', icon: 'search', label: t('assistant.tabs.search') },
    { id: 'chats', icon: 'messages', label: t('assistant.tabs.chats') },
    { id: 'notifications', icon: 'bell', label: items.length > 0 ? `${t('assistant.tabs.notifications')} (${items.length})` : t('assistant.tabs.notifications') },
  ];

  return (
    <View style={[styles.page, { paddingTop: Math.max(insets.top, 12) }]}>
      <View style={styles.head}>
        <Text variant="h3" style={{ flex: 1 }} accessibilityRole="header">
          {t('common.assistant')}
        </Text>
        <Pressable accessibilityRole="button" accessibilityLabel={t('common.back')} onPress={() => router.back()} hitSlop={10} style={styles.close}>
          <Icon name="x" size={26} />
        </Pressable>
      </View>
      <View style={styles.tabs} accessibilityRole="tablist">
        {tabs.map((x) => (
          <Pressable
            key={x.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === x.id }}
            onPress={() => setTab(x.id)}
            style={[styles.tab, tab === x.id && styles.tabOn]}
          >
            <Icon name={x.icon} size={18} color={tab === x.id ? role.surface : role.heading} />
            <Text variant="smallBold" numberOfLines={1} color={tab === x.id ? role.surface : role.heading}>
              {x.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {tab === 'search' && <Conversation messages={chat.messages} busy={busy} onAsk={ask} notice={notice} />}

      {tab === 'chats' && (
        <View style={styles.pane}>
          <Button
            label={t('assistant.newChat')}
            icon="plus"
            onPress={() => {
              setChat(newChat());
              setTab('search');
            }}
          />
          {saved.length === 0 ? (
            <EmptyState icon="messages" title={t('assistant.noChats')} body={t('assistant.noChatsBody')} />
          ) : (
            <>
              <ListGroup>
                {saved.map((c, i) => (
                  <ListRow
                    key={c.id}
                    icon="message-circle"
                    label={c.title}
                    value={new Date(c.startedAt).toLocaleDateString(language)}
                    last={i === saved.length - 1}
                    onPress={() => {
                      setChat(c);
                      setTab('search');
                    }}
                  />
                ))}
              </ListGroup>
              <Button label={t('assistant.deleteChats')} icon="trash" appearance="secondary" onPress={() => chats.clear()} />
            </>
          )}
        </View>
      )}

      {tab === 'notifications' && (
        <View style={styles.pane}>
          {items.length === 0 ? (
            <EmptyState icon="bell" title={t('assistant.noNotifications')} body={t('assistant.noNotificationsBody')} />
          ) : (
            <ListGroup>
              {items.map((n, i) => (
                <ListRow
                  key={n.id}
                  icon={n.icon}
                  label={n.text}
                  last={i === items.length - 1}
                  onPress={() => {
                    router.dismiss();
                    router.push({ pathname: '/regeling/[id]/uitkomst', params: { id: n.serviceId } });
                  }}
                />
              ))}
            </ListGroup>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: role.page },
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: layout.gutter, minHeight: layout.minTouch },
  close: { width: layout.minTouch, height: layout.minTouch, alignItems: 'flex-end', justifyContent: 'center' },
  tabs: { flexDirection: 'row', gap: 8, paddingHorizontal: layout.gutter, paddingVertical: 8 },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: layout.minTouch,
    paddingHorizontal: 8,
    borderRadius: radius.round,
    borderWidth: 1,
    borderColor: role.action,
  },
  tabOn: { backgroundColor: role.action },
  pane: { flex: 1, padding: layout.gutter, gap: 16 },
});
