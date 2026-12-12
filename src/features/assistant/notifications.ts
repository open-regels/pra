// Meldingen (2024): a read-only list for now, derived from the latest checks. A regulation
// that asks the citizen to act comes first, then those with missing data.

import type { Translate } from '@/domain/assistant/types';
import type { IconName } from '@/ui';

import type { Regulation } from '../regulations/store';

export type Notification = { id: string; serviceId: string; text: string; icon: IconName };

export function notifications(items: Regulation[], t: Translate): Notification[] {
  const attention = items
    .filter((r) => r.result?.attention)
    .map((r) => ({ id: `${r.service.identifier}.attention`, serviceId: r.service.identifier, text: t('assistant.notifyAttention', { title: r.service.title }), icon: 'alert-triangle' as const }));
  const missing = items
    .filter((r) => (r.result?.missing.length ?? 0) > 0)
    .map((r) => ({ id: `${r.service.identifier}.missing`, serviceId: r.service.identifier, text: t('assistant.notifyMissing', { title: r.service.title }), icon: 'info-circle' as const }));
  return [...attention, ...missing];
}
