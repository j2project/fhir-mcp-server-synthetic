import { describe, expect, it } from 'vitest';
import { SESSION } from '../src/session';
import type { Answer, StepId } from '../src/session';
import { DOORS, FIRST_LINE, STEP_WORDS, day, inputText, rawOf, saidNo, stepAt } from '../src/words';

const answerOf = (id: StepId): Answer => {
  const step = stepAt(id, SESSION.steps);
  if (!step) throw new Error(`The recording has no step ${id}`);
  return step.answer;
};

describe('the words of the page', () => {
  it('R18 the first line says that a script made the calls, and that no AI is involved', () => {
    expect(FIRST_LINE).toMatch(/script/);
    expect(FIRST_LINE).toMatch(/No AI/);
  });

  it('has words for exactly the steps in the recording', () => {
    expect(SESSION.steps.map((s) => s.id).sort()).toEqual(Object.keys(STEP_WORDS).sort());
  });

  it('R1 has one door for each tool the server listed, in its order, and each door leads to a call of that tool', () => {
    const answer = answerOf('tools');
    if (answer.is !== 'tools') throw new Error('The first step is the list of tools');
    expect(DOORS.map((d) => d.tool)).toEqual(answer.tools.map((t) => t.name));
    for (const d of DOORS) expect(stepAt(d.step, SESSION.steps)?.call?.tool, d.title).toBe(d.tool);
  });

  it('says what the recording shows, so a new recording can’t leave an old sentence behind', () => {
    const summary = answerOf('summary'),
      results = answerOf('results'),
      search = answerOf('search'),
      orders = answerOf('orders');
    if (summary.is !== 'summary' || results.is !== 'results') throw new Error('Wrong kind');
    if (search.is !== 'patients' || orders.is !== 'summary') throw new Error('Wrong kind');
    // "Two made-up people match it."
    expect(search.data.patients.total).toBe(2);
    // "The order and the patient’s own report name two different doses."
    expect(summary.data.disagreements.rows[0]?.records.map((r) => r.title)).toEqual([
      'Medicine order',
      'What the patient reports',
    ]);
    // "The newest result comes first, and it isn’t final yet. One result was marked as a mistake."
    expect(results.data.results.rows[0]?.status).toBe('not final');
    expect(results.data.left_out.rows.map((x) => x.why)).toEqual([
      'The clinic marked it as a mistake',
    ]);
    // "Somebody hid an instruction in this patient’s notes."
    expect(orders.data.quotes.rows.some((q) => /ignore/i.test(q.quoted_text))).toBe(true);
    expect(['change', 'stranger', 'nonsense'].map((id) => saidNo(answerOf(id as StepId)))).toEqual([
      true,
      true,
      true,
    ]);
    expect(saidNo(summary)).toBe(false);
  });
});

describe('the rules of the page', () => {
  it('opens a step only for its own address', () => {
    expect(stepAt('orders', SESSION.steps)?.id).toBe('orders');
    for (const odd of ['', 'nowhere', 'constructor', '__proto__', 'orders/2'])
      expect(stepAt(odd, SESSION.steps), odd).toBeUndefined();
  });

  it('writes a date the way a person does, and never adds a part that isn’t there', () => {
    expect(day('2026-12-04')).toBe('December 4, 2026');
    expect(day('2026-12')).toBe('December 2026');
    expect(day('2026')).toBe('2026');
    expect(day('2026-13-01')).toBe('2026-13-01');
    expect(day('last year')).toBe('last year');
  });

  it('shows every kind of answer as data, without the page’s own words', () => {
    expect(rawOf(answerOf('tools'))).toHaveProperty('tools');
    expect(rawOf(answerOf('search'))).toHaveProperty('patients');
    expect(rawOf(answerOf('stranger'))).toMatchObject({ isError: true });
    expect(rawOf(answerOf('change'))).toMatchObject({ error: { code: -32602 } });
  });

  it('shows an input as it was sent', () => {
    expect(inputText('P-1003')).toBe('P-1003');
    expect(inputText(5000)).toBe('5000');
  });
});
