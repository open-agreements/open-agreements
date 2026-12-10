// Live-content check, NOT part of `npm test`: the default vitest include only
// matches *.test.ts / *.spec.ts. Run via `npm run check:selection-contract-live`.
import { describe, it } from 'vitest';
import { resolve } from 'node:path';
import {
  assertPsaClosedRadioDomainParity,
  assertPsaRejectsChangedProvenanceRecipe,
} from './helpers/selection-contract-psa.js';

const template = 'templates/bonterms-cc0-1.0/bonterms-professional-services-agreement';
const source = resolve(template);

describe(`live template ${template} satisfies the selection contract`, () => {
  it(`${template}: compiles with closed deliverables_type domain, fillTemplate parity, rejects out-of-domain value`, async () => {
    await assertPsaClosedRadioDomainParity(source);
  });
  it(`${template}: rejects a changed provenance recipe`, async () => {
    await assertPsaRejectsChangedProvenanceRecipe(source);
  });
});
