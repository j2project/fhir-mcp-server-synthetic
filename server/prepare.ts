/**
 * Gets a chart ready for the copied summary rules. They put names, doses and reactions into their own sentences, as they
 * are, so long ones move to a quote first. And they compare a value with the first range of the lab, also when there
 * are several.
 */
import type { Quote } from './answers.ts';
import { nameIn, subjectOf } from './fhir.ts';
import type { ChartRecord } from './fhir.ts';
import { quote, whenOf } from './notes.ts';
import { dateOf, isShort, oneLine } from './plain.ts';
import { hasSeveralRanges } from './results.ts';
import type { Chart } from './store.ts';

/** The kinds of records the copied rules can read. */
const KINDS = new Set([
  'Observation',
  'MedicationRequest',
  'MedicationStatement',
  'AllergyIntolerance',
]);

/** What the rules put behind a name in the same sentence: all doses, or all reactions. */
function behindTheName(r: ChartRecord): { name: string; more: string } | null {
  const one = (texts: readonly string[]) => texts.map(oneLine).filter(Boolean).join(' and ');
  if (r.resourceType === 'AllergyIntolerance')
    return {
      name: nameIn(r.code),
      more: one((r.reaction ?? []).flatMap((x) => x.manifestation.map(nameIn))),
    };
  if (r.resourceType !== 'MedicationRequest' && r.resourceType !== 'MedicationStatement')
    return null;
  const doses = r.resourceType === 'MedicationRequest' ? r.dosageInstruction : r.dosage;
  return {
    name: nameIn(r.medicationCodeableConcept),
    more: one((doses ?? []).map((d) => d.text ?? '')),
  };
}
/** A name that is too long moves by itself, and leaves room for what follows it. */
const isTooLong = ({ name, more }: { name: string; more: string }) =>
  more !== '' && !isShort(isShort(name) ? `${name} ${more}` : more);

/** Places in a record that never reach a sentence. */
const NOT_SHOWN = new Set(['resourceType', 'id', 'system', 'reference', 'status', 'note', 'meta']);

/** Short texts stay, on one line. A long one moves to a quote, and the sentence says where it went. */
function moveLongText(records: readonly ChartRecord[]) {
  const quotes: Quote[] = [],
    // The same long text gets the same words. Otherwise two records that agree would look as if they didn't.
    places = new Map<string, string>();
  const move = (text: string, r: ChartRecord): string => {
    const line = oneLine(text),
      known = places.get(line);
    if (known !== undefined) return known;
    const place = `[quoted from ${r.id}]`;
    places.set(line, place);
    quotes.push(
      quote(text, {
        record: r.id,
        kind: 'Long name, dose or reaction',
        date: dateOf(whenOf(r)),
        written_by: 'source not stated',
      }),
    );
    return place;
  };
  const tooLong = new Set(
    records.flatMap((r) => {
      const x = behindTheName(r);
      return x && isTooLong(x) ? [x.more] : [];
    }),
  );
  const shorten = (r: ChartRecord): ChartRecord => {
    const more = behindTheName(r)?.more ?? '';
    if (!tooLong.has(more)) return r;
    const text = move(more, r);
    if (r.resourceType === 'MedicationRequest') return { ...r, dosageInstruction: [{ text }] };
    if (r.resourceType === 'MedicationStatement') return { ...r, dosage: [{ text }] };
    return { ...r, reaction: [{ manifestation: [{ text }] }] };
  };
  const walk = (x: unknown, r: ChartRecord, key = ''): unknown => {
    if (NOT_SHOWN.has(key)) return x;
    if (typeof x === 'string') return isShort(oneLine(x)) ? oneLine(x) : move(x, r);
    if (Array.isArray(x)) return x.map((y) => walk(y, r, key));
    if (typeof x !== 'object' || x === null) return x;
    return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, walk(v, r, k)]));
  };
  // The walk changes texts and nothing else, so a record keeps its type.
  return { records: records.map((r) => walk(shorten(r), r) as ChartRecord), quotes };
}

/** The first of several ranges may be the one for somebody else, and would make a normal result look high or low. */
const withoutRanges = (r: ChartRecord): ChartRecord =>
  r.resourceType === 'Observation' && hasSeveralRanges(r) ? { ...r, referenceRange: undefined } : r;

export function prepare(chart: Chart) {
  const { records, quotes } = moveLongText(
    chart.records.filter((r) => KINDS.has(r.resourceType)).map(withoutRanges),
  );
  // The rules only count the other kinds. So they hear that there is one, and nothing that stands in it.
  const others = chart.records
    .filter((r) => !KINDS.has(r.resourceType))
    .map((r) => ({
      resourceType: r.resourceType,
      id: r.id,
      subject: { reference: subjectOf(r) },
    }));
  return { records: [...records, ...others], quotes };
}
