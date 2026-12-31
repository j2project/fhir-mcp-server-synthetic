import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, expect, it } from 'vitest';

const folder = mkdtempSync(path.join(tmpdir(), 'fhir-mcp-ask-')),
  log = path.join(folder, 'calls.log');
afterAll(() => rmSync(folder, { recursive: true, force: true }));
const ask = (...args: string[]) =>
  spawnSync(process.execPath, [path.resolve(import.meta.dirname, '../ask.ts'), ...args], {
    env: { ...process.env, FHIR_MCP_LOG: log },
    encoding: 'utf8',
  });

it('the command in the README prints a first answer with its records, and leaves a log line', () => {
  const r = ask();
  expect(r.status).toBe(0);
  expect(r.stdout).toContain('Adeline Thorvale, born 1948, P-1001. Made up.');
  expect(r.stdout).toContain('[medicine-1001-1, medicine-1001-2]');
  expect(r.stdout).toContain('No kidney test was found.');
  expect(readFileSync(log, 'utf8').trim().split('\n')).toHaveLength(1);
});

it('and says what to do when the number is wrong', () => {
  const r = ask('P-9999');
  expect(r.status).toBe(1);
  expect(r.stdout).toContain('There is no patient with this number.');
});
