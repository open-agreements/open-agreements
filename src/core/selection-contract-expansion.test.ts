import { describe, expect } from 'vitest';
import { itAllure } from '../../integration-tests/helpers/allure-test.js';
import { BONTERMS, COMMON_PAPER, FIXTURE_TEMPLATES_ROOT, templateSlugs } from '../../integration-tests/helpers/selection-contract-templates.js';
import { assertContentSatisfiesContract, assertSelectionContractInvariants } from '../../integration-tests/helpers/selection-contract-invariants.js';
import { seconds } from '../../integration-tests/helpers/timeouts.js';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import AdmZip from 'adm-zip';
import { DOMParser } from '@xmldom/xmldom';
import { compileSelectionContract, fillSelectionContract } from './selection-contract.js';
import { fillTemplate } from './engine.js';

const it = itAllure.epic('Filling & Rendering').withLabels({ feature: 'Declarative contracts' });

const root = join(FIXTURE_TEMPLATES_ROOT, COMMON_PAPER);
const evidence = resolve('.cache/common-paper-declarative/expansion');
const parts = (file: string) => Object.fromEntries(new AdmZip(readFileSync(file)).getEntries()
  .filter(e => !e.isDirectory).map(e => [e.entryName, e.getData().toString('base64')]));

async function compare(id: string, variant: string, overrides: Record<string, string | boolean>, blanks = false) {
  const dir = join(root, id);
  const contract = await compileSelectionContract(dir);
  const values: Record<string, string | boolean> = blanks ? {} : Object.fromEntries(contract.metadata.fields.map(f => [f.name,
    f.default ?? (f.type === 'boolean' ? false : f.type === 'date' ? '2026-09-12' : f.type === 'enum' ? f.options![0] : `Synthetic ${f.name}`),
  ]));
  Object.assign(values, overrides);
  const out = join(evidence, id);
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'fill-contract.json'), JSON.stringify(contract, null, 2));
  const next = join(out, `${variant}.docx`);
  const previous = join(out, `${variant}-legacy.docx`);
  const result = await fillSelectionContract(dir, contract, values, next);
  const legacy = await fillTemplate({ templateDir: dir, values, outputPath: previous });
  expect(parts(next)).toEqual(parts(previous));
  expect(result.fieldsUsed).toEqual(legacy.fieldsUsed);
  expect(result.fillCommandCount).toBeGreaterThan(0);
  expect(result.warnings.filter(w => !w.includes('ignored for individual'))).toEqual(legacy.warnings);
  const xml = new AdmZip(next).readAsText('word/document.xml');
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  // Word can split punctuation across runs. Assert visible text, not contiguous XML.
  const text = Array.from(doc.getElementsByTagName('w:p')).map(p =>
    Array.from(p.getElementsByTagName('w:t')).map(t => t.textContent).join('')).join('\n');
  return { contract, xml, text };
}

describe('additional source-generated Common Paper contracts', () => {
  for (const term of ['1 year(s)', 'until terminated']) {
    for (const confidentiality of ['1 year(s)', 'In perpetuity']) {
      for (const type of ['entity', 'individual']) {
        const variant = `${term === 'until terminated' ? 'terminated' : 'fixed'}-${confidentiality === 'In perpetuity' ? 'perpetual' : 'fixed'}-${type}`;
        it(`one-way NDA ${variant}`, async () => {
          const { contract, text } = await compare('common-paper-one-way-nda', variant, {
            nda_term: term, confidentiality_term: confidentiality, recipient_signatory_type: type,
          });
          expect(contract.metadata.fields).toHaveLength(14);
          expect(contract.bindings).toHaveLength(13);
          expect(text.includes('Continues until terminated')).toBe(term === 'until terminated');
          expect(text.includes('In perpetuity.')).toBe(confidentiality === 'In perpetuity');
          expect(text.includes('Synthetic recipient_signatory_company')).toBe(type === 'entity');
        });
      }
    }
  }
  for (const first of ['entity', 'individual']) {
    for (const second of ['entity', 'individual']) {
      it(`amendment ${first}/${second}`, async () => {
        const { contract, xml } = await compare('common-paper-amendment', `${first}-${second}`, {
          party_1_signatory_type: first, party_2_signatory_type: second,
        });
        expect(contract.metadata.fields).toHaveLength(17);
        expect(contract.selections.groups).toHaveLength(0);
        expect(xml.includes('Synthetic party_1_signatory_title')).toBe(first === 'entity');
        expect(xml.includes('Synthetic party_2_signatory_title')).toBe(second === 'entity');
      });
    }
  }
  it('CSA click-through: all scalar fields, repeated bindings, XML escaping', async () => {
    const { contract, xml } = await compare('common-paper-csa-click-through', 'complete', {
      provider_name: 'Example & Co <Synthetic>', cloud_service: 'Synthetic service',
    });
    expect(contract.metadata.fields).toHaveLength(14);
    expect(contract.bindings).toHaveLength(14);
    expect(xml).toContain('Example &amp; Co &lt;Synthetic&gt;');
  });
  for (const id of ['common-paper-one-way-nda', 'common-paper-amendment', 'common-paper-csa-click-through']) {
    it(`${id}: missing-input/default parity`, async () => {
      await compare(id, 'blank-defaults', {}, true);
    });
  }
  // Corrected 2026-09-16: earlier cases treated Design Partner as promotable.
  // Its literal "[ # ]" recipe is ambiguous: the same token means feedback
  // count, term length, and invoice days. The compiler must fail closed until
  // the source recipe identifies each authored occurrence independently.
  it('Design Partner fails closed on its ambiguous literal replacement without producing output', async () => {
    const dir = join(root, 'common-paper-design-partner-agreement');
    const blockedOutput = join(evidence, 'common-paper-design-partner-agreement', 'must-not-exist.docx');
    mkdirSync(join(evidence, 'common-paper-design-partner-agreement'), { recursive: true });
    expect(existsSync(blockedOutput)).toBe(false);
    await expect(compileSelectionContract(dir)).rejects.toThrow('Literal replacement must match exactly one authored paragraph');
    expect(existsSync(blockedOutput)).toBe(false);
  });

  it('banks the legacy Design Partner defect: free_text contaminates three unrelated authored numbers', async () => {
    const dir = join(root, 'common-paper-design-partner-agreement');
    const output = join(evidence, 'common-paper-design-partner-agreement', 'legacy-ambiguous-number-contamination.docx');
    mkdirSync(join(evidence, 'common-paper-design-partner-agreement'), { recursive: true });
    await fillTemplate({
      templateDir: dir,
      outputPath: output,
      values: {
        free_text: 'OA_AMBIGUOUS_NUMBER_SENTINEL',
        discount_amount: '25%',
        partner_feedback_sessions: true,
        has_fees: true,
        billing_period: 'month',
        term_length_unit: 'months',
      },
    });
    const xml = new AdmZip(readFileSync(output)).readAsText('word/document.xml');
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    const paragraphs = Array.from(doc.getElementsByTagName('w:p')).map(paragraph =>
      Array.from(paragraph.getElementsByTagName('w:t')).map(text => text.textContent).join(''));
    const contaminated = paragraphs.filter(paragraph => paragraph.includes('OA_AMBIGUOUS_NUMBER_SENTINEL'));
    expect(contaminated).toHaveLength(3);
    expect(contaminated.some(paragraph => paragraph.includes('Feedback sessions'))).toBe(true);
    expect(contaminated.some(paragraph => paragraph.includes('months'))).toBe(true);
    expect(contaminated.some(paragraph => paragraph.includes('days from receipt of invoice'))).toBe(true);
  });
  for (const [id, prefixes, fieldCount] of [
    ['common-paper-letter-of-intent', ['provider_signatory', 'customer_signatory'], 15],
    ['common-paper-term-sheet', ['party_1_signatory', 'party_2_signatory'], 12],
  ] as const) {
    for (const first of ['entity', 'individual']) {
      for (const second of ['entity', 'individual']) {
        it(`${id}: ${first}/${second}`, async () => {
          const { contract, text } = await compare(id, `${first}-${second}`, {
            [`${prefixes[0]}_type`]: first, [`${prefixes[1]}_type`]: second,
          });
          expect(contract.metadata.fields).toHaveLength(fieldCount);
          expect(contract.rules).toHaveLength(12);
          expect(text.includes(`Synthetic ${prefixes[0]}_title`)).toBe(first === 'entity');
          expect(text.includes(`Synthetic ${prefixes[1]}_title`)).toBe(second === 'entity');
          expect(text).toContain(`Synthetic ${prefixes[0]}_name`);
          expect(text).toContain(`Synthetic ${prefixes[1]}_name`);
        });
      }
    }
    it(`${id}: default/blank signatures`, async () => {
      await compare(id, 'blank-defaults', {}, true);
    });
  }
});

// Frozen-tree sweep. The exact slug lists and blocking reasons below are
// snapshot facts about the frozen copy. The live check
// (`npm run check:selection-contract-live`) holds only its explicit list of 13
// required templates to the content properties: removing one of those fails
// it on purpose, while adding or removing any other live template does not.
const frozenSweep: Record<string, { compiles: string[]; blocked: Record<string, string> }> = {
  [COMMON_PAPER]: {
    compiles: [
      'common-paper-amendment', 'common-paper-business-associate-agreement', 'common-paper-cloud-service-agreement',
      'common-paper-csa-click-through', 'common-paper-independent-contractor-agreement', 'common-paper-letter-of-intent',
      'common-paper-mutual-nda', 'common-paper-one-way-nda', 'common-paper-order-form', 'common-paper-order-form-with-sla',
      'common-paper-software-license-agreement', 'common-paper-term-sheet',
    ],
    blocked: {
      'common-paper-ai-addendum': 'Selection group must resolve to exactly one DOCX table cell: training_data_types',
      'common-paper-ai-addendum-in-app': 'Selection group must resolve to exactly one DOCX table cell: training_data_types',
      'common-paper-csa-with-ai': 'standalone:true is limited to context-free checkbox options',
      'common-paper-csa-with-sla': 'standalone:true is limited to context-free checkbox options',
      'common-paper-csa-without-sla': 'standalone:true is limited to context-free checkbox options',
      'common-paper-data-processing-agreement': 'Literal replacement must match exactly one authored paragraph',
      'common-paper-design-partner-agreement': 'Literal replacement must match exactly one authored paragraph',
      'common-paper-partnership-agreement': 'Literal replacement must match exactly one authored paragraph',
      'common-paper-pilot-agreement': 'Selection group must resolve to exactly one DOCX table cell: general_cap',
      'common-paper-professional-services-agreement': 'Literal replacement must match exactly one authored paragraph',
      'common-paper-statement-of-work': 'Selection group must resolve to exactly one DOCX table cell: third_party_materials',
    },
  },
  [BONTERMS]: {
    compiles: ['bonterms-mutual-nda', 'bonterms-professional-services-agreement'],
    blocked: {},
  },
};

describe('frozen template tree sweep', () => {
  for (const [segment, expected] of Object.entries(frozenSweep)) {
    it(`${segment}: frozen tree holds exactly the expected templates`, () => {
      expect(templateSlugs(FIXTURE_TEMPLATES_ROOT, segment))
        .toEqual([...expected.compiles, ...Object.keys(expected.blocked)].sort());
    });
    for (const [slug, reason] of Object.entries(expected.blocked)) {
      it(`${segment}/${slug}: compilation fails closed (${reason})`, async () => {
        await expect(compileSelectionContract(join(FIXTURE_TEMPLATES_ROOT, segment, slug))).rejects.toThrow(reason);
      });
    }
    for (const slug of expected.compiles) {
      it(`${segment}/${slug}: satisfies every contract invariant`, async () => {
        await assertSelectionContractInvariants(join(FIXTURE_TEMPLATES_ROOT, segment, slug), `${segment}/${slug}`);
      }, seconds(60));
    }
  }
});

describe('contract invariant helpers', () => {
  const scratch = () => mkdtempSync(join(tmpdir(), 'oa-invariant-helper-'));
  it('a legitimate default containing braces does not trip the nothing-left-unfilled rule', async () => {
    const dir = scratch();
    try {
      cpSync(join(FIXTURE_TEMPLATES_ROOT, COMMON_PAPER, 'common-paper-mutual-nda'), dir, { recursive: true });
      const meta = join(dir, 'metadata.yaml');
      const yaml = readFileSync(meta, 'utf8');
      const withBraces = yaml.replace(/(- name: purpose\n(?: {4}.*\n)*? {4}default: ).*\n/, '$1Schedule {A}\n');
      expect(withBraces).not.toBe(yaml);
      writeFileSync(meta, withBraces);
      await assertSelectionContractInvariants(dir, 'mutual-nda with default "Schedule {A}"');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, seconds(60));
  it('a legitimate 10,001-character default on a text field does not break the content assertions', async () => {
    const dir = scratch();
    try {
      cpSync(join(FIXTURE_TEMPLATES_ROOT, COMMON_PAPER, 'common-paper-mutual-nda'), dir, { recursive: true });
      const meta = join(dir, 'metadata.yaml');
      const yaml = readFileSync(meta, 'utf8');
      const long = yaml.replace(/(- name: purpose\n(?: {4}.*\n)*? {4}default: ).*\n/, `$1${'x'.repeat(10_001)}\n`);
      expect(long).not.toBe(yaml);
      writeFileSync(meta, long);
      await assertContentSatisfiesContract(dir, 'mutual-nda with a 10,001-character purpose default');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, seconds(60));
});
