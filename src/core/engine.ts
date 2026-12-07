import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadMetadata, loadCleanConfig, type TemplateMetadata } from './metadata.js';
import { loadSelectionsConfig } from './selector.js';
import { runFillPipeline } from './unified-pipeline.js';
import { BLANK_PLACEHOLDER, verifyTemplateFill } from './fill-utils.js';
import type { ConfirmClauseDescriptor } from './fill-pipeline.js';
import { compileOriginalContract, fillOriginalContract } from './original-contract.js';

/**
 * Distill `confirm=` clauses from a canonical template's compiled spec
 * (`.template.generated.json`) so the fill pipeline can derive
 * `any_confirmation_pending` for the cover confirmation notice. Returns [] for
 * templates without a compiled spec or without confirm clauses.
 */
function loadConfirmClauses(templateDir: string): ConfirmClauseDescriptor[] {
  const specPath = join(templateDir, '.template.generated.json');
  if (!existsSync(specPath)) return [];
  try {
    const spec = JSON.parse(readFileSync(specPath, 'utf-8'));
    const clauses = spec?.sections?.standard_terms?.clauses;
    if (!Array.isArray(clauses)) return [];
    return clauses
      .filter((c: { confirm?: unknown }) => typeof c?.confirm === 'string')
      .map((c: { id: string; confirm: string; condition?: string }) => ({
        id: c.id,
        confirm: c.confirm,
        ...(c.condition ? { condition: c.condition } : {}),
      }));
  } catch {
    return [];
  }
}


export interface FillOptions {
  templateDir: string;
  values: Record<string, unknown>;
  outputPath: string;
  /** Execute the complete canonical first-party source, including source-only fields. */
  declarative?: boolean;
  postProcess?: (outputPath: string) => void | Promise<void>;
}

export interface FillResult {
  outputPath: string;
  metadata: TemplateMetadata;
  /** Prepared data keys actually referenced by fill commands in the document. */
  fieldsUsed: string[];
  /** Subset of fieldsUsed whose values the caller actually supplied. */
  providedFieldsUsed: string[];
  /** Fill commands found in the final pre-fill document; 0 = nothing was substituted. */
  fillCommandCount: number;
  /** Guardrail warnings (zero-fill-command, verify failures, unknown keys). */
  warnings: string[];
}

/** Derive signatory display fields for a given prefix. Reusable across templates. */
function deriveSignatoryFields(
  data: Record<string, unknown>,
  prefix: string,
  fieldNames: Set<string>,
  str: (key: string) => string,
  isBlankPlaceholder: (val: unknown) => boolean,
): void {
  const typeKey = `${prefix}_type`;
  if (!fieldNames.has(typeKey)) return;

  const typeVal = str(typeKey);
  const isEntity = typeVal !== 'individual';
  data[`${prefix}_is_entity`] = isEntity;

  // Derive display fields: show value for entities, empty string for individuals
  for (const suffix of ['title', 'company']) {
    const srcKey = `${prefix}_${suffix}`;
    const displayKey = `${prefix}_${suffix}_display`;
    if (isEntity) {
      const val = data[srcKey];
      data[displayKey] = (val && !isBlankPlaceholder(val)) ? String(val) : '';
    } else {
      data[displayKey] = '';
      // Warn if entity-only fields are set for an individual
      const val = data[srcKey];
      if (val && !isBlankPlaceholder(val) && String(val).trim() !== '') {
        console.warn(
          `Warning: ${srcKey} is set but ${prefix}_type is "individual" — value will be ignored`
        );
      }
    }
  }

  // Normalize signature fields: blank instead of BLANK_PLACEHOLDER underscores
  for (const suffix of ['name', 'email', 'title', 'company']) {
    const key = `${prefix}_${suffix}`;
    if (isBlankPlaceholder(data[key])) {
      data[key] = '';
    }
  }
}

/**
 * Compute display fields for radio/checkbox groups in table rows.
 * docx-templates only allows one {IF} per table row, so multi-option rows
 * use a single computed display tag that the engine populates from input fields.
 *
 * This is template-specific logic — only activates when metadata declares
 * the relevant display field names.
 */
function computeDisplayFields(data: Record<string, unknown>, fieldNames: Set<string>): void {
  const str = (key: string): string => String(data[key] ?? '');
  const bool = (key: string): boolean => data[key] === true;
  const isBlankPlaceholder = (value: unknown): boolean =>
    typeof value === 'string' && value.trim() === BLANK_PLACEHOLDER;
  /** True when a display field should be computed (not yet set or defaulted to blank). */
  const needsCompute = (key: string): boolean => {
    const val = data[key];
    return !val || isBlankPlaceholder(val);
  };

  // ── Signatory type derivation ──
  // Auto-discover role-based prefixes: match *_signatory_type
  for (const key of fieldNames) {
    if (key.endsWith('_signatory_type')) {
      const prefix = key.slice(0, -5); // strip "_type" → e.g. "provider_signatory"
      if (fieldNames.has(`${prefix}_name`) && fieldNames.has(`${prefix}_title`)) {
        deriveSignatoryFields(data, prefix, fieldNames, str, isBlankPlaceholder);
      }
    }
  }
  // Legacy backward compat: party_1_type, party_2_type (mutual NDA)
  for (const n of [1, 2]) {
    const legacyKey = `party_${n}_type`;
    if (fieldNames.has(legacyKey) && fieldNames.has(`party_${n}_name`) && fieldNames.has(`party_${n}_title`)) {
      deriveSignatoryFields(data, `party_${n}`, fieldNames, str, isBlankPlaceholder);
    }
  }

  // ── Bonterms signatory defaults + computed fields ──
  for (const n of [1, 2]) {
    const p = `party_${n}`;

    // Default signatory_company to party_name when not provided
    const companyKey = `${p}_signatory_company`;
    if (fieldNames.has(companyKey) && (!data[companyKey] || isBlankPlaceholder(data[companyKey]))) {
      data[companyKey] = data[`${p}_name`] ?? '';
    }

    // Compute name_and_title display: "Jane Doe, GC" or just "Jane Doe"
    const natKey = `${p}_signatory_name_and_title`;
    if (fieldNames.has(natKey)) {
      const name = str(`${p}_signatory_name`);
      const title = str(`${p}_signatory_title`);
      if (name && title) {
        data[natKey] = `${name}, ${title}`;
      } else {
        data[natKey] = name || title || '';
      }
    }

    // Compute notice checkbox glyphs from whether email/address are actually provided
    // (not blank placeholders or empty strings)
    const hasValue = (key: string): boolean => {
      const val = data[key];
      return !!val && !isBlankPlaceholder(val) && String(val).trim() !== '';
    };
    const emailCheckKey = `${p}_notice_email_check`;
    if (fieldNames.has(emailCheckKey)) {
      data[emailCheckKey] = hasValue(`${p}_email`) ? '\u2611' : '\u2610';
    }
    const postalCheckKey = `${p}_notice_postal_check`;
    if (fieldNames.has(postalCheckKey)) {
      data[postalCheckKey] = hasValue(`${p}_address`) ? '\u2611' : '\u2610';
    }
  }

  // Optional cover-table rows in employment templates should disappear when blank.
  // The default blank placeholder is intentionally visible in most contexts,
  // but for these optional rows we normalize blank placeholders to empty strings
  // so {IF field} conditions evaluate false and remove the row.
  if (isBlankPlaceholder(data['bonus_terms'])) {
    data['bonus_terms'] = '';
  }
  if (isBlankPlaceholder(data['equity_terms'])) {
    data['equity_terms'] = '';
  }

  // Order Date: "Date of last signature" or custom date
  if (fieldNames.has('order_date_display') && needsCompute('order_date_display')) {
    data['order_date_display'] = bool('order_date_is_last_signature')
      ? '( x )\tDate of last signature on this Order Form'
      : `( x )\t${str('custom_order_date')}`;
  }

  // Pilot fee: paid or free trial
  if (fieldNames.has('pilot_fee_display') && needsCompute('pilot_fee_display')) {
    data['pilot_fee_display'] = bool('pilot_is_free')
      ? '( x )\tFree trial'
      : `( x )\tFee for Pilot Period: ${str('pilot_fee')}`;
  }

  // Cloud Service Fees: build from selected checkboxes
  if (fieldNames.has('fees_display') && needsCompute('fees_display')) {
    const lines: string[] = [];
    if (bool('fee_is_per_unit')) {
      lines.push(`[ x ] ${str('fees')} per ${str('fee_unit')}`);
    }
    if (bool('fee_is_other')) {
      lines.push(`[ x ] Other fee structure: ${str('other_fee_structure')}`);
    }
    if (bool('fee_may_increase')) {
      lines.push(`[ x ] Fees may increase up to ${str('fee_increase_cap_pct')}% per renewal`);
    }
    if (bool('fee_will_increase')) {
      lines.push(`[ x ] Fees will increase ${str('fee_increase_fixed_pct')}% per renewal`);
    }
    if (bool('fee_inclusive_of_taxes')) {
      lines.push('[ x ] Fees are inclusive of taxes (modifies Standard Terms Section 4.1)');
    }
    data['fees_display'] = lines.join('\n');
  }

  // Payment Process: invoice or automatic
  if (fieldNames.has('payment_display') && needsCompute('payment_display')) {
    if (bool('payment_by_invoice')) {
      const freq = str('payment_frequency');
      const days = str('payment_terms_days');
      const from = str('payment_due_from');
      data['payment_display'] =
        `( x )\tPay by invoice\n` +
        `Provider will invoice Customer ${freq}.\n` +
        `Customer will pay each invoice within ${days} days of ${from}.`;
    } else {
      const freq = str('payment_frequency');
      data['payment_display'] =
        `( x )\tAutomatic payment\n` +
        `Customer authorizes Provider to charge the payment method on file ${freq}.`;
    }
  }

  // Auto-renewal
  if (fieldNames.has('auto_renewal_display') && needsCompute('auto_renewal_display')) {
    if (bool('auto_renew')) {
      const days = str('non_renewal_notice_days');
      data['auto_renewal_display'] =
        `( x )\tNon-Renewal Notice Date is ${days} days before the end of the current Subscription Period.`;
    } else {
      data['auto_renewal_display'] = '( x )\tThis Order does not automatically renew.';
    }
  }

  // Effective Date
  if (fieldNames.has('effective_date_display') && needsCompute('effective_date_display')) {
    data['effective_date_display'] = bool('effective_date_is_last_signature')
      ? '( x )\tDate of last Cover Page signature'
      : `( x )\t${str('custom_effective_date')}`;
  }

  // Covered Claims
  if (fieldNames.has('covered_claims_display') && needsCompute('covered_claims_display')) {
    const lines: string[] = [];
    if (bool('has_provider_covered_claims')) {
      lines.push('[ x ] Provider Covered Claims: [Any action, proceeding, or claim that the Cloud Service, when used by Customer as permitted under the Agreement, infringes or misappropriates a third party\u2019s intellectual property rights.]');
    }
    if (bool('has_customer_covered_claims')) {
      lines.push('[ x ] Customer Covered Claims: [Any action, proceeding, or claim that (1) the Customer Content, when used according to the Agreement, infringes or misappropriates a third party\u2019s intellectual property rights; or (2) results from the Customer\u2019s breach of Section 2.4.]');
    }
    data['covered_claims_display'] = lines.join('\n');
  }

  // General Cap Amount
  if (fieldNames.has('general_cap_display') && needsCompute('general_cap_display')) {
    if (bool('general_cap_is_multiplier')) {
      data['general_cap_display'] = `( x )\t${str('general_cap_multiplier')}x the Fees paid or payable by Customer in the 12 month period immediately preceding the claim`;
    } else if (bool('general_cap_is_dollar')) {
      data['general_cap_display'] = `( x )\t$${str('general_cap_dollar')}`;
    } else if (bool('general_cap_is_greater_of')) {
      data['general_cap_display'] = `( x )\tThe greater of $${str('general_cap_greater_dollar')} or ${str('general_cap_greater_multiplier')}x the Fees paid or payable by Customer in the 12 month period immediately preceding the claim`;
    }
  }
}

export async function fillTemplate(options: FillOptions): Promise<FillResult> {
  const { templateDir, values, outputPath } = options;

  if (options.declarative) {
    const contract = await compileOriginalContract(templateDir);
    const result = await fillOriginalContract(templateDir, contract, values, outputPath);
    if (options.postProcess) await options.postProcess(outputPath);
    const publicFields = new Set(contract.fields.map(field => field.name));
    return {
      ...result,
      fieldsUsed: result.fieldsUsed.filter(name => publicFields.has(name)),
      providedFieldsUsed: result.providedFieldsUsed.filter(name => publicFields.has(name)),
      warnings: [...result.warnings, ...contract.renderingNotes.map(note => `Rendering compatibility: ${note}`)],
      metadata: contract.metadata,
    };
  }

  const metadata = loadMetadata(templateDir);
  const fieldNames = new Set(metadata.fields.map((f) => f.name));

  // Warn about unknown keys not in metadata — mirrored into result.warnings
  // below so API/MCP callers see it too (console.warn is invisible to them).
  const unknownKeys = Object.keys(values).filter((k) => !fieldNames.has(k));
  if (unknownKeys.length > 0) {
    console.warn(`Warning: unknown field(s) not in metadata: ${unknownKeys.join(', ')}`);
  }

  // Dual-artifact templates (LE-projected) ship a humanized `template.docx`
  // for human download plus a machine-fillable `template.fill.docx` carrying
  // the {field} tokens — fill from the fill variant when it exists.
  const fillVariantPath = join(templateDir, 'template.fill.docx');
  const templatePath = existsSync(fillVariantPath)
    ? fillVariantPath
    : join(templateDir, 'template.docx');
  // Build cleanPatch if replacements.json or clean.json exists
  const replacementsPath = join(templateDir, 'replacements.json');
  const cleanJsonPath = join(templateDir, 'clean.json');
  const hasReplacements = existsSync(replacementsPath);
  const hasCleanJson = existsSync(cleanJsonPath);
  const cleanPatch = (hasReplacements || hasCleanJson)
    ? {
        cleanConfig: loadCleanConfig(templateDir),
        replacements: hasReplacements
          ? JSON.parse(readFileSync(replacementsPath, 'utf-8')) as Record<string, string>
          : {},
      }
    : undefined;

  // Load selectionsConfig if selections.json exists
  const selectionsPath = join(templateDir, 'selections.json');
  const selectionsConfig = existsSync(selectionsPath)
    ? loadSelectionsConfig(selectionsPath)
    : undefined;

  const result = await runFillPipeline({
    inputPath: templatePath,
    outputPath,
    values,
    fields: metadata.fields,
    priorityFieldNames: metadata.priority_fields,
    cleanPatch,
    selectionsConfig,
    selectionBlankPlaceholderIsBlank: true,
    coerceBooleans: true,
    computeDisplayFields: (d) => computeDisplayFields(d, fieldNames),
    fixSmartQuotes: true,
    verify: (p) => verifyTemplateFill(p),
    postProcess: options.postProcess,
    confirmClauses: loadConfirmClauses(templateDir),
  });

  const warnings = [...result.warnings];
  if (unknownKeys.length > 0) {
    warnings.push(`unknown field(s) not in metadata: ${unknownKeys.join(', ')}`);
  }

  return {
    outputPath: result.outputPath,
    metadata,
    fieldsUsed: result.fieldsUsed,
    providedFieldsUsed: result.providedFieldsUsed,
    fillCommandCount: result.fillCommandCount,
    warnings,
  };
}
