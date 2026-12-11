import { createHash } from 'node:crypto';
import { appendFileSync, cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import AdmZip from 'adm-zip';
import yaml from 'js-yaml';
import { listCommands } from 'docx-templates';
import { expect } from 'vitest';
import { compileSelectionContract, fillSelectionContract, type SelectionContract } from '../../src/core/selection-contract.js';
import { fillTemplate } from '../../src/core/engine.js';
import { selectionReferenceInputs } from '../../scripts/verify-thirdparty-contracts.js';

/**
 * Two layers of selection-contract assertions.
 *
 * Content properties (`assertContentSatisfiesContract`): what a template's
 * content must satisfy for the code to fill it correctly. Everything is
 * derived from the compiled contract and the template's own files, so these
 * are safe on content that changes. They run on the frozen fixtures and on the
 * listed live templates (`npm run check:selection-contract-live`).
 *
 * Code behaviour (`assertCodeBehaviourOnFixture`): negative inputs, tampering,
 * drift, missing markers, nothing left unfilled. These test the code and run
 * on the frozen fixtures only, where the text is known and stable.
 */

type Values = Record<string, string | boolean>;

const xmlParts = (path: string) => Object.fromEntries(new AdmZip(readFileSync(path)).getEntries()
  .filter(e => !e.isDirectory).map(e => [e.entryName, e.getData().toString('base64')]));
const sha256 = (path: string) => createHash('sha256').update(readFileSync(path)).digest('hex');
const MISMATCH = 'Contract/source mismatch; regenerate and verify';

export const JSON_SIDECARS = ['selections.json', 'replacements.json', 'clean.json', 'source.json'] as const;

async function withTemporaryDirectory<T>(prefix: string, run: (dir: string) => Promise<T>): Promise<T> {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  try {
    return await run(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const isStatic = (contract: SelectionContract) => Boolean(contract.capabilities?.staticUnparameterized);
const computedFields = (contract: SelectionContract) => new Set(contract.computedFields as readonly string[]);

/**
 * A complete, valid input derived only from the compiled contract. Text and
 * date fields get short fixed values, never their defaults (a legitimate
 * default may exceed the 10,000-character input limit; the omitted-input case
 * exercises real defaults). Closed fields get an allowed value that fits.
 */
export function representativeInput(contract: SelectionContract): Values {
  if (isStatic(contract)) return {};
  const computed = computedFields(contract);
  return Object.fromEntries(contract.metadata.fields
    .filter(field => !computed.has(field.name))
    .map(field => {
      const domain = contract.selectionEnums[field.name];
      const allowed = domain ?? (field.type === 'enum' ? field.options ?? [] : undefined);
      const fallback = field.default !== undefined ? String(field.default) : undefined;
      const fits = (candidate: string) => candidate.length <= 10_000;
      const value: string | boolean = field.type === 'boolean'
        ? fallback === 'true'
        : allowed
          ? fallback !== undefined && allowed.includes(fallback) && fits(fallback) ? fallback : allowed.find(fits) ?? allowed[0]
          : field.type === 'date' ? '2026-09-12' : `Synthetic ${field.name}`;
      return [field.name, value];
    }));
}

// ---------------------------------------------------------------------------
// Content properties (fixtures and listed live templates)
// ---------------------------------------------------------------------------

/**
 * metadata.yaml parses; a bundled template's template.docx opens as a zip;
 * every JSON sidecar parses. Throws an error naming the template and the rule.
 */
export function assertStructurallySound(dir: string, label: string): void {
  const fail = (rule: string): never => { throw new Error(`${label}: ${rule}`); };
  if (!existsSync(dir)) fail('template folder is missing');
  if (!existsSync(join(dir, 'metadata.yaml'))) fail('metadata.yaml is missing');
  let parsed: unknown;
  try {
    parsed = yaml.load(readFileSync(join(dir, 'metadata.yaml'), 'utf8'));
  } catch (error) {
    fail(`metadata.yaml does not parse (${(error as Error).message.split('\n')[0]})`);
  }
  if (!parsed || typeof parsed !== 'object') fail('metadata.yaml is not a mapping');
  if ((parsed as { distribution?: unknown }).distribution === 'bundled') {
    if (!existsSync(join(dir, 'template.docx'))) fail('template.docx is missing (metadata says distribution: bundled)');
    let documentXml: unknown;
    try {
      documentXml = new AdmZip(readFileSync(join(dir, 'template.docx'))).getEntry('word/document.xml');
    } catch (error) {
      fail(`template.docx does not open as a zip (${(error as Error).message})`);
    }
    if (!documentXml) fail('template.docx has no word/document.xml');
  }
  for (const sidecar of readdirSync(dir).filter(name => name.endsWith('.json'))) {
    try {
      JSON.parse(readFileSync(join(dir, sidecar), 'utf8'));
    } catch (error) {
      fail(`${sidecar} does not parse (${(error as Error).message})`);
    }
  }
}

/** Every source artifact present, template.docx included, is hashed into the contract with its actual SHA-256. */
export function assertSourcesHashed(dir: string, contract: SelectionContract, label: string): void {
  const files = ['metadata.yaml', 'template.docx', ...(isStatic(contract) ? [] : JSON_SIDECARS.filter(file => existsSync(join(dir, file))))];
  const expected = Object.fromEntries(files.map(file => [file, sha256(join(dir, file))]));
  expect(contract.sourceHashes, `${label}: sourceHashes must be exactly the SHA-256 of each source file present`).toEqual(expected);
}

/** Fill output is entry-for-entry identical to the legacy fillTemplate output (static: exact byte copy). */
export async function assertFillParity(dir: string, contract: SelectionContract, input: Values, label: string): Promise<void> {
  await withTemporaryDirectory('oa-invariant-parity-', async out => {
    const next = join(out, 'contract.docx');
    const legacy = join(out, 'legacy.docx');
    const result = await fillSelectionContract(dir, contract, input, next);
    if (isStatic(contract)) {
      expect(readFileSync(next), `${label}: static template must fill by exact-byte copy`).toEqual(readFileSync(join(dir, 'template.docx')));
      return;
    }
    const previous = await fillTemplate({ templateDir: dir, values: input, outputPath: legacy });
    expect(xmlParts(next), `${label}: fillTemplate parity`).toEqual(xmlParts(legacy));
    expect(result.fieldsUsed, `${label}: fieldsUsed parity`).toEqual(previous.fieldsUsed);
  });
}

/** Every value of every closed selection domain fills with parity. */
export async function assertClosedDomainParity(dir: string, contract: SelectionContract, label: string): Promise<void> {
  const base = representativeInput(contract);
  for (const [name, domain] of Object.entries(contract.selectionEnums)) {
    for (const value of domain) {
      await assertFillParity(dir, contract, { ...base, [name]: value }, `${label} (${name}=${value})`);
    }
  }
}

/**
 * With no caller input, the output matches the verifier's reference: the
 * legacy fill, with declared presence-trigger placeholders given explicitly as
 * empty where the verifier normalises them. Static: exact byte copy.
 */
export async function assertOmittedInputMatchesReference(dir: string, contract: SelectionContract, label: string): Promise<void> {
  if (isStatic(contract)) {
    await assertFillParity(dir, contract, {}, `${label} (omitted input)`);
    return;
  }
  await withTemporaryDirectory('oa-invariant-omitted-', async out => {
    const next = join(out, 'contract.docx');
    const reference = join(out, 'reference.docx');
    const result = await fillSelectionContract(dir, contract, {}, next);
    const referenceInput = selectionReferenceInputs(contract, {});
    const expected = await fillTemplate({ templateDir: dir, values: referenceInput.values, outputPath: reference });
    expect(xmlParts(next), `${label}: omitted input must match the reference (normalised: ${referenceInput.fields.join(', ') || 'none'})`)
      .toEqual(xmlParts(reference));
    expect(result.fieldsUsed, `${label}: omitted input fieldsUsed must match the reference`).toEqual(expected.fieldsUsed);
  });
}

/** Content properties: sound, compiles, hashes match the files, fill parity over representative, closed-domain and omitted inputs. */
export async function assertContentSatisfiesContract(dir: string, label = basename(dir)): Promise<SelectionContract> {
  assertStructurallySound(dir, label);
  const contract = await compileSelectionContract(dir).catch((error: unknown) => {
    throw new Error(`${label}: does not compile (${error instanceof Error ? error.message : String(error)})`);
  });
  assertSourcesHashed(dir, contract, label);
  await assertFillParity(dir, contract, representativeInput(contract), label);
  await assertClosedDomainParity(dir, contract, label);
  await assertOmittedInputMatchesReference(dir, contract, label);
  return contract;
}

// ---------------------------------------------------------------------------
// Code behaviour (frozen fixtures only)
// ---------------------------------------------------------------------------

/** Compiling twice gives the same contract. */
async function assertDeterministic(dir: string, contract: SelectionContract, label: string): Promise<void> {
  expect(await compileSelectionContract(dir), `${label}: compiling twice must give the same contract`).toEqual(contract);
}

/** Every invalid input is refused before any output is written. */
async function assertRejectsInvalidInput(dir: string, contract: SelectionContract, label: string): Promise<void> {
  const valid = representativeInput(contract);
  const declared = new Set(contract.metadata.fields.map(field => field.name));
  expect(declared.has('oa_undeclared_field'), `${label}: probe field name must be undeclared`).toBe(false);
  const invalid: [string, unknown][] = [
    ['undeclared field oa_undeclared_field', { ...valid, oa_undeclared_field: 'value' }],
    ['array instead of object', []],
    ['null instead of object', null],
  ];
  const computed = computedFields(contract);
  for (const field of contract.metadata.fields) {
    if (computed.has(field.name)) {
      invalid.push([`caller-supplied computed field ${field.name}`, { ...valid, [field.name]: '' }]);
    } else if (field.type === 'boolean') {
      invalid.push([`string for boolean field ${field.name}`, { ...valid, [field.name]: 'false' }]);
    } else {
      invalid.push([`non-string for field ${field.name}`, { ...valid, [field.name]: 42 }]);
      if (field.type === 'enum') {
        expect(field.options, `${label}: probe value must not be an option of ${field.name}`).not.toContain('oa-not-an-option');
        invalid.push([`string outside enum ${field.name} options`, { ...valid, [field.name]: 'oa-not-an-option' }]);
      }
    }
  }
  for (const [name, domain] of Object.entries(contract.selectionEnums)) {
    expect(domain, `${label}: probe value must be outside ${name}`).not.toContain('oa-out-of-domain-value');
    invalid.push([`string outside closed domain ${name}`, { ...valid, [name]: 'oa-out-of-domain-value' }]);
  }
  await withTemporaryDirectory('oa-invariant-invalid-', async out => {
    const output = join(out, 'output.docx');
    for (const [description, values] of invalid) {
      await expect(fillSelectionContract(dir, contract, values as Record<string, unknown>, output),
        `${label}: must reject ${description}`).rejects.toThrow('Invalid input');
      expect(existsSync(output), `${label}: no output after rejecting ${description}`).toBe(false);
    }
  });
}

/** A tampered contract, or any source file changed insignificantly after compiling, is refused as a mismatch. */
async function assertDetectsTamperingAndDrift(dir: string, contract: SelectionContract, label: string): Promise<void> {
  const valid = representativeInput(contract);
  await withTemporaryDirectory('oa-invariant-tamper-', async copy => {
    const output = join(copy, 'output.docx');
    const tampered: SelectionContract[] = [{ ...contract, profile: 'oa-tampered' } as SelectionContract];
    if (contract.rules.length > 1) tampered.push({ ...contract, rules: [...contract.rules].reverse() });
    if (contract.rules.length > 0) tampered.push({ ...contract, rules: [] });
    for (const candidate of tampered) {
      await expect(fillSelectionContract(dir, candidate, valid, output), `${label}: must reject a tampered contract`)
        .rejects.toThrow(MISMATCH);
    }
    // Insignificant edits on a copy: the copy still compiles, and the contract
    // compiled before the edit is refused.
    cpSync(dir, copy, { recursive: true });
    const copied = await compileSelectionContract(copy);
    const drift: [string, () => void][] = [
      ['metadata.yaml', () => appendFileSync(join(copy, 'metadata.yaml'), '\n# oa-invariant source drift\n')],
      ...JSON_SIDECARS.filter(file => existsSync(join(dir, file)) && !isStatic(contract))
        .map((file): [string, () => void] => [file, () => appendFileSync(join(copy, file), '\n \n')]),
      ['template.docx', () => {
        const zip = new AdmZip(join(copy, 'template.docx'));
        zip.addZipComment('oa-invariant source drift');
        zip.writeZip(join(copy, 'template.docx'));
      }],
    ];
    for (const [file, edit] of drift) {
      edit();
      expect(sha256(join(copy, file)), `${label}: ${file} drift edit must change its bytes`).not.toBe(sha256(join(dir, file)));
      await compileSelectionContract(copy);
      await expect(fillSelectionContract(copy, copied, valid, output), `${label}: must reject ${file} drift after compiling`)
        .rejects.toThrow(MISMATCH);
      cpSync(join(dir, file), join(copy, file));
    }
    expect(existsSync(output), `${label}: no output after rejecting drift`).toBe(false);
  });
}

/** An unsupported extra source file and a selection marker absent from the frozen DOCX both fail compilation. */
async function assertCompileFailsClosed(dir: string, label: string): Promise<void> {
  const absent = 'oa-marker-absent-from-template';
  await withTemporaryDirectory('oa-invariant-fail-closed-', async copy => {
    cpSync(dir, copy, { recursive: true });
    writeFileSync(join(copy, 'unsupported.json'), '{}');
    await expect(compileSelectionContract(copy), `${label}: must refuse an unsupported source artifact`)
      .rejects.toThrow('Unsupported source artifact/stage');
    rmSync(join(copy, 'unsupported.json'));
    const path = join(copy, 'selections.json');
    if (!existsSync(path)) return;
    const selections = JSON.parse(readFileSync(path, 'utf8')) as { groups: { options: { marker: string }[] }[] };
    const docxText = new AdmZip(join(copy, 'template.docx')).getEntries().map(entry => entry.getData().toString('utf8')).join('\n');
    expect(docxText.includes(absent), `${label}: ${absent} must not occur in the frozen DOCX`).toBe(false);
    selections.groups[0].options[0].marker = absent;
    writeFileSync(path, JSON.stringify(selections, null, 2));
    await expect(compileSelectionContract(copy), `${label}: must refuse a selection marker missing from the DOCX`)
      .rejects.toThrow(`Selection marker must match exactly once: ${absent}`);
  });
}

/**
 * Nothing is left unfilled: with brace-free sentinels in every free-text field
 * (defaults overridden) and a brace-free option in every closed field, the
 * output contains no fill commands.
 */
async function assertNothingLeftUnfilled(dir: string, contract: SelectionContract, label: string): Promise<void> {
  if (isStatic(contract)) return;
  const input = representativeInput(contract);
  for (const field of contract.metadata.fields) {
    if (!(field.name in input) || typeof input[field.name] === 'boolean') continue;
    const allowed = contract.selectionEnums[field.name] ?? (field.type === 'enum' ? field.options ?? [] : undefined);
    if (allowed) {
      const option = allowed.find(value => !/[{}]/.test(value));
      expect(option, `${label}: ${field.name} needs a brace-free option`).toBeDefined();
      input[field.name] = option!;
    } else {
      input[field.name] = field.type === 'date' ? '2026-09-12' : `OA_SENTINEL_${field.name}`;
    }
  }
  await withTemporaryDirectory('oa-invariant-unfilled-', async out => {
    const next = join(out, 'contract.docx');
    await fillSelectionContract(dir, contract, input, next);
    const commands = await listCommands(Uint8Array.from(readFileSync(next)).buffer, ['{', '}']);
    expect(commands.map(command => command.raw), `${label}: filled output must contain no unresolved fill commands`).toEqual([]);
  });
}

/** Content properties plus every code-behaviour probe. Frozen fixtures only. */
export async function assertSelectionContractInvariants(dir: string, label = basename(dir)): Promise<SelectionContract> {
  const contract = await assertContentSatisfiesContract(dir, label);
  await assertDeterministic(dir, contract, label);
  await assertNothingLeftUnfilled(dir, contract, label);
  await assertRejectsInvalidInput(dir, contract, label);
  await assertDetectsTamperingAndDrift(dir, contract, label);
  await assertCompileFailsClosed(dir, label);
  return contract;
}
