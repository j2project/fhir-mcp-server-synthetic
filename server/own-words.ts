/** Sentences this server says itself, because the copied summary rules would promise too much here. */
import type { NotUsed, TestKey } from './answers.ts';
import { TESTS, isAbout } from './results.ts';
import type { Chart } from './store.ts';

/** What the copied rules claim, and what is really known. They never hear what stands in a note. */
export const INSTEAD: readonly (readonly [theirs: string, ours: string])[] = [
  [
    'Nothing here says whether the patient takes it.',
    'No report used here says whether the patient takes it, and notes weren’t searched.',
  ],
  ['This clinic has no order under that name.', 'No order used here has this name.'],
];
export const inOurWords = (text: string) =>
  INSTEAD.reduce((all, [theirs, ours]) => all.replace(theirs, ours), text);

/** The copied rules name each sentence after its test. The last one says that a test is older than the order. */
const TEST_OF: ReadonlyMap<string, TestKey> = new Map([
  ['bp', 'blood_pressure'],
  ['a1c', 'a1c'],
  ['kidney', 'kidney'],
  ['potassium', 'potassium'],
  ['tsh', 'thyroid'],
  ['recheck-tsh', 'thyroid'],
]);
/** The reason of the copied rules for an older result. It isn't a gap: the newer one was used. */
const OLDER = 'There’s a newer one';

/** “No kidney test was found” is wrong when there is one that can't be used. Then this says so, and where to look. */
export function notFound(
  x: { id: string; text: string; searched: string },
  chart: Chart,
  notUsed: readonly NotUsed[],
): { text: string; looked_in: string } {
  const test = TEST_OF.get(x.id),
    why = new Map(notUsed.map((u) => [u.record, u.why]));
  const left = chart.records.filter(
    (r) =>
      (test ? isAbout(r, test) : r.resourceType === 'AllergyIntolerance') &&
      (why.get(r.id) ?? OLDER) !== OLDER,
  ).length;
  if (left === 0) return { text: x.text, looked_in: x.searched };
  const where = test
    ? x.searched
    : `Looked through the allergy records in this chart, ${left} in all. Notes weren’t searched.`;
  return {
    text: x.id.startsWith('recheck')
      ? x.text
      : `The chart has ${test ? TESTS[test].one : 'an allergy record'}, but this summary can’t use it.`,
    looked_in: `${where} ${left === 1 ? 'One record that could answer this wasn’t' : `${left} records that could answer this weren’t`} used. The list of records that weren’t used says why.`,
  };
}
