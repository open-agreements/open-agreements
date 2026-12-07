/**
 * Unit tests for selector.ts — standalone checkbox support.
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect } from 'vitest';
import AdmZip from 'adm-zip';
import { DOMParser } from '@xmldom/xmldom';
import {
  applySelections,
  classifySelectionMatches,
  describeSelectionOption,
  SelectionsConfigSchema,
} from './selector.js';
import type { SelectionsConfig } from './selector.js';
import { itAllure } from '../../integration-tests/helpers/allure-test.js';

const it = itAllure.epic('Filling & Rendering');

const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';

const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

function makeTempDir(): string {
  const d = mkdtempSync(join(tmpdir(), 'sel-test-'));
  tempDirs.push(d);
  return d;
}

/**
 * Create a minimal DOCX with a single document.xml containing the given
 * <w:body> inner XML. Returns the path to the .docx file.
 */
function buildTestDocx(bodyInnerXml: string, stylesXml?: string): string {
  const dir = makeTempDir();
  const docxPath = join(dir, 'test.docx');

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
            xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <w:body>${bodyInnerXml}</w:body>
</w:document>`;

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const zip = new AdmZip();
  zip.addFile('[Content_Types].xml', Buffer.from(contentTypes));
  zip.addFile('_rels/.rels', Buffer.from(rels));
  zip.addFile('word/document.xml', Buffer.from(documentXml));
  if (stylesXml) zip.addFile('word/styles.xml', Buffer.from(stylesXml));
  zip.writeZip(docxPath);
  return docxPath;
}

/** Extract all <w:t> text from a DOCX. */
function extractText(docxPath: string): string {
  const zip = new AdmZip(docxPath);
  const entry = zip.getEntry('word/document.xml');
  if (!entry) return '';
  const doc = new DOMParser().parseFromString(entry.getData().toString('utf-8'), 'text/xml');
  const tEls = doc.getElementsByTagNameNS(W_NS, 't');
  const parts: string[] = [];
  for (let i = 0; i < tEls.length; i++) {
    parts.push(tEls[i].textContent ?? '');
  }
  return parts.join('');
}

/** Read the raw word/document.xml from a DOCX (for structural assertions). */
function readDocumentXml(docxPath: string): string {
  const zip = new AdmZip(docxPath);
  const entry = zip.getEntry('word/document.xml');
  return entry ? entry.getData().toString('utf-8') : '';
}

// ---------------------------------------------------------------------------
// Helper to make paragraph XML with marker prefix
// ---------------------------------------------------------------------------

function para(text: string): string {
  return `<w:p xmlns:w="${W_NS}"><w:r><w:t xml:space="preserve">${text}</w:t></w:r></w:p>`;
}

/**
 * Paragraph containing leading text followed by a complex Word cross-reference
 * field (fldChar begin/separate/end + instrText) whose cached result is `fieldResult`.
 * Mirrors the real NVCA "Additional Closings" clause structure from issue #479.
 */
function paraWithComplexField(leadingText: string, fieldResult: string): string {
  return (
    `<w:p xmlns:w="${W_NS}">` +
    `<w:r><w:t xml:space="preserve">${leadingText}</w:t></w:r>` +
    `<w:r><w:fldChar w:fldCharType="begin"/></w:r>` +
    `<w:r><w:instrText xml:space="preserve"> REF _Ref137575642 \\r \\h  \\* MERGEFORMAT </w:instrText></w:r>` +
    `<w:r><w:fldChar w:fldCharType="separate"/></w:r>` +
    `<w:r><w:t>${fieldResult}</w:t></w:r>` +
    `<w:r><w:fldChar w:fldCharType="end"/></w:r>` +
    `</w:p>`
  );
}

/** Paragraph whose ONLY content is a simple field (<w:fldSimple>). */
function paraWithSimpleField(fieldResult: string): string {
  return (
    `<w:p xmlns:w="${W_NS}">` +
    `<w:fldSimple w:instr=" REF _Ref137575642 \\h "><w:r><w:t>${fieldResult}</w:t></w:r></w:fldSimple>` +
    `</w:p>`
  );
}

function tableCell(...paragraphs: string[]): string {
  return `<w:tc xmlns:w="${W_NS}"><w:tcPr/>${paragraphs.join('')}</w:tc>`;
}

function tableRow(...cells: string[]): string {
  return `<w:tr xmlns:w="${W_NS}">${cells.join('')}</w:tr>`;
}

function table(...rows: string[]): string {
  return `<w:tbl xmlns:w="${W_NS}"><w:tblPr/>${rows.join('')}</w:tbl>`;
}

// ---------------------------------------------------------------------------
// Schema validation
// ---------------------------------------------------------------------------

describe('SelectionsConfigSchema', () => {
  it('rejects standalone:false group with < 2 options', () => {
    const result = SelectionsConfigSchema.safeParse({
      groups: [{
        id: 'test',
        type: 'checkbox',
        options: [{ marker: 'Only one', trigger: 'default' }],
      }],
    });
    expect(result.success).toBe(false);
  });

  it('accepts standalone:true group with 1 option', () => {
    const result = SelectionsConfigSchema.safeParse({
      groups: [{
        id: 'test',
        type: 'checkbox',
        standalone: true,
        options: [{ marker: 'Just one', trigger: { field: 'flag' } }],
      }],
    });
    expect(result.success).toBe(true);
  });

  it('accepts non-standalone group with 2+ options', () => {
    const result = SelectionsConfigSchema.safeParse({
      groups: [{
        id: 'test',
        type: 'radio',
        options: [
          { marker: 'Option A', trigger: 'default' },
          { marker: 'Option B', trigger: { field: 'pick_b' } },
        ],
      }],
    });
    expect(result.success).toBe(true);
  });

  it('accepts group with cellContext', () => {
    const result = SelectionsConfigSchema.safeParse({
      groups: [{
        id: 'test',
        type: 'radio',
        cellContext: 'General Cap',
        options: [
          { marker: 'Option A', trigger: 'default' },
          { marker: 'Option B', trigger: { field: 'pick_b' } },
        ],
      }],
    });
    expect(result.success).toBe(true);
  });

  it('strictly scopes selected bracket unwrap to markerless inline bracketed options', () => {
    const valid = SelectionsConfigSchema.safeParse({ groups: [{
      id: 'opt_out', type: 'checkbox', markerless: true, inline: true,
      applies_when: { field: 'include_regime', equals: true },
      options: [{ marker: '[Optional text]', trigger: { field: 'include_opt_out', equals: true }, selectedAction: 'unwrap_brackets' }],
    }] });
    expect(valid.success).toBe(true);
    expect(SelectionsConfigSchema.safeParse({ groups: [{
      id: 'bad', type: 'checkbox', markerless: true,
      options: [{ marker: '[Optional text]', trigger: { field: 'flag' }, selectedAction: 'unwrap_brackets' }],
    }] }).success).toBe(false);
    expect(SelectionsConfigSchema.safeParse({ groups: [{
      id: 'bad', type: 'checkbox', markerless: true, inline: true,
      options: [{ marker: 'Optional text', trigger: { field: 'flag' }, selectedAction: 'unwrap_brackets' }],
    }] }).success).toBe(false);
  });
});

describe('applicable markerless selected actions', () => {
  const marker = '[Holder may opt out under Section 6.]';
  const config: SelectionsConfig = {
    groups: [{
      id: 'holder_opt_out',
      type: 'checkbox',
      markerless: true,
      inline: true,
      applies_when: { field: 'include_redemption', equals: true },
      options: [{
        marker,
        trigger: { field: 'include_holder_opt_out', equals: true },
        selectedAction: 'unwrap_brackets',
      }],
    }],
  };
  const body = `<w:p xmlns:w="${W_NS}">`
    + '<w:r><w:t>[Holder may opt out under Section </w:t></w:r>'
    + '<w:r><w:rPr><w:b/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r>'
    + '<w:r><w:instrText xml:space="preserve"> REF _RefOptOut \\h </w:instrText></w:r>'
    + '<w:r><w:fldChar w:fldCharType="separate"/></w:r>'
    + '<w:r><w:rPr><w:b/></w:rPr><w:t>6</w:t></w:r>'
    + '<w:r><w:fldChar w:fldCharType="end"/></w:r>'
    + '<w:r><w:t>.]</w:t></w:r></w:p>';

  it('skips an explicitly inapplicable group without match reports or warnings', async () => {
    const input = buildTestDocx(body);
    const output = join(makeTempDir(), 'out.docx');
    const result = await applySelections(input, output, config, {
      include_redemption: false,
      include_holder_opt_out: true,
    });
    expect(result.options).toEqual([]);
    expect(extractText(output)).toContain(marker);
  });

  it('fails closed for missing or wrongly typed applicability input', async () => {
    const input = buildTestDocx(body);
    await expect(applySelections(input, join(makeTempDir(), 'missing.docx'), config, {}))
      .rejects.toThrow(/applicability field "include_redemption" is missing/);
    await expect(applySelections(input, join(makeTempDir(), 'wrong.docx'), config, { include_redemption: 'true' }))
      .rejects.toThrow(/must be boolean, received string/);
  });

  it('unwraps only selected outer brackets while preserving REF runs and styles', async () => {
    const input = buildTestDocx(body);
    const output = join(makeTempDir(), 'selected.docx');
    const result = await applySelections(input, output, config, {
      include_redemption: true,
      include_holder_opt_out: true,
    });
    expect(extractText(output)).toBe('Holder may opt out under Section 6.');
    expect(result.options[0]).toMatchObject({ selected: true, matchCount: 1, appliedCount: 1 });
    const xml = readDocumentXml(output);
    expect(xml).toContain(' REF _RefOptOut \\h ');
    expect(xml).toContain('w:fldCharType="begin"');
    expect(xml).toContain('<w:b/>');
  });

  it('retains existing unselected deletion and fails selected source drift', async () => {
    const input = buildTestDocx(body);
    const output = join(makeTempDir(), 'unselected.docx');
    await applySelections(input, output, config, {
      include_redemption: true,
      include_holder_opt_out: false,
    });
    expect(extractText(output)).toBe('');

    const drifted: SelectionsConfig = {
      groups: [{ ...config.groups[0], options: [{ ...config.groups[0].options[0], marker: '[Drifted marker]' }] }],
    };
    await expect(applySelections(input, join(makeTempDir(), 'drift.docx'), drifted, {
      include_redemption: true,
      include_holder_opt_out: true,
    })).rejects.toThrow(/matched 0 paragraphs \(expected 1\)/);
  });
});

// ---------------------------------------------------------------------------
// Standalone checkbox behavior
// ---------------------------------------------------------------------------

describe('standalone checkbox', () => {
  it('preserves legacy truthiness for the fill placeholder', async () => {
    const inputPath = buildTestDocx(table(tableRow(tableCell(para('[ ] Optional clause')))));
    const outputPath = join(makeTempDir(), 'out.docx');
    const config: SelectionsConfig = {
      groups: [{
        id: 'optional-clause',
        type: 'checkbox',
        standalone: true,
        options: [{ marker: 'Optional clause', trigger: { field: 'optional_text' } }],
      }],
    };

    await applySelections(inputPath, outputPath, config, { optional_text: '_______' });

    expect(extractText(outputPath)).toContain('Optional clause');
  });

  it('removes unselected standalone option paragraph', async () => {
    const body = table(
      tableRow(
        tableCell(
          para('Header text'),
          para('[ ] ISO 27001 certified'),
        ),
      ),
      tableRow(
        tableCell(
          para('[ ] SOC 2 Type II audit'),
        ),
      ),
    );
    const inputPath = buildTestDocx(body);
    const outputPath = join(makeTempDir(), 'out.docx');

    const config: SelectionsConfig = {
      groups: [{
        id: 'has_iso',
        type: 'checkbox',
        standalone: true,
        options: [{ marker: 'ISO 27001', trigger: { field: 'has_iso' } }],
      }, {
        id: 'has_soc2',
        type: 'checkbox',
        standalone: true,
        options: [{ marker: 'SOC 2 Type II', trigger: { field: 'has_soc2' } }],
      }],
    };

    // Only has_iso is true
    await applySelections(inputPath, outputPath, config, { has_iso: true });

    const text = extractText(outputPath);
    expect(text).toContain('ISO 27001');
    expect(text).not.toContain('SOC 2 Type II');
  });

  it('marks selected standalone option as checked', async () => {
    const body = table(
      tableRow(
        tableCell(para('[ ] GDPR compliant')),
      ),
    );
    const inputPath = buildTestDocx(body);
    const outputPath = join(makeTempDir(), 'out.docx');

    const config: SelectionsConfig = {
      groups: [{
        id: 'gdpr',
        type: 'checkbox',
        standalone: true,
        options: [{ marker: 'GDPR compliant', trigger: { field: 'is_gdpr' } }],
      }],
    };

    await applySelections(inputPath, outputPath, config, { is_gdpr: true });

    const text = extractText(outputPath);
    expect(text).toContain('[ x ]');
    expect(text).toContain('GDPR compliant');
  });

  it('removes sub-clauses after unselected standalone option', async () => {
    const body = table(
      tableRow(
        tableCell(
          para('[ ] ISO 27001 certified'),
          para('Subcertification details here'),
          para('More details'),
          para('[ ] SOC 2 Type II audit'),
          para('SOC details here'),
        ),
      ),
    );
    const inputPath = buildTestDocx(body);
    const outputPath = join(makeTempDir(), 'out.docx');

    const config: SelectionsConfig = {
      groups: [{
        id: 'has_iso',
        type: 'checkbox',
        standalone: true,
        options: [{ marker: 'ISO 27001', trigger: { field: 'has_iso' } }],
      }, {
        id: 'has_soc2',
        type: 'checkbox',
        standalone: true,
        options: [{ marker: 'SOC 2 Type II', trigger: { field: 'has_soc2' } }],
      }],
    };

    // Neither selected
    await applySelections(inputPath, outputPath, config, {});

    const text = extractText(outputPath);
    expect(text).not.toContain('ISO 27001');
    expect(text).not.toContain('Subcertification');
    expect(text).not.toContain('More details');
    expect(text).not.toContain('SOC 2 Type II');
    expect(text).not.toContain('SOC details');
  });

  it('handles single qualifying cell without cellContext', async () => {
    const body = table(
      tableRow(
        tableCell(
          para('General Cap Amount'),
          para('( ) Multiplier-based cap'),
          para('( ) Dollar-based cap'),
        ),
      ),
    );
    const inputPath = buildTestDocx(body);
    const outputPath = join(makeTempDir(), 'out.docx');

    const config: SelectionsConfig = {
      groups: [{
        id: 'general_cap',
        type: 'radio',
        options: [
          { marker: 'Multiplier-based cap', trigger: 'default' },
          { marker: 'Dollar-based cap', trigger: { field: 'use_dollar' } },
        ],
      }],
    };

    await applySelections(inputPath, outputPath, config, {});

    const text = extractText(outputPath);
    expect(text).toContain('Multiplier-based cap');
    expect(text).not.toContain('Dollar-based cap');
  });

  it('preserves selected option but removes unselected in same cell', async () => {
    const body = table(
      tableRow(
        tableCell(
          para('[ ] Option A stuff'),
          para('A details'),
          para('[ ] Option B stuff'),
          para('B details'),
        ),
      ),
    );
    const inputPath = buildTestDocx(body);
    const outputPath = join(makeTempDir(), 'out.docx');

    const config: SelectionsConfig = {
      groups: [{
        id: 'a',
        type: 'checkbox',
        standalone: true,
        options: [{ marker: 'Option A', trigger: { field: 'want_a' } }],
      }, {
        id: 'b',
        type: 'checkbox',
        standalone: true,
        options: [{ marker: 'Option B', trigger: { field: 'want_b' } }],
      }],
    };

    await applySelections(inputPath, outputPath, config, { want_a: true });

    const text = extractText(outputPath);
    expect(text).toContain('Option A');
    expect(text).toContain('A details');
    expect(text).not.toContain('Option B');
    expect(text).not.toContain('B details');
  });
});

// ---------------------------------------------------------------------------
// Cross-cell disambiguation
// ---------------------------------------------------------------------------

describe('cross-cell disambiguation', () => {
  const duplicateBody = table(
    tableRow(
      tableCell(
        para('General Cap Amount'),
        para('[ ] Multiplier cap'),
        para('[ ] Dollar cap'),
      ),
      tableCell(
        para('Increased Cap Amount'),
        para('[ ] Multiplier cap'),
        para('[ ] Dollar cap'),
      ),
    ),
  );

  it('throws when multiple cells match and no cellContext provided', async () => {
    const inputPath = buildTestDocx(duplicateBody);
    const outputPath = join(makeTempDir(), 'out.docx');

    const config: SelectionsConfig = {
      groups: [{
        id: 'general_cap',
        type: 'checkbox',
        options: [
          { marker: 'Multiplier cap', trigger: { field: 'use_mult' } },
          { marker: 'Dollar cap', trigger: { field: 'use_dollar' } },
        ],
      }],
    };

    await expect(
      applySelections(inputPath, outputPath, config, { use_mult: true }),
    ).rejects.toThrow(/cellContext/);
  });

  it('selects correct cell when cellContext is provided', async () => {
    const inputPath = buildTestDocx(duplicateBody);
    const outputPath = join(makeTempDir(), 'out.docx');

    const config: SelectionsConfig = {
      groups: [
        {
          id: 'general_cap',
          type: 'checkbox',
          cellContext: 'General Cap Amount',
          options: [
            { marker: 'Multiplier cap', trigger: { field: 'gen_mult' } },
            { marker: 'Dollar cap', trigger: { field: 'gen_dollar' } },
          ],
        },
        {
          id: 'increased_cap',
          type: 'checkbox',
          cellContext: 'Increased Cap Amount',
          options: [
            { marker: 'Multiplier cap', trigger: { field: 'inc_mult' } },
            { marker: 'Dollar cap', trigger: { field: 'inc_dollar' } },
          ],
        },
      ],
    };

    // Select multiplier for General Cap, dollar for Increased Cap
    await applySelections(inputPath, outputPath, config, {
      gen_mult: true,
      inc_dollar: true,
    });

    const text = extractText(outputPath);
    // General Cap cell: multiplier checked, dollar removed
    expect(text).toContain('General Cap Amount');
    expect(text).toContain('Increased Cap Amount');
    // Both cells were processed independently
    expect(text).toContain('Multiplier cap'); // from general cap
    expect(text).toContain('Dollar cap'); // from increased cap
  });

  it('throws when cellContext matches zero cells', async () => {
    const inputPath = buildTestDocx(duplicateBody);
    const outputPath = join(makeTempDir(), 'out.docx');

    const config: SelectionsConfig = {
      groups: [{
        id: 'mystery_cap',
        type: 'checkbox',
        cellContext: 'Nonexistent Section',
        options: [
          { marker: 'Multiplier cap', trigger: { field: 'use_mult' } },
          { marker: 'Dollar cap', trigger: { field: 'use_dollar' } },
        ],
      }],
    };

    await expect(
      applySelections(inputPath, outputPath, config, { use_mult: true }),
    ).rejects.toThrow(/did not match any/);
  });
});

// ---------------------------------------------------------------------------
// Markerless selections
// ---------------------------------------------------------------------------

describe('markerless selections', () => {
  it('stops before a numbered heading whose list metadata is inherited from its style', async () => {
    const target =
      '<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr>' +
      '<w:bookmarkStart w:id="7" w:name="_RefNextArticle"/>' +
      '<w:r><w:t>Additional Covenants</w:t></w:r>' +
      '<w:bookmarkEnd w:id="7"/></w:p>';
    const reference = paraWithComplexField('See ', '5')
      .replaceAll('_Ref137575642', '_RefNextArticle');
    const styles =
      `<w:styles xmlns:w="${W_NS}">` +
      '<w:style w:type="paragraph" w:styleId="Heading1"><w:pPr><w:numPr><w:numId w:val="2"/></w:numPr></w:pPr></w:style>' +
      '</w:styles>';
    const inputPath = buildTestDocx(
      para('Optional Governance Program') + para('Optional program details.') + target + reference,
      styles,
    );
    const outputPath = join(makeTempDir(), 'out.docx');
    const config: SelectionsConfig = {
      groups: [{
        id: 'governance-program',
        type: 'checkbox',
        standalone: true,
        markerless: true,
        options: [{ marker: 'Optional Governance Program', trigger: { field: 'include_program' } }],
      }],
    };

    await applySelections(inputPath, outputPath, config, {});

    const xml = readDocumentXml(outputPath);
    expect(xml).not.toContain('Optional Governance Program');
    expect(xml).not.toContain('Optional program details.');
    expect(xml).toContain('Additional Covenants');
    expect(xml).toContain('w:name="_RefNextArticle"');
    expect(xml).toContain('REF _RefNextArticle');
  });

  it('removes paragraph when trigger does not fire', async () => {
    const body = `
      ${para('Section 1.2(a) Initial Closing.')}
      ${para('Additional Closings. The Company may sell additional shares.')}
      ${para('Sub-clause detail about additional closings.')}
      ${para('Section 1.2(c) Tranche Closing.')}
    `;
    const inputPath = buildTestDocx(body);
    const outputPath = join(makeTempDir(), 'out.docx');

    const config: SelectionsConfig = {
      groups: [{
        id: 'additional_closings',
        type: 'checkbox',
        standalone: true,
        markerless: true,
        options: [{
          marker: 'Additional Closings',
          trigger: { field: 'closing_type', equals: 'additional' },
        }],
      }],
    };

    await applySelections(inputPath, outputPath, config, { closing_type: 'single' });

    const text = extractText(outputPath);
    expect(text).toContain('Initial Closing');
    expect(text).not.toContain('Additional Closings');
    expect(text).not.toContain('Sub-clause detail');
    expect(text).toContain('Tranche Closing');
  });

  it('keeps paragraph when trigger fires', async () => {
    const body = `
      ${para('Section 1.2(a) Initial Closing.')}
      ${para('Additional Closings. The Company may sell additional shares.')}
      ${para('Sub-clause detail about additional closings.')}
      ${para('Section 1.2(c) Tranche Closing.')}
    `;
    const inputPath = buildTestDocx(body);
    const outputPath = join(makeTempDir(), 'out.docx');

    const config: SelectionsConfig = {
      groups: [{
        id: 'additional_closings',
        type: 'checkbox',
        standalone: true,
        markerless: true,
        options: [{
          marker: 'Additional Closings',
          trigger: { field: 'closing_type', equals: 'additional' },
        }],
      }],
    };

    await applySelections(inputPath, outputPath, config, { closing_type: 'additional' });

    const text = extractText(outputPath);
    expect(text).toContain('Initial Closing');
    expect(text).toContain('Additional Closings');
    expect(text).toContain('Sub-clause detail');
    expect(text).toContain('Tranche Closing');
  });

  it('replaces paragraph text with replaceWith when unselected', async () => {
    const body = `
      ${para('Section 1.2(a) Initial Closing.')}
      ${para('Additional Closings. The Company may sell additional shares.')}
      ${para('Sub-clause detail about additional closings.')}
      ${para('Section 1.2(c) Tranche Closing.')}
    `;
    const inputPath = buildTestDocx(body);
    const outputPath = join(makeTempDir(), 'out.docx');

    const config: SelectionsConfig = {
      groups: [{
        id: 'additional_closings',
        type: 'checkbox',
        standalone: true,
        markerless: true,
        options: [{
          marker: 'Additional Closings',
          trigger: { field: 'closing_type', equals: 'additional' },
          replaceWith: '[Reserved]',
        }],
      }],
    };

    await applySelections(inputPath, outputPath, config, { closing_type: 'single' });

    const text = extractText(outputPath);
    expect(text).toContain('Initial Closing');
    expect(text).toContain('[Reserved]');
    expect(text).not.toContain('Additional Closings');
    expect(text).not.toContain('Sub-clause detail');
    expect(text).toContain('Tranche Closing');
  });

  it('schema accepts markerless:true group with 1 option', () => {
    const result = SelectionsConfigSchema.safeParse({
      groups: [{
        id: 'test',
        type: 'checkbox',
        standalone: true,
        markerless: true,
        options: [{ marker: 'Some text', trigger: { field: 'flag' } }],
      }],
    });
    expect(result.success).toBe(true);
  });
});

describe('bounded markerless removals', () => {
  it('scopes a duplicated paragraph to unique containing boundaries and preserves those boundaries', async () => {
    const inputPath = buildTestDocx(
      para('First section starts here.') +
      para('Certificate surrender mechanics.') +
      para('First section ends here.') +
      para('Second section starts here.') +
      para('Certificate surrender mechanics.') +
      para('Second section ends here.'),
    );
    const outputPath = join(makeTempDir(), 'out.docx');
    const config = { groups: [{
      id: 'second_certificate_surrender', type: 'checkbox', standalone: true, markerless: true,
      options: [{
        marker: 'Certificate surrender mechanics.', trigger: { field: 'keep_second', equals: true },
        removal: {
          kind: 'paragraph', anchor: 'Certificate surrender', match: 'contains', expectedMatches: 1,
          within: {
            startAnchor: 'Second section starts', endAnchor: 'Second section ends',
            match: 'contains', expectedMatches: 1,
          },
        },
      }],
    }] } as SelectionsConfig;

    await applySelections(inputPath, outputPath, config, { keep_second: false });

    const text = extractText(outputPath);
    expect(text).toContain('First section starts here.Certificate surrender mechanics.First section ends here.');
    expect(text).toContain('Second section starts here.Second section ends here.');
    expect(text.match(/Certificate surrender mechanics\./g)).toHaveLength(1);
  });

  it.each([
    ['missing start', para('Target.') + para('Scope ends.')],
    ['duplicate start', para('Scope starts.') + para('Scope starts.') + para('Target.') + para('Scope ends.')],
    ['missing end', para('Scope starts.') + para('Target.')],
    ['duplicate end', para('Scope starts.') + para('Target.') + para('Scope ends.') + para('Scope ends.')],
    ['end before start', para('Scope ends.') + para('Scope starts.') + para('Target.')],
    ['target outside scope', para('Target.') + para('Scope starts.') + para('Inside.') + para('Scope ends.')],
  ])('fails closed for bounded paragraph scope with %s', async (_name, body) => {
    const inputPath = buildTestDocx(body);
    const outputPath = join(makeTempDir(), 'out.docx');
    const config = { groups: [{
      id: 'scoped_target', type: 'checkbox', standalone: true, markerless: true,
      options: [{
        marker: 'Target.', trigger: { field: 'keep', equals: true },
        removal: {
          kind: 'paragraph', anchor: 'Target.', match: 'exact', expectedMatches: 1,
          within: {
            startAnchor: 'Scope starts.', endAnchor: 'Scope ends.',
            match: 'exact', expectedMatches: 1,
          },
        },
      }],
    }] } as SelectionsConfig;

    await expect(applySelections(inputPath, outputPath, config, { keep: false })).rejects.toThrow(/paragraph scope|within scope/i);
  });

  it('validates an ambiguous bounded paragraph target even when its option is selected', async () => {
    const inputPath = buildTestDocx(
      para('Scope starts.') + para('Target one.') + para('Target two.') + para('Scope ends.'),
    );
    const outputPath = join(makeTempDir(), 'out.docx');
    const config = { groups: [{
      id: 'selected_scoped_target', type: 'checkbox', standalone: true, markerless: true,
      options: [{
        marker: 'Target', trigger: { field: 'keep', equals: true },
        removal: {
          kind: 'paragraph', anchor: 'Target', match: 'contains', expectedMatches: 1,
          within: {
            startAnchor: 'Scope starts.', endAnchor: 'Scope ends.',
            match: 'exact', expectedMatches: 1,
          },
        },
      }],
    }] } as SelectionsConfig;

    await expect(applySelections(inputPath, outputPath, config, { keep: true })).rejects.toThrow(/within scope matched 2 paragraphs/i);
  });

  it('requires explicit single-match accounting for a paragraph scope', () => {
    const parsed = SelectionsConfigSchema.safeParse({ groups: [{
      id: 'scoped_target', type: 'checkbox', standalone: true, markerless: true,
      options: [{
        marker: 'Target.', trigger: { field: 'keep', equals: true },
        removal: {
          kind: 'paragraph', anchor: 'Target.', match: 'exact', expectedMatches: 1,
          within: {
            startAnchor: 'Scope starts.', endAnchor: 'Scope ends.',
            match: 'exact', expectedMatches: 2,
          },
        },
      }],
    }] });

    expect(parsed.success).toBe(false);
  });

  it('removes one uniquely contained paragraph without spilling into sibling paragraphs', async () => {
    const inputPath = buildTestDocx(
      para('Before.') +
      '<w:p><w:bookmarkStart w:id="7" w:name="optional"/><w:r><w:t>Optional telecommunications text names the Federal Communications Commission.</w:t></w:r><w:bookmarkEnd w:id="7"/></w:p>' +
      para('Outbound Investment Security Program remains.') +
      para('DSP policies remain.'),
    );
    const outputPath = join(makeTempDir(), 'out.docx');
    const config: SelectionsConfig = { groups: [{
      id: 'telecom', type: 'checkbox', standalone: true, markerless: true,
      options: [{
        marker: 'Federal Communications Commission', trigger: { field: 'include_telecom', equals: true },
        removal: { kind: 'paragraph', anchor: 'Federal Communications Commission', match: 'contains', expectedMatches: 1 },
      }],
    }] };

    await applySelections(inputPath, outputPath, config, { include_telecom: false });
    const xml = readDocumentXml(outputPath);
    expect(extractText(outputPath)).toBe('Before.Outbound Investment Security Program remains.DSP policies remain.');
    expect(xml).not.toContain('bookmarkStart');
    expect(xml).not.toContain('bookmarkEnd');
  });

  it.each([
    ['zero', para('No matching carrier.')],
    ['ambiguous', para('Optional FCC carrier.') + para('Another FCC carrier.')],
  ])('fails closed when a contains paragraph anchor is %s-match', async (_name, body) => {
    const inputPath = buildTestDocx(body);
    const outputPath = join(makeTempDir(), 'out.docx');
    const config: SelectionsConfig = { groups: [{
      id: 'fcc', type: 'checkbox', standalone: true, markerless: true,
      options: [{ marker: 'FCC', trigger: { field: 'keep', equals: true }, removal: {
        kind: 'paragraph', anchor: 'FCC', match: 'contains', expectedMatches: 1,
      } }],
    }] };
    await expect(applySelections(inputPath, outputPath, config, {})).rejects.toThrow(/matched [02] paragraphs \(expected 1\)/);
  });

  it('fails closed rather than splitting a complex Word field across paragraphs', async () => {
    const inputPath = buildTestDocx(
      '<w:p><w:r><w:fldChar w:fldCharType="begin"/><w:t>REMOVE ME</w:t></w:r></w:p>' +
      '<w:p><w:r><w:fldChar w:fldCharType="end"/><w:t>Keep field end.</w:t></w:r></w:p>',
    );
    const outputPath = join(makeTempDir(), 'out.docx');
    const config: SelectionsConfig = { groups: [{
      id: 'field_guard', type: 'checkbox', standalone: true, markerless: true,
      options: [{ marker: 'REMOVE ME', trigger: { field: 'keep', equals: true }, removal: {
        kind: 'paragraph', anchor: 'REMOVE ME', match: 'exact', expectedMatches: 1,
      } }],
    }] };
    await expect(applySelections(inputPath, outputPath, config, {})).rejects.toThrow(/split a complex Word field/);
  });

  it('removes the exact alternate table and adjacent blank carriers as whole OOXML blocks', async () => {
    const body = `
      ${para('Purchase price is $1.00 per share.')}
      ${para('')}
      ${table(tableRow(tableCell(para('MANDATORY TRANCHE ALTERNATE TABLE'))))}
      ${para('')}
      ${para('The aggregate purchase price is $10,000,000.')}
    `;
    const inputPath = buildTestDocx(body);
    const outputPath = join(makeTempDir(), 'out.docx');
    const config: SelectionsConfig = { groups: [{
      id: 'mandatory_tranche_table', type: 'checkbox', standalone: true, markerless: true,
      options: [{
        marker: 'MANDATORY TRANCHE ALTERNATE TABLE',
        trigger: { field: 'use_mandatory_tranche', equals: true },
        removal: { kind: 'table', anchor: 'MANDATORY TRANCHE ALTERNATE TABLE' },
      }],
    }] };

    await applySelections(inputPath, outputPath, config, { use_mandatory_tranche: false });

    const xml = readDocumentXml(outputPath);
    const parsed = new DOMParser().parseFromString(xml, 'text/xml');
    expect(extractText(outputPath)).toBe('Purchase price is $1.00 per share.The aggregate purchase price is $10,000,000.');
    expect(parsed.getElementsByTagName('parsererror').length).toBe(0);
    expect(parsed.getElementsByTagNameNS(W_NS, 'tbl').length).toBe(0);
  });

  it('removes only the declared section range and preserves following body text and punctuation', async () => {
    const body = `
      ${para('Representations follow:')}
      ${para('SBIC Rights.')}
      ${para('Optional SBIC representation.')}
      ${table(tableRow(tableCell(para('Optional SBIC schedule.'))))}
      ${para('Healthcare Matters.')}
      ${para('The Company has complied with healthcare laws.')}
      ${para('General Matters.')}
      ${para('The Company is duly organized, validly existing, and in good standing.')}
    `;
    const inputPath = buildTestDocx(body);
    const outputPath = join(makeTempDir(), 'out.docx');
    const config: SelectionsConfig = { groups: [{
      id: 'sbic_section', type: 'checkbox', standalone: true, markerless: true,
      options: [{
        marker: 'SBIC Rights.', trigger: { field: 'include_sbic', equals: true },
        removal: { kind: 'section', startAnchor: 'SBIC Rights.', endAnchor: 'Healthcare Matters.' },
      }],
    }] };

    await applySelections(inputPath, outputPath, config, {});

    const text = extractText(outputPath);
    expect(text).not.toContain('SBIC');
    expect(text).not.toContain('Optional SBIC schedule');
    expect(text).toContain('Healthcare Matters.The Company has complied with healthcare laws.');
    expect(text).toContain('duly organized, validly existing, and in good standing.');
  });

  it.each([
    ['missing end', para('SBIC Rights.')],
    ['duplicate end', `${para('SBIC Rights.')}${para('Healthcare Matters.')}${para('Healthcare Matters.')}`],
    ['end before start', `${para('Healthcare Matters.')}${para('SBIC Rights.')}`],
  ])('fails closed for %s section boundaries', async (_name, body) => {
    const inputPath = buildTestDocx(body);
    const outputPath = join(makeTempDir(), 'out.docx');
    const config: SelectionsConfig = { groups: [{
      id: 'bounded_section', type: 'checkbox', standalone: true, markerless: true,
      options: [{
        marker: 'SBIC Rights.', trigger: { field: 'include_sbic', equals: true },
        removal: { kind: 'section', startAnchor: 'SBIC Rights.', endAnchor: 'Healthcare Matters.' },
      }],
    }] };
    await expect(applySelections(inputPath, outputPath, config, {})).rejects.toThrow(/section (boundaries|end boundary)/i);
  });

  it('fails closed when a table anchor is duplicated', async () => {
    const inputPath = buildTestDocx(
      `${table(tableRow(tableCell(para('ALTERNATE TABLE'))))}${table(tableRow(tableCell(para('ALTERNATE TABLE'))))}`,
    );
    const outputPath = join(makeTempDir(), 'out.docx');
    const config: SelectionsConfig = { groups: [{
      id: 'bounded_table', type: 'checkbox', standalone: true, markerless: true,
      options: [{
        marker: 'ALTERNATE TABLE', trigger: { field: 'keep', equals: true },
        removal: { kind: 'table', anchor: 'ALTERNATE TABLE' },
      }],
    }] };
    await expect(applySelections(inputPath, outputPath, config, {})).rejects.toThrow(/matched 2 paragraphs \(expected 1\)/);
  });
});

// ---------------------------------------------------------------------------
// Inline selections
// ---------------------------------------------------------------------------

describe('inline selections', () => {
  it('removes only spaces stranded before punctuation by an omitted cross-run option', async () => {
    const marker = '[optional condition]';
    const config: SelectionsConfig = { groups: [{
      id: 'optional', type: 'checkbox', standalone: true, markerless: true, inline: true,
      options: [{ marker, trigger: { field: 'keep', equals: true } }],
    }] };
    const body = `<w:p>
      <w:r><w:rPr><w:b/></w:rPr><w:t xml:space="preserve">Effective on closing </w:t></w:r>
      <w:r><w:t>[optional </w:t></w:r><w:r><w:t>condition]</w:t></w:r>
      <w:r><w:t xml:space="preserve"> .  Next sentence.</w:t></w:r></w:p>
      ${para('Ordinary  spacing . stays unchanged.')}
      ${para('Between [optional condition] words.')}
      ${para('Nonbreaking\u00a0[optional condition].')}
      ${para('Before [optional condition], after.')}
      <w:p><w:r><w:fldChar w:fldCharType="begin"/></w:r>
      <w:r><w:instrText xml:space="preserve"> REF preserved </w:instrText></w:r>
      <w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>7</w:t></w:r>
      <w:r><w:fldChar w:fldCharType="end"/></w:r>
      <w:r><w:t xml:space="preserve"> [optional condition].</w:t></w:r></w:p>`;
    const input = buildTestDocx(body);
    const output = join(makeTempDir(), 'out.docx');
    await applySelections(input, output, config, {});
    const text = extractText(output);
    expect(text).toContain('Effective on closing.  Next sentence.');
    expect(text).toContain('Ordinary  spacing . stays unchanged.');
    expect(text).toContain('Between  words.');
    expect(text).toContain('Nonbreaking\u00a0.');
    expect(text).toContain('Before, after.');
    // The protected REF boundary is left intact when docx-core declines it.
    expect(text).toContain('7 .');
    const xml = new AdmZip(output).readAsText('word/document.xml');
    expect(xml).toContain('<w:b/>');
    expect(xml).toContain(' REF preserved ');
    expect(xml.match(/<w:fldChar /g)).toHaveLength(3);
    await applySelections(input, output, config, { keep: true });
    expect(extractText(output)).toContain('Effective on closing [optional condition] .  Next sentence.');
  });

  it('deletes inline marker text when trigger does not fire', async () => {
    const body = `
      ${para('Purchase at the Closing). , [Each Purchaser shall buy Tranche Shares.] The Company agrees.')}
    `;
    const inputPath = buildTestDocx(body);
    const outputPath = join(makeTempDir(), 'out.docx');

    const config: SelectionsConfig = {
      groups: [{
        id: 'tranche_inline',
        type: 'checkbox',
        standalone: true,
        markerless: true,
        inline: true,
        options: [{
          marker: ', [Each Purchaser shall buy Tranche Shares.]',
          trigger: { field: 'include_tranche', equals: true },
          replaceWith: '',
        }],
      }],
    };

    await applySelections(inputPath, outputPath, config, {});

    const text = extractText(outputPath);
    expect(text).toContain('Purchase at the Closing).');
    expect(text).toContain('The Company agrees.');
    expect(text).not.toContain('Each Purchaser shall buy Tranche Shares');
  });

  it('keeps inline text when trigger fires', async () => {
    const body = `
      ${para('Purchase at the Closing). , [Each Purchaser shall buy Tranche Shares.] The Company agrees.')}
    `;
    const inputPath = buildTestDocx(body);
    const outputPath = join(makeTempDir(), 'out.docx');

    const config: SelectionsConfig = {
      groups: [{
        id: 'tranche_inline',
        type: 'checkbox',
        standalone: true,
        markerless: true,
        inline: true,
        options: [{
          marker: ', [Each Purchaser shall buy Tranche Shares.]',
          trigger: { field: 'include_tranche', equals: true },
          replaceWith: '',
        }],
      }],
    };

    await applySelections(inputPath, outputPath, config, { include_tranche: true });

    const text = extractText(outputPath);
    expect(text).toContain('Each Purchaser shall buy Tranche Shares');
    expect(text).toContain('Purchase at the Closing).');
    expect(text).toContain('The Company agrees.');
  });

  it('replaces inline text with non-empty replaceWith', async () => {
    const body = `
      ${para('Before [optional clause] after.')}
    `;
    const inputPath = buildTestDocx(body);
    const outputPath = join(makeTempDir(), 'out.docx');

    const config: SelectionsConfig = {
      groups: [{
        id: 'optional_inline',
        type: 'checkbox',
        standalone: true,
        markerless: true,
        inline: true,
        options: [{
          marker: '[optional clause]',
          trigger: { field: 'keep_optional', equals: true },
          replaceWith: '[REPLACED]',
        }],
      }],
    };

    await applySelections(inputPath, outputPath, config, {});

    const text = extractText(outputPath);
    expect(text).toContain('Before [REPLACED] after.');
    expect(text).not.toContain('optional clause');
  });

  it('matches smart quotes against ASCII quotes in marker', async () => {
    // Use smart quotes in the document text (\u201C and \u201D)
    const body = `
      ${para('Purchase at the Closing). , [Each Purchaser\u2019s \u201CShares\u201D here.] Done.')}
    `;
    const inputPath = buildTestDocx(body);
    const outputPath = join(makeTempDir(), 'out.docx');

    const config: SelectionsConfig = {
      groups: [{
        id: 'smart_quote_test',
        type: 'checkbox',
        standalone: true,
        markerless: true,
        inline: true,
        options: [{
          // ASCII quotes in marker — normalizeQuotes should match
          marker: ', [Each Purchaser\'s "Shares" here.]',
          trigger: { field: 'keep_it', equals: true },
          replaceWith: '',
        }],
      }],
    };

    await applySelections(inputPath, outputPath, config, {});

    const text = extractText(outputPath);
    expect(text).toContain('Purchase at the Closing).');
    expect(text).toContain('Done.');
    expect(text).not.toContain('Shares');
  });

  it('schema rejects inline:true without markerless:true', () => {
    const result = SelectionsConfigSchema.safeParse({
      groups: [{
        id: 'bad',
        type: 'checkbox',
        standalone: true,
        inline: true,
        options: [{ marker: 'text', trigger: { field: 'flag' } }],
      }],
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.message).toContain('inline');
    }
  });
});

// ---------------------------------------------------------------------------
// Field-construct stripping on replaceWith substitution (issue #479)
// ---------------------------------------------------------------------------

describe('replaceWith strips orphaned field constructs', () => {
  const fieldGroup: SelectionsConfig = {
    groups: [{
      id: 'additional_closings',
      type: 'checkbox',
      standalone: true,
      markerless: true,
      options: [{
        marker: 'Additional Closings',
        trigger: { field: 'closing_type', equals: 'additional' },
        replaceWith: '[Reserved]',
      }],
    }],
  };

  it('removes fldChar/instrText when the option is de-selected (the #479 fix)', async () => {
    const body = `
      ${para('Section 1.2(a) Initial Closing.')}
      ${paraWithComplexField('Additional Closings. See ', 'Exhibit A')}
      ${para('Section 1.2(c) Tranche Closing.')}
    `;
    const inputPath = buildTestDocx(body);
    const outputPath = join(makeTempDir(), 'out.docx');

    await applySelections(inputPath, outputPath, fieldGroup, { closing_type: 'single' });

    const xml = readDocumentXml(outputPath);
    // No field machinery survives — so nothing re-resolves to "Exhibit A".
    expect(xml).not.toContain('<w:fldChar');
    expect(xml).not.toContain('<w:instrText');

    const text = extractText(outputPath);
    expect(text).toContain('[Reserved]');
    expect(text).not.toContain('Exhibit A');
    expect(text).not.toContain('Additional Closings');
  });

  it('leaves the field intact when the option is selected (control)', async () => {
    const body = `
      ${para('Section 1.2(a) Initial Closing.')}
      ${paraWithComplexField('Additional Closings. See ', 'Exhibit A')}
      ${para('Section 1.2(c) Tranche Closing.')}
    `;
    const inputPath = buildTestDocx(body);
    const outputPath = join(makeTempDir(), 'out.docx');

    await applySelections(inputPath, outputPath, fieldGroup, { closing_type: 'additional' });

    const xml = readDocumentXml(outputPath);
    // Kept paragraph: field machinery must remain untouched.
    expect(xml).toContain('<w:fldChar');
    expect(xml).toContain('<w:instrText');

    const text = extractText(outputPath);
    expect(text).toContain('Additional Closings');
    expect(text).toContain('Exhibit A');
  });

  it('renders [Reserved] when the paragraph was entirely a simple field', async () => {
    const body = `
      ${para('Section 1.2(a) Initial Closing.')}
      ${paraWithSimpleField('Additional Closings (Exhibit A)')}
      ${para('Section 1.2(c) Tranche Closing.')}
    `;
    const inputPath = buildTestDocx(body);
    const outputPath = join(makeTempDir(), 'out.docx');

    await applySelections(inputPath, outputPath, fieldGroup, { closing_type: 'single' });

    const xml = readDocumentXml(outputPath);
    expect(xml).not.toContain('<w:fldSimple');

    const text = extractText(outputPath);
    // Placeholder is not silently dropped despite there being no <w:t> left after stripping.
    expect(text).toContain('[Reserved]');
    expect(text).not.toContain('Exhibit A');
  });
});

// ---------------------------------------------------------------------------
// Zero-match reporting (#720)
//
// `processMarkerlessGroup()` used to `continue` when an option's marker matched
// nothing. For an UNSELECTED option that inverts the intent: "remove this
// alternative" silently becomes "keep it", and the filled document ships BOTH
// alternatives — a legally wrong document that renders cleanly and passes every
// other check. `applySelections()` now returns per-option match counts so the
// caller can reject that outcome.
// ---------------------------------------------------------------------------

describe('selections zero-match reporting (#720)', () => {
  /**
   * Two mutually-exclusive dispute-resolution alternatives in one document.
   * `driftedArbitrationMarker` reproduces upstream source drift: the config's
   * marker for the arbitration alternative is one word away from the prose that
   * is actually in the document.
   */
  function twoAlternativeDoc(): string {
    return `
      ${para('Governing Law. This Agreement is governed by the laws of the State of Delaware.')}
      ${para('Any dispute arising under this Agreement shall be resolved by binding arbitration before a single arbitrator.')}
      ${para('Each party irrevocably submits to the jurisdiction of the state courts of Delaware for any dispute arising under this Agreement.')}
    `;
  }

  function disputeConfig(arbitrationMarker: string): SelectionsConfig {
    return {
      groups: [{
        id: 'dispute_resolution',
        type: 'radio',
        markerless: true,
        options: [
          {
            marker: arbitrationMarker,
            trigger: { field: 'dispute_resolution_mode', equals: 'arbitration' },
          },
          {
            marker: 'irrevocably submits to the jurisdiction of the state courts of',
            trigger: 'default',
          },
        ],
      }],
    };
  }

  const ACCURATE_ARBITRATION_MARKER = 'shall be resolved by binding arbitration before a single arbitrator';
  // One word drifted ("binding" dropped) — exactly how an NVCA reissue breaks a marker.
  const DRIFTED_ARBITRATION_MARKER = 'shall be resolved by arbitration before a single arbitrator';

  it('[OA-SEL-020] reports a per-option match count and selected flag for every option', async () => {
    const inputPath = buildTestDocx(twoAlternativeDoc());
    const outputPath = join(makeTempDir(), 'out.docx');

    const result = await applySelections(
      inputPath,
      outputPath,
      disputeConfig(ACCURATE_ARBITRATION_MARKER),
      {},
    );

    expect(result.outputPath).toBe(outputPath);
    expect(result.options).toHaveLength(2);
    expect(result.options[0]).toMatchObject({
      groupId: 'dispute_resolution',
      optionIndex: 0,
      selected: false,
      matchCount: 1,
    });
    expect(result.options[1]).toMatchObject({
      groupId: 'dispute_resolution',
      optionIndex: 1,
      selected: true,
      matchCount: 1,
    });
    // Sanity: with an accurate marker the unselected alternative really is removed.
    expect(extractText(outputPath)).not.toContain('binding arbitration');
  });

  it('[OA-SEL-021] a drifted marker on an UNSELECTED option reports zero matches and leaves BOTH alternatives in the document', async () => {
    const inputPath = buildTestDocx(twoAlternativeDoc());
    const outputPath = join(makeTempDir(), 'out.docx');

    const result = await applySelections(
      inputPath,
      outputPath,
      disputeConfig(DRIFTED_ARBITRATION_MARKER),
      {},
    );

    // This is the silent failure the guard exists to catch: the arbitration
    // alternative was meant to be deleted and is still there, alongside the
    // courts alternative that was selected.
    const text = extractText(outputPath);
    expect(text).toContain('binding arbitration before a single arbitrator');
    expect(text).toContain('state courts of Delaware');

    // …and it is now visible in the returned result rather than silent.
    expect(result.options[0]).toMatchObject({ optionIndex: 0, selected: false, matchCount: 0 });
    expect(result.options[1]).toMatchObject({ optionIndex: 1, selected: true, matchCount: 1 });

    const anomalies = classifySelectionMatches(result);
    expect(anomalies.unremovedInEngagedGroup).toHaveLength(1);
    expect(anomalies.unremovedInEngagedGroup[0].optionIndex).toBe(0);
    expect(anomalies.unremovedInInertGroup).toHaveLength(0);
    expect(anomalies.selectedZeroMatch).toHaveLength(0);
    expect(describeSelectionOption(anomalies.unremovedInEngagedGroup[0]))
      .toContain('dispute_resolution[0]');
  });

  it('[OA-SEL-022] a group where NO option matches is classified as inert, not as the dangerous case', async () => {
    // A document that carries neither alternative — a partial fixture or a
    // different source variant. Nothing was left half-removed.
    const inputPath = buildTestDocx(`${para('Governing Law. This Agreement is governed by the laws of the State of Delaware.')}`);
    const outputPath = join(makeTempDir(), 'out.docx');

    const result = await applySelections(
      inputPath,
      outputPath,
      disputeConfig(ACCURATE_ARBITRATION_MARKER),
      { dispute_resolution_mode: 'arbitration' },
    );

    const anomalies = classifySelectionMatches(result);
    expect(anomalies.unremovedInEngagedGroup).toHaveLength(0);
    expect(anomalies.unremovedInInertGroup).toHaveLength(1);
    expect(anomalies.unremovedInInertGroup[0].optionIndex).toBe(1);
    // The SELECTED option also matched nothing — reported separately, because a
    // missing kept-alternative fails visibly rather than silently.
    expect(anomalies.selectedZeroMatch).toHaveLength(1);
    expect(anomalies.selectedZeroMatch[0].optionIndex).toBe(0);
  });

  it('[OA-SEL-023] reports match counts for standalone and cell-based groups too', async () => {
    const body = `
      ${para('Additional Closings. The Company may sell additional shares after the Initial Closing.')}
    `;
    const inputPath = buildTestDocx(body);
    const outputPath = join(makeTempDir(), 'out.docx');

    const config: SelectionsConfig = {
      groups: [
        {
          id: 'additional_closings',
          type: 'checkbox',
          markerless: true,
          options: [{ marker: 'Additional Closings', trigger: { field: 'closing_type', equals: 'additional' } }],
        },
        {
          // A cell-based group whose markers are nowhere in this document.
          id: 'cell_based_group',
          type: 'radio',
          cellContext: 'Interest Rate',
          options: [
            { marker: 'Fixed rate', trigger: { field: 'rate_mode', equals: 'fixed' } },
            { marker: 'Floating rate', trigger: 'default' },
          ],
        },
        {
          id: 'standalone_group',
          type: 'checkbox',
          standalone: true,
          options: [{ marker: 'Optional covenant', trigger: { field: 'include_covenant', equals: true } }],
        },
      ],
    };

    const result = await applySelections(inputPath, outputPath, config, {});

    // Every (group, option) pair is reported, in config order, even for groups
    // that returned early without touching the document.
    expect(result.options.map((o) => `${o.groupId}[${o.optionIndex}]`)).toEqual([
      'additional_closings[0]',
      'cell_based_group[0]',
      'cell_based_group[1]',
      'standalone_group[0]',
    ]);
    expect(result.options[0].matchCount).toBe(1);
    expect(result.options[1].matchCount).toBe(0);
    expect(result.options[2].matchCount).toBe(0);
    expect(result.options[3].matchCount).toBe(0);

    const anomalies = classifySelectionMatches(result);
    // No group is both engaged and half-removed, so nothing is the dangerous case.
    expect(anomalies.unremovedInEngagedGroup).toHaveLength(0);
  });

  it('[OA-SEL-029] a cell-based group whose options live in DIFFERENT cells is caught even though both markers match', async () => {
    // Found in peer review of #720. `processGroup()` needs every option of a
    // cell-based group to appear in ONE table cell. When they are split across
    // cells it resolves no qualifying cell, returns without touching anything,
    // and BOTH alternatives survive — while every option still reports a
    // non-zero match count. Keying the guard on matchCount alone would have
    // reported nothing here, which is the exact silent-corruption shape #720
    // exists to eliminate.
    const body =
      `<w:tbl xmlns:w="${W_NS}"><w:tr>` +
      `<w:tc>${para('( ) Alternative A: the parties will arbitrate.')}</w:tc>` +
      `<w:tc>${para('( ) Alternative B: the parties will litigate.')}</w:tc>` +
      `</w:tr></w:tbl>`;
    const inputPath = buildTestDocx(body);
    const outputPath = join(makeTempDir(), 'out.docx');

    const config: SelectionsConfig = {
      groups: [{
        id: 'split_cells',
        type: 'radio',
        options: [
          { marker: 'Alternative A', trigger: { field: 'choice', equals: 'a' } },
          { marker: 'Alternative B', trigger: 'default' },
        ],
      }],
    };

    const result = await applySelections(inputPath, outputPath, config, {});

    // Nothing was removed: the document really does still carry both.
    const text = extractText(outputPath);
    expect(text).toContain('Alternative A');
    expect(text).toContain('Alternative B');

    // Both options matched, and neither was acted on.
    expect(result.options[0]).toMatchObject({ optionIndex: 0, selected: false, matchCount: 1, appliedCount: 0 });
    expect(result.options[1]).toMatchObject({ optionIndex: 1, selected: true, matchCount: 1, appliedCount: 0 });

    const anomalies = classifySelectionMatches(result);
    expect(anomalies.unremovedInEngagedGroup).toHaveLength(1);
    expect(anomalies.unremovedInEngagedGroup[0].optionIndex).toBe(0);
    expect(anomalies.selectedZeroMatch).toHaveLength(0);
  });
});

describe('overlapping option markers', () => {
  it.each([false, true])('keeps only the chosen scope when customer-only is %s', async (customerOnly) => {
    const common = 'Train the models';
    const limited = `${common} solely for the customer’s benefit`;
    const input = buildTestDocx(table(tableRow(tableCell(
      para(`[    ]${limited}`),
      para(`[    ]${common}`),
    ))));
    const config: SelectionsConfig = {
      groups: [{
        id: 'training_scope',
        type: 'radio',
        options: [
          { marker: limited, trigger: { field: 'customer_only', equals: true } },
          { marker: common, trigger: 'default' },
        ],
      }],
    };
    const output = join(makeTempDir(), 'out.docx');
    const result = await applySelections(input, output, config, { customer_only: customerOnly });

    expect(result.options.map((option) => option.matchCount)).toEqual([1, 1]);
    const text = extractText(output);
    expect(text.match(/Train the models/g)).toHaveLength(1);
    expect(text.includes(limited)).toBe(customerOnly);
  });
});
