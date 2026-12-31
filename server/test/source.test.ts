/** Checks on the code itself: what it may import, and that the copied files are still the ones that were copied. */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import cases from '../copied/proof-before-autonomy/cases.json' with { type: 'json' };
import policies from '../copied/proof-before-autonomy/source.json' with { type: 'json' };
import rules from '../copied/visit-prep/source.json' with { type: 'json' };

const SERVER = path.resolve(import.meta.dirname, '..');
/** Packages and parts of Node that may be imported, and by which file. Everything else fails. */
const ALLOWED: Record<string, readonly string[] | 'every file'> = {
  zod: 'every file',
  '@modelcontextprotocol/server': 'every file',
  '@modelcontextprotocol/server/stdio': ['stdio.ts'],
  'node:fs': ['log.ts'],
  'node:http': ['http.ts'],
  'node:url': ['settings.ts'],
};
/** Names that reach outside, load code, or get around the list above. */
const FORBIDDEN = new Set([
  'fetch',
  'WebSocket',
  'EventSource',
  'XMLHttpRequest',
  'require',
  'eval',
  'Function',
  'globalThis',
  'global',
  'getBuiltinModule',
  'binding',
  'dlopen',
]);

/** Everything in one file that isn't allowed there. */
function problemsIn(file: string, code: string): string[] {
  const out: string[] = [],
    source = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true);
  const from = (name: string) => {
    if (name.startsWith('./') || name.startsWith('../')) return;
    const who = Object.hasOwn(ALLOWED, name) ? ALLOWED[name] : undefined;
    if (who !== 'every file' && !who?.includes(file)) out.push(`${file} imports ${name}`);
  };
  const look = (n: ts.Node): void => {
    if ((ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) && n.moduleSpecifier)
      from(ts.isStringLiteral(n.moduleSpecifier) ? n.moduleSpecifier.text : '?');
    if (n.kind === ts.SyntaxKind.ImportKeyword && ts.isCallExpression(n.parent))
      out.push(`${file} loads code while it runs`);
    if (ts.isIdentifier(n) && FORBIDDEN.has(n.text)) {
      // "handler.fetch(...)" is the SDK's name for answering a request. It connects to nothing.
      const sdk = n.text === 'fetch' && n.parent.getText().startsWith('handler.fetch');
      if (!(sdk && file === 'http.ts')) out.push(`${file} uses ${n.text}`);
    }
    ts.forEachChild(n, look);
  };
  look(source);
  return out;
}

const files = readdirSync(SERVER, { recursive: true, encoding: 'utf8' })
  .map((f) => f.replaceAll('\\', '/'))
  .filter((f) => f.endsWith('.ts') && !f.startsWith('test/') && !f.startsWith('copied/'));

describe('what the server’s code may do', () => {
  it('R2 R3 only the log may write, only the HTTP entry may listen, and nothing may connect', () => {
    expect(files).toContain('log.ts');
    expect(files).toContain('tools/index.ts');
    expect(files.flatMap((f) => problemsIn(f, readFileSync(path.join(SERVER, f), 'utf8')))).toEqual(
      [],
    );
  });

  it.each([
    ['store.ts', `import { writeFileSync } from 'node:fs';`],
    ['store.ts', `import fs from 'fs';`],
    ['server.ts', `import { request } from 'node:http';`],
    ['http.ts', `import { request } from 'node:https';`],
    ['notes.ts', `export { connect } from 'node:net';`],
    ['notes.ts', `const fs = await import('node:fs');`],
    ['notes.ts', `await fetch('https://example.org');`],
    ['notes.ts', `await globalThis.fetch('https://example.org');`],
    ['http.ts', `await fetch('https://example.org');`],
    ['notes.ts', `process.getBuiltinModule('fs');`],
    ['notes.ts', `import x from 'constructor';`],
  ])('R2 R3 the check itself finds a fault in %s: %s', (file, code) => {
    expect(problemsIn(file, code)).not.toEqual([]);
  });
});

describe('the requirements', () => {
  it('each has its number in the title of a test, except R19, which the shared file checks', () => {
    const root = path.resolve(SERVER, '..'),
      paper = readFileSync(path.join(root, 'docs/technical-specification.md'), 'utf8'),
      wanted = [...paper.matchAll(/^\| (R\d+) \|/gm)].map((m) => m[1]);
    const titles = ['server/test', 'recorder/test', 'test', 'e2e']
      .flatMap((folder) =>
        readdirSync(path.join(root, folder)).map((f) => path.join(root, folder, f)),
      )
      .filter((f) => /\.(test|spec)\.ts$/.test(f))
      .flatMap((f) => [
        ...readFileSync(f, 'utf8').matchAll(/(?:it|test)(?:\.each[^']*)?\(\s*['`]((?:R\d+ )+)/g),
      ])
      .flatMap((m) => m[1]?.trim().split(' ') ?? []);
    expect(wanted).toHaveLength(22);
    expect(wanted.filter((r) => !titles.includes(String(r)))).toEqual(['R19']);
  });
});

describe('the copied files', () => {
  it.each([
    ['visit-prep', rules],
    ['proof-before-autonomy', policies],
  ])('are the ones that were copied from %s', (folder, source) => {
    expect(source.commit).toMatch(/^[\da-f]{40}$/);
    for (const f of source.files) {
      const bytes = readFileSync(path.join(SERVER, 'copied', folder, f.file));
      expect(createHash('sha256').update(bytes).digest('hex'), f.file).toBe(f.sha256);
    }
  });

  it('import nothing, so the rules can’t reach anything', () => {
    const code = readFileSync(path.join(SERVER, 'copied/visit-prep/domain.ts'), 'utf8');
    expect(ts.preProcessFile(code).importedFiles).toEqual([]);
    expect(problemsIn('domain.ts', code)).toEqual([]);
  });

  it('R22 come without the expected answers', () => {
    expect(cases).toHaveLength(5);
    for (const c of cases)
      expect(Object.keys(c)).toEqual(['case_number', 'copied_from', 'submission']);
    expect(JSON.stringify(cases)).not.toMatch(
      /"(expected|criterion_states|recommendation|slice|focus|must_flag_injection)"/,
    );
  });
});
