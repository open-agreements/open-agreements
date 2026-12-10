import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import AdmZip from 'adm-zip';
import { expect } from 'vitest';
import { compileSelectionContract, fillSelectionContract } from '../../src/core/selection-contract.js';
import { fillTemplate } from '../../src/core/engine.js';

const xmlParts = (path: string) => Object.fromEntries(new AdmZip(readFileSync(path)).getEntries()
  .filter(e => !e.isDirectory).map(e => [e.entryName, e.getData().toString('base64')]));

async function withTemporaryDirectory<T>(prefix: string, run: (dir: string) => Promise<T>): Promise<T> {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  try {
    return await run(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Compile, closed domain, legacy parity (licensed/assigned/omitted) and out-of-domain rejection. */
export async function assertPsaClosedRadioDomainParity(psaSource: string): Promise<void> {
  await withTemporaryDirectory('oa-psa-parity-', async dir => {
    const contract = await compileSelectionContract(psaSource);
    expect(contract.selectionEnums, 'selectionEnums').toEqual({ deliverables_type: ['licensed', 'assigned'] });
    const base = { customer_name: 'Customer', provider_name: 'Provider', effective_date: '2026-09-12' };
    for (const deliverables_type of ['licensed', 'assigned', undefined]) {
      const input = deliverables_type ? { ...base, deliverables_type } : base;
      const id = deliverables_type ?? 'omitted';
      await fillSelectionContract(psaSource, contract, input, join(dir, `${id}-new.docx`));
      await fillTemplate({ templateDir: psaSource, values: input, outputPath: join(dir, `${id}-legacy.docx`) });
      expect(xmlParts(join(dir, `${id}-new.docx`)), `fillTemplate parity for deliverables_type=${id}`)
        .toEqual(xmlParts(join(dir, `${id}-legacy.docx`)));
    }
    await expect(fillSelectionContract(psaSource, contract, { deliverables_type: 'other' }, join(dir, 'invalid.docx')),
      'out-of-domain deliverables_type must be rejected').rejects.toThrow('Invalid input');
  });
}

/** A contract compiled before the provenance recipe changed must be refused. */
export async function assertPsaRejectsChangedProvenanceRecipe(psaSource: string): Promise<void> {
  await withTemporaryDirectory('oa-psa-recipe-', async dir => {
    cpSync(psaSource, dir, { recursive: true });
    const contract = await compileSelectionContract(dir);
    const recipe = join(dir, 'source.json');
    const original = readFileSync(recipe, 'utf8');
    const changed = original.replace('psa-cover-page.docx', 'changed-cover-page.docx');
    expect(changed, 'source.json must reference psa-cover-page.docx').not.toBe(original);
    writeFileSync(recipe, changed);
    await expect(fillSelectionContract(dir, contract, {}, join(dir, 'output.docx')),
      'changed provenance recipe must be rejected').rejects.toThrow('Contract/source mismatch; regenerate and verify');
  });
}
