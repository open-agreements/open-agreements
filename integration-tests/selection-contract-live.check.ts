// Live-content check, NOT part of `npm test`: the default vitest include only
// matches *.test.ts / *.spec.ts. Run via `npm run check:selection-contract-live`.
//
// What this gate claims: each template in `required` below exists in the live
// `templates/` folder, is structurally sound, compiles, has source hashes that
// match its files, and fills with parity to `fillTemplate` (one generated
// complete input, every value of every closed selection domain, and omitted
// input against the verifier's reference). These are content properties only,
// derived from the compiled contract and the template's own files.
//
// What it does NOT claim: anything about any other template. The whole-corpus
// inventory at the end is a report; nothing a non-required template does can
// fail this check. Code behaviour (negative inputs, tampering, drift, missing
// markers, unfilled placeholders, exact counts and text) is tested on the
// frozen fixtures in the unit suite, not here.
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { compileSelectionContract } from '../src/core/selection-contract.js';
import { assertContentSatisfiesContract } from './helpers/selection-contract-invariants.js';
import { BONTERMS, COMMON_PAPER, LIVE_TEMPLATES_ROOT } from './helpers/selection-contract-templates.js';

const required: Record<string, string[]> = {
  [COMMON_PAPER]: [
    'common-paper-amendment', 'common-paper-business-associate-agreement', 'common-paper-cloud-service-agreement',
    'common-paper-csa-click-through', 'common-paper-independent-contractor-agreement', 'common-paper-letter-of-intent',
    'common-paper-mutual-nda', 'common-paper-one-way-nda', 'common-paper-order-form',
    'common-paper-software-license-agreement', 'common-paper-term-sheet',
  ],
  [BONTERMS]: ['bonterms-mutual-nda', 'bonterms-professional-services-agreement'],
};

for (const [segment, slugs] of Object.entries(required)) {
  describe(`live templates/${segment}: required templates satisfy the selection contract`, () => {
    for (const slug of slugs) {
      const label = `templates/${segment}/${slug}`;
      it(`${label}: present, sound, compiles, hashes match, fills with fillTemplate parity`, async () => {
        await assertContentSatisfiesContract(join(LIVE_TEMPLATES_ROOT, segment, slug), label);
      });
    }
  });
}

// Report only (moved here from the unit suite). The single blocking condition
// is a missing or empty live templates/ root. Everything else (enumeration,
// compilation, writing the report) is non-fatal: an error becomes a warning
// line and a field in the report. The inventory stops after a wall-clock
// budget and marks the report partial. Report path can be overridden with
// OA_SELECTION_CONTRACT_INVENTORY_PATH.
const INVENTORY_BUDGET_MS = 120_000;
const INVENTORY_REPORT = process.env.OA_SELECTION_CONTRACT_INVENTORY_PATH ?? '.cache/common-paper-declarative/inventory.json';

describe('live templates/: whole-corpus compiler inventory (report only)', () => {
  it('reports which live templates compile and why the others are declined', async () => {
    const hasTemplates = (() => {
      try {
        return readdirSync(LIVE_TEMPLATES_ROOT, { withFileTypes: true }).filter(entry => entry.isDirectory())
          .some(segment => readdirSync(join(LIVE_TEMPLATES_ROOT, segment.name), { withFileTypes: true }).some(entry => entry.isDirectory()));
      } catch {
        return false;
      }
    })();
    expect(hasTemplates, `${LIVE_TEMPLATES_ROOT} must exist and contain templates`).toBe(true);

    const warnings: string[] = [];
    const warn = (message: string) => { warnings.push(message); console.warn(`selection-contract inventory warning: ${message}`); };
    const describeError = (error: unknown) => (error instanceof Error ? `${error.name}: ${error.message}` : `non-Error throw: ${String(error)}`)
      .replace(/\s+/g, ' ').slice(0, 200);
    const folders = (dir: string): string[] => {
      try {
        return readdirSync(dir, { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
      } catch (error) {
        warn(`cannot list ${dir}: ${describeError(error)}`);
        return [];
      }
    };
    const candidates: { dir: string; path: string }[] = [];
    for (const segment of folders(LIVE_TEMPLATES_ROOT)) {
      for (const slug of folders(join(LIVE_TEMPLATES_ROOT, segment))) {
        candidates.push({ dir: join(LIVE_TEMPLATES_ROOT, segment, slug), path: `templates/${segment}/${slug}` });
      }
    }
    const rows: { path: string; status: 'compiles' | 'declined'; reason?: string }[] = [];
    const started = Date.now();
    let notVisited = 0;
    for (const [index, { dir, path }] of candidates.entries()) {
      if (Date.now() - started > INVENTORY_BUDGET_MS) {
        notVisited = candidates.length - index;
        warn(`budget of ${INVENTORY_BUDGET_MS} ms reached; ${notVisited} templates not visited`);
        break;
      }
      try {
        if (!existsSync(join(dir, 'metadata.yaml'))) continue;
        await compileSelectionContract(dir);
        rows.push({ path, status: 'compiles' });
      } catch (error) {
        rows.push({ path, status: 'declined', reason: describeError(error) });
      }
    }
    const report = { partial: notVisited > 0, notVisited, warnings, rows };
    try {
      mkdirSync(dirname(INVENTORY_REPORT), { recursive: true });
      writeFileSync(INVENTORY_REPORT, JSON.stringify(report, null, 2));
    } catch (error) {
      warn(`cannot write ${INVENTORY_REPORT}: ${describeError(error)}`);
    }
    const byReason = new Map<string, number>();
    for (const row of rows) if (row.reason) byReason.set(row.reason, (byReason.get(row.reason) ?? 0) + 1);
    console.log([
      `selection-contract inventory${report.partial ? ' (partial)' : ''}: ${rows.length} templates, ${rows.filter(row => row.status === 'compiles').length} compile, ${rows.filter(row => row.status === 'declined').length} declined, ${warnings.length} warnings`,
      ...[...byReason].sort((a, b) => b[1] - a[1]).map(([reason, count]) => `  ${count} × ${reason}`),
    ].join('\n'));
  }, INVENTORY_BUDGET_MS + 60_000);
});
