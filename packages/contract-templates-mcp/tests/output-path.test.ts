import {
  existsSync,
  linkSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect } from 'vitest';
import { itAllure } from '../../../integration-tests/helpers/allure-test.js';
import { callTool, _resetModuleCache, _setModuleOverride } from '../src/core/tools.js';
import { _setStagingNameSource } from '../src/core/output-path.js';

const it = itAllure.epic('Platform & Distribution');

type Result = Awaited<ReturnType<typeof callTool>>;
type Renderer = (opts: { outputPath: string }) => Promise<Record<string, unknown>>;

const APAP_ID = 'openagreements-confidentiality-invention-assignment-agreement';

function errorCode(result: Result): unknown {
  return ((result.structuredContent ?? {}) as { error?: { code?: unknown } }).error?.code;
}

function outputPathOf(result: Result): string {
  return ((result.structuredContent as { data: { output_path: string } }).data).output_path;
}

const writeNew: Renderer = async (opts) => {
  writeFileSync(opts.outputPath, 'NEW');
  return {};
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mockModules(render: Renderer = writeNew): any {
  return {
    listTemplateItems: () => [],
    findTemplateDir: () => '/mock/dir',
    loadMetadata: () => ({ name: 'mock', fields: [], priority_fields: [] }),
    fillTemplate: render,
    categoryFromId: () => 'general',
    sourceName: () => null,
    mapFields: (f: unknown[]) => f,
    exportTemplateToApap: () => ({ uri: 'apap://mock', templateModel: { typeName: 'mock.Agreement' } }),
    fillApapAgreementToDocx: render,
  };
}

type Tool = 'fill_template' | 'create_apap_agreement_docx';
function call(tool: Tool, extra: Record<string, unknown>): Promise<Result> {
  return tool === 'fill_template'
    ? callTool('fill_template', { template: 'mock', ...extra })
    : callTool('create_apap_agreement_docx', {
      template_id: APAP_ID,
      agreement_data: { $class: 'mock.Agreement' },
      ...extra,
    });
}

describe('output_path hardening', () => {
  let base: string;
  let root: string;
  let outside: string;
  let privateTmp: string;
  const savedRoot = process.env.OPEN_AGREEMENTS_OUTPUT_ROOT;
  const TEMP_VARS = ['TMPDIR', 'TEMP', 'TMP'] as const;
  const savedTemp = Object.fromEntries(TEMP_VARS.map((k) => [k, process.env[k]]));

  beforeEach(() => {
    base = realpathSync.native(mkdtempSync(join(tmpdir(), 'oa-output-path-')));
    root = join(base, 'root');
    outside = join(base, 'outside');
    privateTmp = join(base, 'tmp');
    mkdirSync(root);
    mkdirSync(outside);
    mkdirSync(privateTmp);
    delete process.env.OPEN_AGREEMENTS_OUTPUT_ROOT;
    // Server-created temp dirs (render dirs and default outputs) land here and
    // are removed with `base`. TEMP/TMP redirect os.tmpdir() on Windows.
    for (const k of TEMP_VARS) process.env[k] = privateTmp;
    _setModuleOverride(mockModules());
  });

  afterEach(() => {
    if (savedRoot === undefined) delete process.env.OPEN_AGREEMENTS_OUTPUT_ROOT;
    else process.env.OPEN_AGREEMENTS_OUTPUT_ROOT = savedRoot;
    for (const k of TEMP_VARS) {
      if (savedTemp[k] === undefined) delete process.env[k];
      else process.env[k] = savedTemp[k];
    }
    _setStagingNameSource(null);
    _resetModuleCache();
    rmSync(base, { recursive: true, force: true });
  });

  const serverDirs = () => readdirSync(privateTmp).filter((name) => /^oa-.*-mcp/.test(name));

  for (const tool of ['fill_template', 'create_apap_agreement_docx'] as const) {
    describe(tool, () => {
      it(`${tool} writes a new file and leaves no temp dir behind`, async () => {
        const dest = join(outside, 'new.docx');
        const result = await call(tool, { output_path: dest });
        expect(result.isError).toBeUndefined();
        expect(outputPathOf(result)).toBe(dest);
        expect(readFileSync(dest, 'utf8')).toBe('NEW');
        expect(serverDirs()).toEqual([]);
      });

      it(`${tool} refuses to overwrite an existing file by default`, async () => {
        const dest = join(outside, 'existing.docx');
        writeFileSync(dest, 'OLD');
        const result = await call(tool, { output_path: dest });
        expect(result.isError).toBe(true);
        expect(errorCode(result)).toBe('OUTPUT_EXISTS');
        expect(readFileSync(dest, 'utf8')).toBe('OLD');
      });

      it(`${tool} overwrites with overwrite: true and leaves no staging file`, async () => {
        const dest = join(outside, 'existing.docx');
        writeFileSync(dest, 'OLD');
        const result = await call(tool, { output_path: dest, overwrite: true });
        expect(result.isError).toBeUndefined();
        expect(readFileSync(dest, 'utf8')).toBe('NEW');
        expect(readdirSync(outside)).toEqual(['existing.docx']);
      });

      it(`${tool} refuses when the file appears during rendering (placement is exclusive)`, async () => {
        const dest = join(outside, 'raced.docx');
        _setModuleOverride(mockModules(async (opts) => {
          writeFileSync(dest, 'RACER');
          writeFileSync(opts.outputPath, 'NEW');
          return {};
        }));
        const result = await call(tool, { output_path: dest });
        expect(errorCode(result)).toBe('OUTPUT_EXISTS');
        expect(readFileSync(dest, 'utf8')).toBe('RACER');
      });

      it(`${tool} rejects a directory destination even with overwrite`, async () => {
        const result = await call(tool, { output_path: outside, overwrite: true });
        expect(errorCode(result)).toBe('OUTPUT_EXISTS');
      });

      it(`${tool} rejects an output_path ending in a separator`, async () => {
        const result = await call(tool, { output_path: `${outside}/` });
        expect(errorCode(result)).toBe('OUTPUT_PATH_INVALID');
      });

      it(`${tool} rejects a missing parent directory`, async () => {
        const result = await call(tool, { output_path: join(outside, 'missing', 'x.docx') });
        expect(errorCode(result)).toBe('OUTPUT_PATH_INVALID');
      });

      it(`${tool} without a root refuses a dangling symlink and creates nothing at its target`, async () => {
        const link = join(outside, 'dangling.docx');
        const target = join(base, 'never.docx');
        symlinkSync(target, link);
        const result = await call(tool, { output_path: link });
        expect(errorCode(result)).toBe('OUTPUT_EXISTS');
        expect(readlinkSync(link)).toBe(target);
        expect(existsSync(target)).toBe(false);
      });

      it(`${tool} without a root replaces a symlink leaf rather than writing through it`, async () => {
        const target = join(base, 'target.docx');
        writeFileSync(target, 'OLD');
        const link = join(outside, 'leaf.docx');
        symlinkSync(target, link);
        const result = await call(tool, { output_path: link, overwrite: true });
        expect(result.isError).toBeUndefined();
        expect(readFileSync(target, 'utf8')).toBe('OLD');
        expect(lstatSync(link).isFile()).toBe(true);
        expect(readFileSync(link, 'utf8')).toBe('NEW');
      });

      it(`${tool} leaves other hard links untouched on overwrite`, async () => {
        const other = join(base, 'other.docx');
        writeFileSync(other, 'OLD');
        const dest = join(outside, 'hard.docx');
        linkSync(other, dest);
        const result = await call(tool, { output_path: dest, overwrite: true });
        expect(result.isError).toBeUndefined();
        expect(readFileSync(other, 'utf8')).toBe('OLD');
        expect(readFileSync(dest, 'utf8')).toBe('NEW');
      });

      it(`${tool} accepts a path inside OPEN_AGREEMENTS_OUTPUT_ROOT`, async () => {
        process.env.OPEN_AGREEMENTS_OUTPUT_ROOT = root;
        const dest = join(root, 'ok.docx');
        const result = await call(tool, { output_path: dest });
        expect(result.isError).toBeUndefined();
        expect(readFileSync(dest, 'utf8')).toBe('NEW');
      });

      it(`${tool} accepts a name starting with .. inside the root`, async () => {
        process.env.OPEN_AGREEMENTS_OUTPUT_ROOT = root;
        const result = await call(tool, { output_path: '..draft.docx' });
        expect(result.isError).toBeUndefined();
        expect(readFileSync(join(root, '..draft.docx'), 'utf8')).toBe('NEW');
      });

      it(`${tool} resolves a relative path against the output root`, async () => {
        process.env.OPEN_AGREEMENTS_OUTPUT_ROOT = root;
        mkdirSync(join(root, 'sub'));
        const result = await call(tool, { output_path: 'sub/rel.docx' });
        expect(result.isError).toBeUndefined();
        expect(outputPathOf(result)).toBe(join(root, 'sub', 'rel.docx'));
        expect(existsSync(join(root, 'sub', 'rel.docx'))).toBe(true);
      });

      it(`${tool} rejects an absolute path outside the root`, async () => {
        process.env.OPEN_AGREEMENTS_OUTPUT_ROOT = root;
        const dest = join(outside, 'escape.docx');
        const result = await call(tool, { output_path: dest });
        expect(errorCode(result)).toBe('OUTPUT_PATH_NOT_ALLOWED');
        expect(existsSync(dest)).toBe(false);
      });

      it(`${tool} rejects a ../ escape`, async () => {
        process.env.OPEN_AGREEMENTS_OUTPUT_ROOT = root;
        const result = await call(tool, { output_path: '../outside/escape.docx' });
        expect(errorCode(result)).toBe('OUTPUT_PATH_NOT_ALLOWED');
        expect(existsSync(join(outside, 'escape.docx'))).toBe(false);
      });

      it(`${tool} rejects a symlinked parent directory pointing outside`, async () => {
        process.env.OPEN_AGREEMENTS_OUTPUT_ROOT = root;
        symlinkSync(outside, join(root, 'link'));
        const result = await call(tool, { output_path: 'link/escape.docx' });
        expect(errorCode(result)).toBe('OUTPUT_PATH_NOT_ALLOWED');
        expect(existsSync(join(outside, 'escape.docx'))).toBe(false);
      });

      it(`${tool} uses the kernel's view of symlink targets containing .. (regression)`, async () => {
        // root/b -> outside/x/y ; root/a -> "b/.." . The kernel resolves a to
        // outside/x; a lexical resolver would say root.
        process.env.OPEN_AGREEMENTS_OUTPUT_ROOT = root;
        mkdirSync(join(outside, 'x', 'y'), { recursive: true });
        symlinkSync(join(outside, 'x', 'y'), join(root, 'b'));
        symlinkSync('b/..', join(root, 'a'));
        const result = await call(tool, { output_path: 'a/new.docx' });
        expect(errorCode(result)).toBe('OUTPUT_PATH_NOT_ALLOWED');
        expect(existsSync(join(outside, 'x', 'new.docx'))).toBe(false);
        expect(existsSync(join(root, 'new.docx'))).toBe(false);
      });

      it(`${tool} with a root replaces a leaf symlink pointing outside without touching its target`, async () => {
        process.env.OPEN_AGREEMENTS_OUTPUT_ROOT = root;
        const target = join(outside, 'target.docx');
        writeFileSync(target, 'OLD');
        symlinkSync(target, join(root, 'leaf.docx'));
        const result = await call(tool, { output_path: 'leaf.docx', overwrite: true });
        expect(result.isError).toBeUndefined();
        expect(readFileSync(target, 'utf8')).toBe('OLD');
        expect(lstatSync(join(root, 'leaf.docx')).isFile()).toBe(true);
      });

      it(`${tool} with a root refuses a leaf symlink without overwrite`, async () => {
        process.env.OPEN_AGREEMENTS_OUTPUT_ROOT = root;
        symlinkSync(join(outside, 'missing.docx'), join(root, 'dangling.docx'));
        const result = await call(tool, { output_path: 'dangling.docx' });
        expect(errorCode(result)).toBe('OUTPUT_EXISTS');
        expect(existsSync(join(outside, 'missing.docx'))).toBe(false);
      });

      it(`${tool} returns OUTPUT_ROOT_INVALID when the root does not exist`, async () => {
        process.env.OPEN_AGREEMENTS_OUTPUT_ROOT = join(base, 'nope');
        const result = await call(tool, { output_path: 'x.docx' });
        expect(errorCode(result)).toBe('OUTPUT_ROOT_INVALID');
      });

      it(`${tool} returns OUTPUT_ROOT_INVALID when the root is a file`, async () => {
        const file = join(base, 'file');
        writeFileSync(file, '');
        process.env.OPEN_AGREEMENTS_OUTPUT_ROOT = file;
        const result = await call(tool, { output_path: 'x.docx' });
        expect(errorCode(result)).toBe('OUTPUT_ROOT_INVALID');
      });

      it(`${tool} returns an existing server-chosen file when output_path is omitted`, async () => {
        process.env.OPEN_AGREEMENTS_OUTPUT_ROOT = root;
        const result = await call(tool, {});
        expect(result.isError).toBeUndefined();
        const out = outputPathOf(result);
        expect(out.startsWith(privateTmp)).toBe(true);
        expect(readFileSync(out, 'utf8')).toBe('NEW');
      });

      it(`${tool} retries when the staging name is already taken and leaves that entry alone`, async () => {
        const names = ['aaaaaaaaaaaaaaaa', 'bbbbbbbbbbbbbbbb'];
        _setStagingNameSource(() => names.shift() ?? 'cccccccccccccccc');
        const occupied = join(outside, '.oa-aaaaaaaaaaaaaaaa.tmp');
        writeFileSync(occupied, 'NOT OURS');
        const dest = join(outside, 'existing.docx');
        writeFileSync(dest, 'OLD');
        const result = await call(tool, { output_path: dest, overwrite: true });
        expect(result.isError).toBeUndefined();
        expect(readFileSync(dest, 'utf8')).toBe('NEW');
        expect(readFileSync(occupied, 'utf8')).toBe('NOT OURS');
        expect(readdirSync(outside).sort()).toEqual(['.oa-aaaaaaaaaaaaaaaa.tmp', 'existing.docx']);
      });

      it(`${tool} overwrites a destination with a very long basename`, async () => {
        const name = `${'n'.repeat(230)}.docx`;
        const dest = join(outside, name);
        try {
          writeFileSync(dest, 'OLD');
        } catch {
          return; // filesystem name limit below 235 bytes: nothing to test here
        }
        const result = await call(tool, { output_path: dest, overwrite: true });
        expect(result.isError).toBeUndefined();
        expect(readFileSync(dest, 'utf8')).toBe('NEW');
      });

      it(`${tool} replaces a symlink-to-directory leaf without touching the directory`, async () => {
        const targetDir = join(base, 'target-dir');
        mkdirSync(targetDir);
        writeFileSync(join(targetDir, 'keep.txt'), 'KEEP');
        const link = join(outside, 'dirlink.docx');
        symlinkSync(targetDir, link);
        const result = await call(tool, { output_path: link, overwrite: true });
        // POSIX replaces the link; some systems refuse. Either way the directory survives.
        if (result.isError) expect(lstatSync(link).isSymbolicLink()).toBe(true);
        else expect(lstatSync(link).isFile()).toBe(true);
        expect(readFileSync(join(targetDir, 'keep.txt'), 'utf8')).toBe('KEEP');
      });

      it(`${tool} reports a directory created at the destination during render, leaving no staging file`, async () => {
        const dest = join(outside, 'becomes-dir.docx');
        _setModuleOverride(mockModules(async (opts) => {
          mkdirSync(dest);
          writeFileSync(opts.outputPath, 'NEW');
          return {};
        }));
        const result = await call(tool, { output_path: dest, overwrite: true });
        expect(result.isError).toBe(true);
        expect(['OUTPUT_EXISTS', 'OUTPUT_PLACEMENT_FAILED']).toContain(errorCode(result));
        expect(lstatSync(dest).isDirectory()).toBe(true);
        expect(readdirSync(outside)).toEqual(['becomes-dir.docx']);
      });

      it(`${tool} removes its temp dirs when rendering fails without output_path`, async () => {
        _setModuleOverride(mockModules(async (opts) => {
          writeFileSync(opts.outputPath, 'PARTIAL');
          throw new Error('engine failure');
        }));
        const result = await call(tool, {});
        expect(result.isError).toBe(true);
        expect(serverDirs()).toEqual([]);
      });
    });
  }

  it('fill_template removes the default output when building the response fails', async () => {
    // A BigInt warning makes JSON serialisation of the response throw after placement.
    _setModuleOverride(mockModules(async (opts) => {
      writeFileSync(opts.outputPath, 'NEW');
      return { warnings: [1n] };
    }));
    const result = await call('fill_template', {});
    expect(result.isError).toBe(true);
    expect(readdirSync(privateTmp)).toEqual([]);
  });

  it('create_apap_agreement_docx removes the default output when building the response fails', async () => {
    const result = await callTool('create_apap_agreement_docx', {
      template_id: APAP_ID,
      agreement_data: { $class: 'mock.Agreement', $identifier: 1n },
    });
    expect(result.isError).toBe(true);
    expect(readdirSync(privateTmp)).toEqual([]);
  });

  it('fill_template leaves nothing at the destination when the fill fails', async () => {
    _setModuleOverride(mockModules(async (opts) => {
      writeFileSync(opts.outputPath, 'PARTIAL');
      throw new Error('engine failure');
    }));
    const dest = join(outside, 'failed.docx');
    const result = await call('fill_template', { output_path: dest });
    expect(errorCode(result)).toBe('FILL_FAILED');
    expect(existsSync(dest)).toBe(false);
  });

  it('fill_template removes the default output dir when placement fails', async () => {
    // Renderer reports success but produces no file, so placement fails.
    _setModuleOverride(mockModules(async () => ({})));
    const result = await call('fill_template', { return_mode: 'local_path' });
    expect(errorCode(result)).toBe('FILL_FAILED');
    expect(serverDirs()).toEqual([]);
  });

  it('fill_template inline mode fails before touching an existing destination', async () => {
    const dest = join(outside, 'keep.docx');
    writeFileSync(dest, 'OLD');
    _setModuleOverride(mockModules(async () => ({})));
    const result = await call('fill_template', { output_path: dest, overwrite: true, return_mode: 'inline_base64' });
    expect(errorCode(result)).toBe('FILL_FAILED');
    expect(readFileSync(dest, 'utf8')).toBe('OLD');
  });

  it('fill_template CLI fallback places a real DOCX at a caller-supplied path', async () => {
    _setModuleOverride(null);
    const dest = join(outside, 'cli.docx');
    const result = await callTool('fill_template', {
      template: 'common-paper-mutual-nda',
      values: { purpose: 'CLI fallback output path' },
      output_path: dest,
    });
    expect(result.isError).toBeUndefined();
    expect(outputPathOf(result)).toBe(dest);
    expect(readFileSync(dest).subarray(0, 2).toString('latin1')).toBe('PK');

    const again = await callTool('fill_template', {
      template: 'common-paper-mutual-nda',
      values: { purpose: 'CLI fallback output path' },
      output_path: dest,
    });
    expect(errorCode(again)).toBe('OUTPUT_EXISTS');
  }, 120_000);
});
