import { existsSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

/**
 * Template locations for the selection-contract tests.
 *
 * Unit tests read the frozen copies under FIXTURE_TEMPLATES_ROOT (same
 * `<segment>/<slug>/` layout as the live `templates/` folder), so live content
 * updates cannot break them. Only the live check
 * (`npm run check:selection-contract-live`) reads LIVE_TEMPLATES_ROOT.
 */
export const FIXTURE_TEMPLATES_ROOT = resolve(import.meta.dirname, '../../src/core/__fixtures__/selection-contract/templates');
export const LIVE_TEMPLATES_ROOT = resolve(import.meta.dirname, '../../templates');

function templateDir(root: string, segment: string, slug: string): string {
  const dir = join(root, segment, slug);
  if (!existsSync(join(dir, 'metadata.yaml'))) {
    throw new Error(`Template ${segment}/${slug} is missing under ${root} (no metadata.yaml at ${dir})`);
  }
  return dir;
}

/** Frozen copy of `templates/<segment>/<slug>`, for unit tests. */
export const fixtureTemplate = (segment: string, slug: string) => templateDir(FIXTURE_TEMPLATES_ROOT, segment, slug);


/** Slugs (template folders with a metadata.yaml) currently in `<root>/<segment>`, sorted. */
export function templateSlugs(root: string, segment: string): string[] {
  const dir = join(root, segment);
  if (!existsSync(dir)) throw new Error(`Template segment ${segment} is missing under ${root}`);
  return readdirSync(dir, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && existsSync(join(dir, entry.name, 'metadata.yaml')))
    .map(entry => entry.name)
    .sort();
}

export const COMMON_PAPER = 'common-paper-cc-by-4.0';
export const BONTERMS = 'bonterms-cc0-1.0';
