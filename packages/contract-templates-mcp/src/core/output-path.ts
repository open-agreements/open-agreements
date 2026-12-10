import { randomBytes } from 'node:crypto';
import { constants, copyFileSync, lstatSync, realpathSync, renameSync, rmSync, statSync } from 'node:fs';
import { basename, dirname, join, resolve, sep } from 'node:path';

/**
 * Output-path policy for tools that write a DOCX to a caller-supplied path.
 *
 * - The destination is always `join(canonicalParent, basename)`, where the
 *   parent is canonicalised by the kernel (`realpathSync.native`). Checks and
 *   writes use that same path.
 * - Anything already at the destination (file, symlink, dangling symlink)
 *   counts as existing; nothing is written through it. Without `overwrite`
 *   the call fails; with `overwrite` the entry is replaced by a rename.
 * - Optional containment: when OPEN_AGREEMENTS_OUTPUT_ROOT is set, the
 *   canonical parent must be the root or inside it.
 */

export const OUTPUT_ROOT_ENV = 'OPEN_AGREEMENTS_OUTPUT_ROOT';

export type OutputPathErrorCode =
  | 'OUTPUT_EXISTS'
  | 'OUTPUT_PATH_INVALID'
  | 'OUTPUT_ROOT_INVALID'
  | 'OUTPUT_PATH_NOT_ALLOWED'
  | 'OUTPUT_PLACEMENT_FAILED';

const STAGING_ATTEMPTS = 5;
const defaultStagingName = (): string => randomBytes(8).toString('hex');
let stagingNameSource: () => string = defaultStagingName;

/** Test hook: override the random part of staging file names (null restores the default). */
export function _setStagingNameSource(source: (() => string) | null): void {
  stagingNameSource = source ?? defaultStagingName;
}

export class OutputPathError extends Error {
  constructor(readonly code: OutputPathErrorCode, message: string) {
    super(message);
    this.name = 'OutputPathError';
  }
}

function errnoCode(error: unknown): string | undefined {
  return (error as NodeJS.ErrnoException | undefined)?.code;
}

/** Returns the kernel-canonical path of the configured output root, or null when unset/empty. */
export function getOutputRoot(env: NodeJS.ProcessEnv = process.env): string | null {
  const raw = env[OUTPUT_ROOT_ENV];
  if (raw === undefined || raw.trim() === '') return null;
  let real: string;
  try {
    real = realpathSync.native(resolve(raw));
  } catch {
    throw new OutputPathError('OUTPUT_ROOT_INVALID', `${OUTPUT_ROOT_ENV} does not exist: ${raw}`);
  }
  if (!statSync(real).isDirectory()) {
    throw new OutputPathError('OUTPUT_ROOT_INVALID', `${OUTPUT_ROOT_ENV} is not a directory: ${raw}`);
  }
  return real;
}

/** Exact containment on two canonical paths; no case folding, no `..` heuristics. */
export function isInsideRoot(root: string, candidate: string): boolean {
  const rootWithSep = root.endsWith(sep) ? root : root + sep;
  return candidate === root || candidate.startsWith(rootWithSep);
}

function existsMessage(outputPath: string): string {
  return `output_path already exists: ${outputPath}. Choose a different output_path, or pass overwrite: true if you intend to replace this file.`;
}

/**
 * Resolve a caller-supplied output path to its canonical destination and apply
 * the checks that can be made before rendering. The authoritative
 * no-overwrite check happens again at placement (see placeOutput).
 */
export function resolveOutputPath(
  outputPath: string,
  options: { overwrite?: boolean; env?: NodeJS.ProcessEnv } = {},
): string {
  if (outputPath.endsWith('/') || outputPath.endsWith(sep)) {
    throw new OutputPathError('OUTPUT_PATH_INVALID', `output_path must name a file: ${outputPath}`);
  }
  const root = getOutputRoot(options.env);
  const requested = root ? resolve(root, outputPath) : resolve(outputPath);

  let canonicalParent: string;
  try {
    canonicalParent = realpathSync.native(dirname(requested));
  } catch {
    throw new OutputPathError(
      'OUTPUT_PATH_INVALID',
      `The parent directory of output_path does not exist: ${outputPath}`,
    );
  }
  if (!statSync(canonicalParent).isDirectory()) {
    throw new OutputPathError('OUTPUT_PATH_INVALID', `The parent of output_path is not a directory: ${outputPath}`);
  }
  if (root && !isInsideRoot(root, canonicalParent)) {
    throw new OutputPathError(
      'OUTPUT_PATH_NOT_ALLOWED',
      `output_path must be inside ${OUTPUT_ROOT_ENV} (${root}): ${outputPath}`,
    );
  }

  const dest = join(canonicalParent, basename(requested));
  let existing: ReturnType<typeof lstatSync> | undefined;
  try {
    existing = lstatSync(dest);
  } catch (error) {
    if (errnoCode(error) !== 'ENOENT') throw error;
    existing = undefined;
  }
  if (existing?.isDirectory()) {
    throw new OutputPathError('OUTPUT_EXISTS', `output_path is a directory: ${outputPath}`);
  }
  if (existing && !options.overwrite) {
    throw new OutputPathError('OUTPUT_EXISTS', existsMessage(outputPath));
  }
  return dest;
}

/**
 * Place a rendered file at a destination returned by resolveOutputPath.
 * - overwrite false: exclusive copy (fails if the name now exists, even as a symlink).
 * - overwrite true: exclusive copy to a staging file in the same directory,
 *   then rename onto the destination, which replaces the entry rather than
 *   writing through a symlink or hard link.
 */
export function placeOutput(renderedPath: string, dest: string, overwrite: boolean): void {
  if (!overwrite) {
    try {
      copyFileSync(renderedPath, dest, constants.COPYFILE_EXCL);
    } catch (error) {
      const code = errnoCode(error);
      if (code === 'EEXIST') throw new OutputPathError('OUTPUT_EXISTS', existsMessage(dest));
      if (code === 'EISDIR') throw new OutputPathError('OUTPUT_EXISTS', `output_path is a directory: ${dest}`);
      throw error;
    }
    return;
  }

  const dir = dirname(dest);
  let staging: string | undefined;
  for (let attempt = 0; attempt < STAGING_ATTEMPTS && !staging; attempt++) {
    const candidate = join(dir, `.oa-${stagingNameSource()}.tmp`);
    try {
      copyFileSync(renderedPath, candidate, constants.COPYFILE_EXCL);
      staging = candidate; // created by this call; ours to remove
    } catch (error) {
      if (errnoCode(error) === 'EEXIST') continue; // someone else's entry: leave it alone
      throw error;
    }
  }
  if (!staging) {
    throw new OutputPathError(
      'OUTPUT_PLACEMENT_FAILED',
      `Could not create a staging file next to output_path after ${STAGING_ATTEMPTS} attempts: ${dest}`,
    );
  }

  try {
    renameSync(staging, dest);
  } catch (error) {
    try {
      rmSync(staging, { force: true });
    } catch {
      // best-effort cleanup of our own staging file
    }
    const code = errnoCode(error);
    if (code === 'EISDIR' || code === 'ENOTEMPTY' || code === 'EEXIST' || code === 'ENOTDIR') {
      throw new OutputPathError(
        'OUTPUT_EXISTS',
        `output_path is now a directory and was left unchanged: ${dest}`,
      );
    }
    throw new OutputPathError(
      'OUTPUT_PLACEMENT_FAILED',
      `The operating system refused to replace output_path (${code ?? 'unknown error'}); the existing entry was left unchanged: ${dest}`,
    );
  }
}
