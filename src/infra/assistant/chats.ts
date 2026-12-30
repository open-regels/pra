// PRAatjes: conversations with the assistant, kept in the encrypted vault (plan §7.1).
import { useSyncExternalStore } from 'react';

import type { Answer } from '@/domain/assistant/types';

import { vaultKv } from '../security/vault';

export type Message = { role: 'user'; text: string } | { role: 'assistant'; answer: Answer };
export type Chat = { id: string; startedAt: string; title: string; messages: Message[] };

const KEY = 'chats.v1';
/** Kept: the newest conversations. Older ones are dropped when a new one starts. */
const LIMIT = 30;
let current: Chat[] | null = null;
const listeners = new Set<() => void>();

const get = (): Chat[] => (current ??= vaultKv.get<Chat[]>(KEY) ?? []);
const save = (next: Chat[]) => {
  current = next;
  vaultKv.set(KEY, next);
  listeners.forEach((l) => l());
};

export const chats = {
  get,
  find: (id: string) => get().find((c) => c.id === id) ?? null,
  /** Stores a conversation, newest first. */
  put(chat: Chat) {
    save([chat, ...get().filter((c) => c.id !== chat.id)].slice(0, LIMIT));
  },
  clear() {
    save([]);
  },
  /** After an erase: forget the copy in memory. */
  reset() {
    current = null;
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

export const useChats = () => useSyncExternalStore(chats.subscribe, get, () => []);
