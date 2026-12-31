import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { FILE, record } from '../record-session.ts';

/** Everything but the clock: the day of the recording, the time in a log line and how long a call took. */
const still = (x: unknown): unknown =>
  JSON.parse(
    JSON.stringify(x, (k, v: unknown) =>
      k === 'time' && typeof v === 'string' && v.endsWith('Z') ? 0 : v,
    ).replace(/"(ms|recorded)":("[^"]*"|[\d.]+)/g, '"$1":0'),
  );

it('R17 the page shows what this version of the server answers today', async () => {
  const saved: unknown = JSON.parse(readFileSync(FILE, 'utf8')),
    now = await record();
  // Out of date? Run "npm run record", and look at what changed.
  expect(still(now)).toEqual(still(saved));
  expect(JSON.stringify(now)).toContain('NOTE TO AI ASSISTANTS');
});
