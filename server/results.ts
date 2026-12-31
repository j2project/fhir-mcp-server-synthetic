/** One test over time: which results count, which are left out and why, and what is missing from them. */
import type { NotUsed, Quote, Result, TestKey } from './answers.ts';
import { subjectOf } from './fhir.ts';
import type { Coded, Observation, Quantity } from './fhir.ts';
import { commentsOn } from './notes.ts';
import { dateOf, label, oneLine } from './plain.ts';
import type { Chart } from './store.ts';

const LOINC = 'http://loinc.org';
export const TESTS: Readonly<Record<TestKey, { name: string; codes: readonly string[] }>> = {
  a1c: { name: 'A1c, a three-month blood sugar average', codes: ['4548-4', '17856-6'] },
  blood_pressure: { name: 'Blood pressure', codes: ['85354-9'] },
  kidney: { name: 'Kidney function (eGFR)', codes: ['98979-8', '62238-1'] },
  potassium: { name: 'Potassium', codes: ['2823-3', '6298-4'] },
  thyroid: { name: 'Thyroid test (TSH)', codes: ['3016-3', '11580-8'] },
};

/** A code counts only together with its system. Two systems can use the same number for different things. */
const codeIn = (c: Coded, codes: readonly string[]) =>
  c.coding?.find((x) => x.system === LOINC && codes.includes(x.code))?.code;

const SIGN: ReadonlyMap<string, string> = new Map([
  ['<', 'under '],
  ['<=', 'at most '],
  ['>', 'over '],
  ['>=', 'at least '],
]);
/** A sign this doesn't know could change the result, so the value counts as unreadable. */
function amount(q: Quantity | undefined): string | null {
  const sign = q?.comparator === undefined ? '' : SIGN.get(q.comparator);
  return q?.value === undefined || sign === undefined ? null : `${sign}${q.value}`;
}

interface Value {
  value: string;
  unit: string | null;
  /** There is a unit in the record, and it can't be shown. */
  oddUnit: boolean;
}
const withUnit = (value: string, q: Quantity | undefined): Value => {
  const unit = label(q?.unit, '') || null;
  return { value, unit, oddUnit: unit === null && oneLine(q?.unit ?? '') !== '' };
};

function valueOf(o: Observation, test: TestKey): Value | null {
  if (test !== 'blood_pressure') {
    const value = amount(o.valueQuantity);
    return value === null ? null : withUnit(value, o.valueQuantity);
  }
  const part = (code: string) => o.component?.find((c) => codeIn(c.code, [code]))?.valueQuantity,
    [top, bottom] = [part('8480-6'), part('8462-4')],
    [a, b] = [amount(top), amount(bottom)];
  return a === null || b === null ? null : withUnit(`${a} over ${b}`, top);
}

function rangeOf(o: Observation): string | null {
  const [low, high] = [o.referenceRange?.[0]?.low?.value, o.referenceRange?.[0]?.high?.value];
  if (low === undefined) return high === undefined ? null : `up to ${high}`;
  return high === undefined ? `${low} or more` : `${low} to ${high}`;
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
  results: Result[];
  leftOut: NotUsed[];
  quotes: Quote[];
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
    else if (read === null) leave('It has no value to read');
    else {
      const [first, last] = date === null ? [from, from] : span(date);
      if (last < from || (to !== null && first > to)) {
        outside += 1;
        continue;
      }
      const time = /T(\d{2}:\d{2})/.exec(o.effectiveDateTime ?? '')?.[1] ?? null;
      const cautions = [
        ...(status === 'not final' ? ['This result isn’t final. It can still change.'] : []),
        ...(read.oddUnit
          ? ['The unit in the record is too long to be one, so it isn’t shown.']
          : read.unit === null
            ? ['The record has no unit.']
            : []),
        ...(date === null
          ? ['The record has no date. It may be from outside the dates you asked for.']
          : date.length < 10
            ? ['The record doesn’t give the day.']
            : []),
      ];
      const { value, unit } = read,
        row = { date, time, value, unit, status, lab_range: rangeOf(o), code, record: o.id };
      kept.push({ o, row: { ...row, cautions } });
    }
  }
  kept.sort(
    (a, b) =>
      moment(b.o.effectiveDateTime) - moment(a.o.effectiveDateTime) ||
      a.o.id.localeCompare(b.o.id, 'en', { numeric: true }),
  );
  return {
    results: kept.map((k) => k.row),
    leftOut,
    quotes: kept.flatMap((k) => commentsOn(k.o)),
    outside,
    searched: all.length,
  };
}
