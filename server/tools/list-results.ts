/** How did one test change? */
import { z } from 'zod';
import { ListResults, TEST_KEYS, listOf } from '../answers.ts';
import type { ListResults as Answer, TestKey } from '../answers.ts';
import { TESTS, readResults } from '../results.ts';
import { CHARTS, found } from '../store.ts';
import type { Chart } from '../store.ts';
import { NUMBER, NUMBER_HELP, PATIENT_NUMBER } from './patient-summary.ts';
import { SKIP, SKIP_HELP, tool } from './tool.ts';

const differ = (all: readonly (string | null)[]) => new Set(all.filter((x) => x !== null)).size > 1;

export function overTime(
  chart: Chart,
  test: TestKey,
  from: string,
  to: string | null,
  skip = 0,
): Answer {
  const { name, codes } = TESTS[test],
    read = readResults(chart, test, from, to),
    rows = read.results.map((r) => r.row),
    results = listOf(rows, skip),
    all = rows.length,
    left = read.leftOut.length;
  return {
    patient_number: chart.number,
    test,
    test_name: name,
    from,
    to,
    results,
    outside_these_dates: read.outside,
    ...(all === 0
      ? {
          not_found: [
            'No result of this test between these dates.',
            ...(left > 0
              ? [`${left === 1 ? 'One was' : `${left} were`} left out, and left_out says why.`]
              : []),
            `Looked through the results and measurements of this patient, ${read.searched} in all, by their code (LOINC ${codes.join(' or ')}). Notes and comments weren’t searched. Another clinic may have one.`,
          ].join(' '),
        }
      : {}),
    cautions: [
      ...(all > 0 && results.shown === 0
        ? [
            `There ${all === 1 ? 'is 1 result' : `are ${all} results`}, and skip passed over all. Use a smaller skip.`,
          ]
        : []),
      ...(differ(rows.map((r) => r.unit))
        ? ['The units differ, so these values can’t be compared as they are.']
        : []),
      ...(differ(rows.map((r) => r.code))
        ? ['The results come from two kinds of this test, so a change can come from the test.']
        : []),
    ],
    left_out: listOf(read.leftOut, skip),
    quotes: listOf(
      read.results.flatMap((r) => r.comments),
      skip,
    ),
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
      skip: SKIP,
    })
    .refine((x) => x.to === undefined || x.from <= x.to, { path: ['to'] }),
  output: ListResults,
  help: {
    patient_number: NUMBER_HELP,
    test: `Give test as one of: ${TEST_KEYS.join(', ')}.`,
    from: 'Give from as a real date, year first, such as "2026-01-01".',
    to: 'Give to as a real date that isn’t before from, such as "2026-12-31", or leave it out.',
    skip: SKIP_HELP,
  },
  number: PATIENT_NUMBER,
  answer: ({ patient_number, test, from, to, skip }) =>
    overTime(found(CHARTS, patient_number), test, from, to ?? null, skip),
});
