/** R10: a list that is cut says how to get the rest, and doing what it says brings the rest. */
import { describe, expect, it } from 'vitest';
import { MOST_ROWS } from '../answers.ts';
import type { List } from '../answers.ts';
import { CASES, CHARTS, POLICIES, found } from '../store.ts';
import type { Chart } from '../store.ts';
import { overTime } from '../tools/list-results.ts';
import { summarize } from '../tools/patient-summary.ts';
import { evidence } from '../tools/prior-auth-case.ts';
import { chartWith, record } from './helpers.ts';

/** Follows the hint of a list until there is none, and counts what came. */
function walk<T>(ask: (skip: number) => List<T>): T[] {
  const all: T[] = [];
  let skip = 0;
  for (let n = 0; n < 10; n++) {
    const list = ask(skip);
    all.push(...list.rows);
    expect(list.shown).toBe(list.rows.length);
    if (list.more === undefined) {
      expect(all).toHaveLength(list.total);
      return all;
    }
    const next = /^Ask again with skip: (\d+)\b/.exec(list.more)?.[1];
    expect(next, list.more).toBeDefined();
    skip = Number(next);
  }
  throw new Error('It never ends.');
}
const many = (n: number, make: (id: string) => object) =>
  Array.from({ length: n }, (_, i) => make(String(i + 1)));
const ids = (rows: readonly { record: string }[]) => new Set(rows.map((r) => r.record)).size;
const pressures = (c: Chart, skip: number) =>
  overTime(c, 'blood_pressure', '2026-01-01', null, skip);
const potassium = (c: Chart, skip: number) => overTime(c, 'potassium', '2026-01-01', null, skip);

describe('R10 a list that is cut', () => {
  it('gives the newest 20 of 25 first, and the other five with the hint', () => {
    const c = found(CHARTS, 'P-1004');
    expect(pressures(c, 0).results).toMatchObject({
      total: 25,
      shown: 20,
      more: 'Ask again with skip: 20 for the next ones.',
    });
    expect(ids(walk((skip) => pressures(c, skip).results))).toBe(25);
  });

  it('works when more than 20 results are from one day, and when a date is only a month', () => {
    const day = chartWith(...many(45, (id) => record.lab(id)));
    expect(ids(walk((skip) => potassium(day, skip).results))).toBe(45);
    const month = chartWith(...many(30, (id) => record.lab(id, { effectiveDateTime: '2026-05' })));
    expect(ids(walk((skip) => potassium(month, skip).results))).toBe(30);
  });

  it('works for results that were left out, and for comments', () => {
    const c = chartWith(
      ...many(25, (id) => record.lab(id, { status: 'entered-in-error' })),
      ...many(25, (id) =>
        record.lab(`9-${id}`, { note: [{ text: `First ${id}` }, { text: `Second ${id}` }] }),
      ),
    );
    expect(ids(walk((skip) => potassium(c, skip).left_out))).toBe(25);
    const comments = walk((skip) => potassium(c, skip).quotes);
    expect(new Set(comments.map((q) => q.quoted_text)).size).toBe(50);
  });

  it('works for the notes, facts and unused records of a summary', () => {
    const c = chartWith(
      ...many(25, (id) => record.note(id, `Note ${id}`)),
      ...many(25, (id) =>
        record.order(id, `Medicine ${'abcdefghijklmnopqrstuvwxyz'[Number(id)] ?? ''}`, '1 mg'),
      ),
      ...many(25, (id) => record.lab(id, { status: 'entered-in-error' })),
    );
    expect(new Set(walk((skip) => summarize(c, skip).quotes).map((q) => q.quoted_text)).size).toBe(
      25,
    );
    expect(new Set(walk((skip) => summarize(c, skip).facts).map((f) => f.text)).size).toBe(25);
    expect(ids(walk((skip) => summarize(c, skip).records_not_used))).toBe(25);
  });

  it('works for the documents beside a rule', () => {
    const c = found(CASES, 'C-201'),
      evidence_ = many(25, (id) => ({
        evidence_id: `DOC-${id}`,
        kind: 'Order',
        text: `Order ${id}`,
      })),
      full = {
        ...c,
        submission: {
          ...c.submission,
          evidence: evidence_ as (typeof c)['submission']['evidence'],
        },
      };
    const documents = walk((skip) => {
      const a = evidence(full, POLICIES, skip);
      // The rules themselves stay, or nobody would know what the documents belong to.
      expect(a.rules.shown).toBe(4);
      const list = a.rules.rows.find((r) => r.kind_of_document === 'Order')?.documents;
      if (!list) throw new Error('No rule asks for an order.');
      return list;
    });
    expect(new Set(documents.map((d) => d.quoted_text)).size).toBe(25);
  });

  it('isn’t needed for the patients, because one list holds them all', () => {
    expect(CHARTS.size).toBeLessThanOrEqual(MOST_ROWS);
  });

  it('says so when everything was passed over', () => {
    const a = potassium(chartWith(record.lab('1')), 20);
    expect(a.results).toEqual({ total: 1, shown: 0, rows: [] });
    expect(a.not_found).toBeUndefined();
    expect(a.cautions).toEqual([
      'There is 1 result, and skip passed over all. Use a smaller skip.',
    ]);
  });
});
