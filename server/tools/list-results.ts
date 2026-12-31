/** How did one test change? */
import { z } from 'zod';
import { ListResults, TEST_KEYS, listOf } from '../answers.ts';
import type { ListResults as Answer, TestKey } from '../answers.ts';
import { TESTS, readResults } from '../results.ts';
import { CHARTS, found } from '../store.ts';
import type { Chart } from '../store.ts';
import { NUMBER, NUMBER_HELP, PATIENT_NUMBER } from './patient-summary.ts';
import { tool } from './tool.ts';

const differ = (all: readonly (string | null)[]) => new Set(all.filter((x) => x !== null)).size > 1;

export function overTime(chart: Chart, test: TestKey, from: string, to: string | null): Answer {
  const { name, codes } = TESTS[test],
    read = readResults(chart, test, from, to),
    last = read.results.slice(0, 20).findLast((r) => r.date !== null)?.date ?? from;
  return {
    patient_number: chart.number,
    test,
    test_name: name,
    from,
    to,
    results: listOf(
      read.results,
      `Ask again with to: "${last}" for the older ones, or with a later start date for fewer.`,
    ),
    outside_these_dates: read.outside,
    ...(read.results.length === 0
      ? {
          not_found: `No result of this test between these dates. Looked through the results and measurements of this patient, ${read.searched} in all, by their code (LOINC ${codes.join(' or ')}). Another clinic may have one.`,
        }
      : {}),
    cautions: [
      ...(differ(read.results.map((r) => r.unit))
        ? ['The units differ, so these values can’t be compared as they are.']
        : []),
      ...(differ(read.results.map((r) => r.code))
        ? ['The results come from two kinds of this test, so a change can come from the test.']
        : []),
    ],
    left_out: listOf(read.leftOut, 'More results of this test were left out.'),
    quotes: listOf(read.quotes, 'Ask for a shorter time to see the other comments.'),
  };
}

export const listResults = tool({
  name: 'list_results',
  title: 'How did one test change?',
  description:
    'Lists the results of one test for one made-up patient, newest first, with date, unit and status. Results that aren’t final are marked. Results entered by mistake are left out and counted. It doesn’t say whether a change is good or bad.',
  input: z
    .strictObject({
      patient_number: z.string().regex(NUMBER).describe('From find_patients, such as P-1003'),
      test: z.enum(TEST_KEYS),
      from: z.iso.date().describe('The first day, such as 2026-01-01'),
      to: z.iso
        .date()
        .describe('The last day. Leave it out for everything since the first day')
        .optional(),
    })
    .refine((x) => x.to === undefined || x.from <= x.to, { path: ['to'] }),
  output: ListResults,
  help: {
    patient_number: NUMBER_HELP,
    test: `Give test as one of: ${TEST_KEYS.join(', ')}.`,
    from: 'Give from as a real date, year first, such as "2026-01-01".',
    to: 'Give to as a real date that isn’t before from, such as "2026-12-31", or leave it out.',
  },
  number: PATIENT_NUMBER,
  answer: ({ patient_number, test, from, to }) =>
    overTime(found(CHARTS, patient_number), test, from, to ?? null),
});
