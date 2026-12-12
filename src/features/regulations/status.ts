// A check result as the 2024 regulation card shows it: a colour, an icon and one line.
// Green: nothing to do. Orange: data is missing or uncertain. Red: the citizen should act.

import type { TestResult } from '@/domain/rules/test-result';
import type { IconName } from '@/ui/Icon';

export type CardStatus = { tone: 'green' | 'orange' | 'red' | 'grey'; icon: IconName; key: string; count?: number };

export function cardStatus(result: TestResult | null): CardStatus {
  if (!result) return { tone: 'grey', icon: 'clock', key: 'regulations.checking' };
  switch (result.status) {
    case 'error':
      return { tone: 'grey', icon: 'info-circle', key: 'regulations.statusUnavailable' };
    case 'notApplicable':
      return { tone: 'grey', icon: 'info-circle', key: 'regulations.statusNotApplicable' };
    case 'missingData':
      return { tone: 'orange', icon: 'clock', key: 'regulations.statusMissing', count: result.missing.length };
    case 'computed':
      if (result.attention) return { tone: 'red', icon: 'alert-triangle', key: 'regulations.statusAttention' };
      if (result.indicative) return { tone: 'orange', icon: 'info-circle', key: 'regulations.statusIndicative' };
      return { tone: 'green', icon: 'circle-check', key: 'regulations.statusComplete' };
  }
}

/** The explanation's status text for a result (its `status` table key). */
export const statusKey = (r: TestResult) =>
  r.error === 'rulesUnavailable' ? 'rulesUnavailable' : r.status === 'computed' && r.indicative ? 'indicative' : r.status;
