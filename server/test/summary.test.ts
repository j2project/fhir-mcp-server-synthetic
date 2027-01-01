/** What a summary says about units, signs, codes and gaps, whether the copied rules see to it or this server. */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { TEST_KEYS } from '../answers.ts';
import { INSTEAD } from '../own-words.ts';
import { CHARTS, found } from '../store.ts';
import { overTime } from '../tools/list-results.ts';
import { summarize } from '../tools/patient-summary.ts';
import { chartWith, ownWords, record } from './helpers.ts';

const LOINC = 'http://loinc.org',
  LOCAL = 'https://example.org/codes';
const coded = (code: string, system = LOINC) => ({ coding: [{ system, code }] });
const mmHg = { unit: 'mmHg', system: 'http://unitsofmeasure.org', code: 'mm[Hg]' };
const pressure = (top: object, bottom: object = top, more: object = {}, system = LOINC) =>
  record.lab('1', {
    code: { ...coded('85354-9'), text: 'Blood pressure' },
    valueQuantity: undefined,
    component: [
      { code: coded('8480-6', system), valueQuantity: { value: 16, ...top } },
      { code: coded('8462-4', system), valueQuantity: { value: 10, ...bottom } },
    ],
    ...more,
  });
const over = (c: ReturnType<typeof chartWith>, test: (typeof TEST_KEYS)[number]) =>
  overTime(c, test, '2026-01-01', null);

describe('the unit and the sign of a blood pressure', () => {
  const kPa = { unit: 'kPa', system: 'http://unitsofmeasure.org', code: 'kPa' };
  it.each([
    ['another unit', kPa, kPa, '16 over 10 kPa'],
    ['no unit', {}, {}, '16 over 10 (unit not recorded)'],
    ['a sign', { ...mmHg, comparator: '>' }, mmHg, 'more than 16 over 10 mmHg'],
  ])(
    'with %s is shown as the record has it, and never turned into mmHg',
    (_, top, bottom, says) => {
      const [x] = summarize(chartWith(pressure(top, bottom))).facts.rows;
      expect(x?.text).toContain(says.replace(' mmHg', ''));
      expect(x?.records[0]?.detail).toBe(`${says}, measured May 1, 2026`);
    },
  );

  it('R7 with two units it’s listed as not used, and isn’t called “not found”', () => {
    const s = summarize(chartWith(pressure(mmHg, kPa)));
    expect(ownWords(s)).not.toMatch(/16 over 10/);
    expect(s.records_not_used.rows).toEqual([
      {
        record: 'result-1',
        title: 'Blood pressure',
        why: 'Its two numbers don’t have the same unit',
      },
    ]);
    const [none] = s.not_found.rows.filter((x) => /blood pressure/i.test(x.text));
    expect(none?.text).toBe('The chart has a blood pressure, but this summary can’t use it.');
    expect(none?.looked_in).toContain('The list of records that weren’t used says why.');
  });

  it('in mmHg is a fact, also when only the code of the unit is there', () => {
    for (const q of [mmHg, { unit: 'mm[Hg]' }, { system: mmHg.system, code: mmHg.code }]) {
      const s = summarize(chartWith(pressure(q)));
      expect(s.facts.rows[0]?.records[0]?.detail).toBe('16 over 10 mmHg, measured May 1, 2026');
      expect(s.records_not_used.total).toBe(0);
    }
  });

  it('list_results keeps the unit and the sign, and leaves out two numbers with two units', () => {
    expect(over(chartWith(pressure(kPa)), 'blood_pressure').results.rows[0]).toMatchObject({
      value: '16 over 10',
      unit: 'kPa',
    });
    const sign = over(chartWith(pressure({ ...mmHg, comparator: '>' }, mmHg)), 'blood_pressure');
    expect(sign.results.rows[0]?.value).toBe('more than 16 over 10');
    const two = over(chartWith(pressure(mmHg, kPa)), 'blood_pressure');
    expect(two.results.total).toBe(0);
    expect(two.left_out.rows[0]?.why).toBe('Its two numbers don’t have the same unit');
  });
});

describe('codes and ranges', () => {
  it('a number from another list of codes isn’t a test this summary knows', () => {
    const local = record.lab('1', { code: { ...coded('2823-3', LOCAL), text: 'Potassium' } }),
      s = summarize(chartWith(local));
    expect(ownWords(s)).not.toContain('Potassium was');
    expect(s.records_not_used.rows).toEqual([
      {
        record: 'result-1',
        title: 'Potassium',
        why: 'It isn’t one of the tests this summary reads',
      },
    ]);
    expect(over(chartWith(local), 'potassium').results.total).toBe(0);
  });

  it('a second code from another list doesn’t make a result two results', () => {
    const both = {
        text: 'Hemoglobin A1c',
        coding: [...coded('4548-4').coding, ...coded('2823-3', LOCAL).coding],
      },
      s = summarize(
        chartWith(record.lab('1', { code: both, valueQuantity: { value: 6, unit: '%' } })),
      );
    expect(ownWords(s.facts)).toContain('A1c');
    expect(ownWords(s.facts)).not.toContain('Potassium');
  });

  it('the two numbers of a blood pressure are found by LOINC codes only', () => {
    const s = summarize(chartWith(pressure(mmHg, mmHg, {}, LOCAL)));
    expect(ownWords(s)).not.toContain('16 over 10');
    expect(s.records_not_used.rows[0]?.why).toBe('It has no value to read');
  });

  it('“none known” is read from a SNOMED CT code, and not from the same number elsewhere', () => {
    const none = (system: string) =>
      ownWords(
        summarize(
          chartWith(
            record.allergy('1', 'Peanut', {
              code: { ...coded('716186003', system), text: 'Peanut' },
            }),
          ),
        ),
      );
    expect(none('http://snomed.info/sct')).toContain('no known allergies');
    expect(none(LOCAL)).toContain('Allergy on file: peanut');
  });

  it('a range from the lab counts only in the unit of the value', () => {
    const lab = (value: object, ...ranges: object[]) =>
      chartWith(
        record.lab('1', { valueQuantity: { value: 4.1, ...value }, referenceRange: ranges }),
      );
    const mmol = { unit: 'mmol/L' },
      range = (unit: object) => ({ low: { value: 14, ...unit }, high: { value: 20, ...unit } });
    const cases: [
      ReturnType<typeof chartWith>,
      shown: string | null,
      inTheList: RegExp,
      inTheSummary: RegExp,
    ][] = [
      [lab(mmol, range(mmol)), '14 to 20', /^$/, /below the lab’s range of 14 to 20/],
      [lab(mmol, range({})), '14 to 20', /^$/, /below the lab’s range of 14 to 20/],
      [
        lab(mmol, range({ unit: 'mg/dL' })),
        null,
        /range is in another unit than the value/,
        /not compared with the lab’s range, which is in mg\/dL/,
      ],
      [
        lab({}, range(mmol)),
        null,
        /value has no unit and the lab’s range has one/,
        /4\.1 \(unit not recorded\)/,
      ],
      [lab(mmol, range(mmol), range(mmol)), null, /more than one range/, /more than one range/],
    ];
    for (const [c, shown, inTheList, inTheSummary] of cases) {
      const row = over(c, 'potassium').results.rows[0];
      expect(row?.lab_range).toBe(shown);
      expect(row?.cautions.join()).toMatch(inTheList);
      const words = ownWords(summarize(c).facts.rows);
      expect(words).toMatch(inTheSummary);
      expect(/(above|below|inside) the lab’s range/.test(words)).toBe(shown !== null);
    }
  });

  it('a unit that is only there as a code is shown, and isn’t called missing', () => {
    const c = chartWith(
      record.lab('1', {
        valueQuantity: { value: 4.1, system: 'http://unitsofmeasure.org', code: 'mmol/L' },
      }),
    );
    expect(summarize(c).facts.rows[0]?.text).toContain('was 4.1 mmol/L on');
    expect(over(c, 'potassium').results.rows[0]?.unit).toBe('mmol/L');
  });

  it('the status of an allergy counts only from the list FHIR has for it, or the record isn’t read', () => {
    const status = (kind: 'clinical' | 'verification', code: string, system?: string) => () =>
      chartWith(
        record.allergy('1', 'Peanut', {
          [`${kind}Status`]: coded(
            code,
            system ?? `http://terminology.hl7.org/CodeSystem/allergyintolerance-${kind}`,
          ),
        }),
      );
    expect(status('clinical', 'active')).not.toThrow();
    expect(status('clinical', 'active', LOCAL)).toThrow();
    expect(status('verification', 'refuted', LOCAL)).toThrow();
    expect(status('verification', 'nonsense')).toThrow();
    const ruledOut = summarize(status('verification', 'refuted')());
    expect(ownWords(ruledOut)).not.toContain('Allergy on file');
  });
});

describe('what was searched', () => {
  const FOLDER = path.resolve(import.meta.dirname, '../data/patients');
  /** The file itself, so that a mistake in the reader can't hide a wrong number. */
  const countIn = (number: string) =>
    (
      JSON.parse(readFileSync(path.join(FOLDER, `patient-${number.slice(2)}.json`), 'utf8')) as {
        entry: { resource: { resourceType: string } }[];
      }
    ).entry.filter((e) => e.resource.resourceType !== 'Patient').length;

  it.each([
    ['P-1001', '8 of 9 records', true],
    ['P-1002', 'all 7 records', false],
    // One result is a mistake, and there is one note.
    ['P-1003', '9 of 11 records', true],
    ['P-1004', '28 of 29 records', false],
    // A note, a diagnosis, an allergy that was ruled out and a result without a date.
    ['P-1005', '5 of 9 records', true],
    ['P-1006', '1 of 2 records', true],
  ])(
    'R7 for %s the search counts %s, as many as in the file, and says when notes are left out',
    (number, says, notes) => {
      const gaps = summarize(found(CHARTS, number)).not_found.rows.filter(
        (x) => !x.text.includes('allergy record, but'),
      );
      expect(gaps.length).toBeGreaterThan(0);
      for (const x of gaps) {
        expect(x.looked_in).toContain(`Looked through ${says} from this clinic.`);
        expect(x.looked_in.includes('Notes weren’t searched.')).toBe(notes);
      }
      expect(says).toContain(`${String(countIn(number))} records`);
    },
  );

  it('R7 an allergy record that wasn’t used is pointed to by a name that exists', () => {
    const s = summarize(found(CHARTS, 'P-1005')),
      [x] = s.not_found.rows.filter((n) => n.text.includes('allergy'));
    expect(x?.text).toBe('The chart has an allergy record, but this summary can’t use it.');
    expect(x?.looked_in).toBe(
      'Looked through the allergy records in this chart, 1 in all. Notes weren’t searched. One record that could answer this wasn’t used. The list of records that weren’t used says why.',
    );
    expect(s.records_not_used.rows).toContainEqual({
      record: 'allergy-1005-1',
      title: 'Peanut',
      why: 'The clinic ruled this out',
    });
  });

  it('R7 a test that is only there as a mistake isn’t “not found”', () => {
    const s = summarize(
      chartWith(
        record.lab('1', { status: 'entered-in-error' }),
        record.lab('2', { status: 'cancelled' }),
      ),
    );
    const [x] = s.not_found.rows.filter((n) => n.text.includes('potassium'));
    expect(x?.text).toBe('The chart has a potassium test, but this summary can’t use it.');
    expect(x?.looked_in).toContain('2 records that could answer this weren’t used.');
  });

  it('R7 a new order asks for a test, and says when a newer one was left out', () => {
    const tsh = (id: string, more: object) => record.lab(id, { code: coded('3016-3'), ...more }),
      s = summarize(
        chartWith(
          record.order('1', 'Levothyroxine', '75 mcg', { authoredOn: '2026-05-10' }),
          tsh('1', {}),
          tsh('2', { effectiveDateTime: '2026-06-01', status: 'cancelled' }),
        ),
      );
    const [x] = s.not_found.rows.filter((n) => n.text.includes('since the levothyroxine order'));
    expect(x?.looked_in).toContain('One record that could answer this wasn’t used.');
  });

  it('R7 list_results says too that notes weren’t searched, and points to what it left out', () => {
    expect(over(found(CHARTS, 'P-1006'), 'kidney').not_found).toContain(
      'Notes and comments weren’t searched.',
    );
    const mistake = over(chartWith(record.lab('1', { status: 'entered-in-error' })), 'potassium');
    expect(mistake.not_found).toContain('One was left out, and left_out says why.');
  });
});

describe('sentences this server says in its own words', () => {
  it('no answer holds a sentence that promises more than was looked at', () => {
    for (const c of [
      ...CHARTS.values(),
      chartWith(record.order('1', 'Lisinopril', '10 mg'), record.report('2', 'Amlodipine', '5 mg')),
    ]) {
      const words = ownWords(summarize(c));
      expect(words).not.toMatch(/Records it didn’t use|Nothing here says|This clinic has no order/);
    }
    const words = ownWords(
      summarize(
        chartWith(
          record.order('1', 'Lisinopril', '10 mg'),
          record.report('2', 'Amlodipine', '5 mg'),
        ),
      ),
    );
    expect(words).toContain(
      'Prescribed lisinopril 10 mg on May 1, 2026. No report used here says whether the patient takes it, and notes weren’t searched.',
    );
    expect(words).toContain('No order used here has this name.');
  });

  it('each sentence it replaces still stands in the copied rules, so a new copy can’t slip past', () => {
    const code = readFileSync(
      path.resolve(import.meta.dirname, '../copied/visit-prep/domain.ts'),
      'utf8',
    );
    expect(INSTEAD.length).toBeGreaterThan(0);
    for (const [theirs] of INSTEAD) expect(code).toContain(theirs);
  });
});

describe('the status of an allergy', () => {
  it('from another list of codes never reaches the rules: the chart isn’t read at all', () => {
    const odd = record.allergy('1', 'Penicillin', { verificationStatus: coded('refuted', LOCAL) });
    expect(() => chartWith(odd)).toThrow(/allergyintolerance-verification/);
  });
});
