// Asks before a destructive action (erase, remove). On the web, confirm.web.ts.
import { Alert } from 'react-native';

export type ConfirmOptions = { title: string; message: string; cancel: string; confirm: string; onConfirm: () => void };

export function confirmDestructive({ title, message, cancel, confirm, onConfirm }: ConfirmOptions): void {
  Alert.alert(title, message, [
    { text: cancel, style: 'cancel' },
    { text: confirm, style: 'destructive', onPress: onConfirm },
  ]);
}
