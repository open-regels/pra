// The documents the app has without a network: the themes and life events of content/ (SEED),
// and the services of the service model repository as last recorded (repository.seed.json,
// `npm run content:record`). The tests read services from here, as the app does offline.
import type { ServiceBinding } from '../../src/domain/content/types';
import type { Seed } from '../../src/infra/content/document-register';
import REPOSITORY_SEED from '../../src/infra/content/repository.seed.json';
import { SEED } from '../../src/infra/content/seed.generated';

export const CONTENT: Seed = { ...SEED, ...REPOSITORY_SEED };

/** The PA's service: the Belastingdienst's Loonheffingen PA, in the repository. */
export const PA = 'loonheffingen-pa';
/** Flevoland's home battery subsidy, in the repository. */
export const THUISBATTERIJ = 'thuisbatterij';

export const bindingOf = (identifier: string) => CONTENT[`services/${identifier}/binding.json`] as ServiceBinding;
