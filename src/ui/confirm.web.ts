// The web version of confirm.ts: React Native's Alert does nothing in a browser.
import type { ConfirmOptions } from './confirm';

export function confirmDestructive({ title, message, onConfirm }: ConfirmOptions): void {
  if (window.confirm(`${title}\n\n${message}`)) onConfirm();
}
