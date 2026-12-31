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

it('leaves out no warning: gaps, cautions, where it looked and what wasn’t used', () => {
  const half = ask('P-1005').stdout;
  expect(half).toContain('Potassium was 4.1 (unit not recorded) on November 19, 2026.');
  expect(half).toContain(
    '! Looked through 5 of 9 records from this clinic. Notes weren’t searched.',
  );
  expect(half).toMatch(
    /Records that weren’t used\n[^]*Peanut\. The clinic ruled this out\.\s+\[allergy-1005-1\]/,
  );
  expect(ask('P-1006').stdout).toMatch(/“First visit[^\n]*\n\s+! This note isn’t finished yet\./);
  expect(ask('P-1001').stdout).toContain('! For a person: Ask which metformin dose is right.');
  // 25 blood pressures, and only the newest stands in a sentence. A cut list says so.
  expect(ask('P-1004').stdout).toMatch(/20 of \d+ are shown\./);
});

it('says in plain sentences when the server can’t start', () => {
  const r = spawnSync(process.execPath, [path.resolve(import.meta.dirname, '../ask.ts')], {
    env: { ...process.env, FHIR_MCP_LOG: path.join(folder, 'no', 'calls.log') },
    encoding: 'utf8',
  });
  expect(r.status).toBe(1);
  expect(r.stderr).toMatch(/^The log can’t be written at [^\n]+\n$/);
  expect(r.stdout).toBe('The server didn’t start, so there is no answer. The reason is above.\n');
});

it('and says what to do when the number is wrong', () => {
  const r = ask('P-9999');
  expect(r.status).toBe(1);
  expect(r.stdout).toContain('There is no patient with this number.');
});
