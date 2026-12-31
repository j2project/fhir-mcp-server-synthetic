/** One test over time: which results count, which are left out and why, and what is missing from them. */
import type { NotUsed, Quote, Result, TestKey } from './answers.ts';
import { subjectOf } from './fhir.ts';
import type { ChartRecord, Coded, Observation, Quantity } from './fhir.ts';
import { commentsOn } from './notes.ts';
import { dateOf, label, oneLine } from './plain.ts';
import type { Chart } from './store.ts';

export const LOINC = 'http://loinc.org';
const UCUM = 'http://unitsofmeasure.org';
interface Test {
  name: string;
  /** One of them, in the middle of a sentence. */
  one: string;
  codes: readonly string[];
}
export const TESTS: Readonly<Record<TestKey, Test>> = {
  a1c: {
    name: 'A1c, a three-month blood sugar average',
    one: 'an A1c',
    codes: ['4548-4', '17856-6'],
  },
  blood_pressure: { name: 'Blood pressure', one: 'a blood pressure', codes: ['85354-9'] },
  kidney: { name: 'Kidney function (eGFR)', one: 'a kidney test', codes: ['98979-8', '62238-1'] },
  potassium: { name: 'Potassium', one: 'a potassium test', codes: ['2823-3', '6298-4'] },
  thyroid: {
    name: 'Thyroid test (TSH)',
    one: 'a thyroid test (TSH)',
    codes: ['3016-3', '11580-8'],
  },
};

/** A code counts only together with its system. Two systems can use the same number for different things. */
const codeIn = (c: Coded, codes: readonly string[]) =>
  c.coding?.find((x) => x.system === LOINC && codes.includes(x.code))?.code;

export const isAbout = (r: ChartRecord, test: TestKey) =>
  r.resourceType === 'Observation' && codeIn(r.code, TESTS[test].codes) !== undefined;

/** "Over" would read badly in a blood pressure: "over 160 over 90". */
const SIGN: Readonly<Record<NonNullable<Quantity['comparator']>, string>> = {
  '<': 'less than ',
  '<=': 'at most ',
  '>': 'more than ',
  '>=': 'at least ',
};
const amount = (q: Quantity | undefined): string | null =>
  q?.value === undefined ? null : `${q.comparator ? SIGN[q.comparator] : ''}${q.value}`;

/** FHIR also allows a unit that is only there as a code. Empty when there is none at all. */
const unitOf = (q: Quantity | undefined) =>
  oneLine(q?.unit ?? '') || (q?.system === UCUM ? oneLine(q.code ?? '') : '');
/** "mm[Hg]" and "mmHg" are two ways to write one unit. */
const plainUnit = (unit: string) => unit.toLowerCase().replace(/[[\]{}\s]/g, '');
const sameUnit = (a: string, b: string) => plainUnit(a) === plainUnit(b);

interface Value {
  value: string;
  unit: string | null;
  /** There is a unit in the record, and it can't be shown. */
  oddUnit: boolean;
}
const withUnit = (value: string, q: Quantity | undefined): Value => {
  const unit = label(unitOf(q), '') || null;
  return { value, unit, oddUnit: unit === null && unitOf(q) !== '' };
};
const NO_VALUE = { why: 'It has no value to read' };

/** The top and the bottom number of a blood pressure, by their codes. */
function partsOf(o: Observation) {
  const part = (code: string) => o.component?.find((c) => codeIn(c.code, [code]))?.valueQuantity;
  return [part('8480-6'), part('8462-4')] as const;
}
function valueOf(o: Observation, test: TestKey): Value | { why: string } {
  if (test !== 'blood_pressure') {
    const value = amount(o.valueQuantity);
    return value === null ? NO_VALUE : withUnit(value, o.valueQuantity);
  }
  const [top, bottom] = partsOf(o),
    [a, b] = [amount(top), amount(bottom)];
  if (a === null || b === null) return NO_VALUE;
  return sameUnit(unitOf(top), unitOf(bottom))
    ? withUnit(`${a} over ${b}`, top)
    : { why: 'Its two numbers don’t have the same unit' };
}

export const SEVERAL_RANGES = 'The lab gave more than one range, so none is shown.';
/** With more than one, the record says in words which is for whom, and this server doesn't read those words. */
export const hasSeveralRanges = (r: ChartRecord | undefined) =>
  r?.resourceType === 'Observation' && (r.referenceRange ?? []).length > 1;

/** The lab's own range, and why there is none to show although the record has one. */
function rangeOf(o: Observation): { text: string | null; why: string | null } {
  const [range] = o.referenceRange ?? [],
    ends = [range?.low, range?.high].filter((q) => q?.value !== undefined);
  if (ends.length === 0) return { text: null, why: null };
  const unit = unitOf(o.valueQuantity ?? partsOf(o)[0]);
  if (hasSeveralRanges(o)) return { text: null, why: SEVERAL_RANGES };
  // Without a unit of its own, a range is taken to be in the unit of the value.
  if (ends.some((q) => unitOf(q) !== '' && !sameUnit(unitOf(q), unit)))
    return {
      text: null,
      why:
        unit === ''
          ? 'The value has no unit and the lab’s range has one, so the range isn’t shown.'
          : 'The lab’s range is in another unit than the value, so it isn’t shown.',
    };
  const [low, high] = [range?.low?.value, range?.high?.value];
  if (low === undefined) return { text: `up to ${high}`, why: null };
  return { text: high === undefined ? `${low} or more` : `${low} to ${high}`, why: null };
}

const STATUS: ReadonlyMap<string, Result['status']> = new Map([
  ['final', 'final'],
  ['amended', 'corrected'],
  ['corrected', 'corrected'],
  ['preliminary', 'not final'],
]);

/** Dates with only a year or a month cover all the days in it. */
const span = (d: string): [string, string] => [
  `${d}${'-01-01'.slice(d.length - 4)}`,
  `${d}${'-12-31'.slice(d.length - 4)}`,
];
/** The moment, so that two clinics in different time zones sort right. A result without a date goes last. */
const moment = (iso: string | undefined) =>
  dateOf(iso) === null ? -Infinity : Date.parse(iso ?? '');

export interface Reading {
  results: { row: Result; comments: readonly Quote[] }[];
  leftOut: NotUsed[];
  outside: number;
  /** Every result and measurement in the chart, so "not found" can say how far the search went. */
  searched: number;
}

export function readResults(chart: Chart, test: TestKey, from: string, to: string | null): Reading {
  const { name, codes } = TESTS[test],
    all = chart.records.filter((r) => r.resourceType === 'Observation'),
    kept: { o: Observation; row: Result }[] = [],
    leftOut: NotUsed[] = [];
  let outside = 0;
  for (const o of all) {
    const code = codeIn(o.code, codes);
    if (code === undefined) continue;
    const leave = (why: string) => leftOut.push({ record: o.id, title: name, why });
    const status = STATUS.get(o.status),
      read = valueOf(o, test),
      date = dateOf(o.effectiveDateTime);
    if (subjectOf(o) !== chart.reference) leave('It isn’t filed under this patient');
    else if (o.status === 'entered-in-error') leave('The clinic marked it as a mistake');
    else if (status === undefined) leave('The result was never finished');
    else if ('why' in read) leave(read.why);
    else {
      const [first, last] = date === null ? [from, from] : span(date);
      if (last < from || (to !== null && first > to)) {
        outside += 1;
        continue;
      }
      const time = /T(\d{2}:\d{2})/.exec(o.effectiveDateTime ?? '')?.[1] ?? null,
        range = rangeOf(o);
      const cautions = [
        ...(status === 'not final' ? ['This result isn’t final. It can still change.'] : []),
        ...(read.oddUnit
          ? ['The unit in the record is too long to be one, so it isn’t shown.']
          : read.unit === null
            ? ['The record has no unit.']
            : []),
        ...(range.why === null ? [] : [range.why]),
        ...(date === null
          ? ['The record has no date. It may be from outside the dates you asked for.']
          : date.length < 10
            ? ['The record doesn’t give the day.']
            : []),
      ];
      const { value, unit } = read,
        row = { date, time, value, unit, status, lab_range: range.text, code, record: o.id };
      kept.push({ o, row: { ...row, cautions } });
    }
  }
  kept.sort(
    (a, b) =>
      moment(b.o.effectiveDateTime) - moment(a.o.effectiveDateTime) ||
      a.o.id.localeCompare(b.o.id, 'en', { numeric: true }),
  );
  return {
    results: kept.map((k) => ({ row: k.row, comments: commentsOn(k.o) })),
    leftOut,
    outside,
    searched: all.length,
  };
}
