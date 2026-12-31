/**
 * Free text from records and documents. It goes out as `quoted_text` with where it stands, and nowhere else.
 * Marking is a hint: an assistant can still believe a sentence in it. This server can't prevent that.
 */
import type { NotUsed, Quote } from './answers.ts';
import { subjectOf } from './fhir.ts';
import type { ChartRecord, DocumentReference } from './fhir.ts';
import { LONGEST_QUOTE, cutTo, dateOf, isShort, label, oneLine, visible } from './plain.ts';
import type { Chart } from './store.ts';

export function quote(
  text: string,
  stands_in: Quote['stands_in'],
  cautions: readonly string[] = [],
): Quote {
  const seen = visible(text),
    cut = cutTo(seen.text, LONGEST_QUOTE);
  return {
    quoted_text: cut.text,
    stands_in,
    cautions: [
      ...cautions,
      ...(cut.full > LONGEST_QUOTE
        ? [`This is the start of the text. The whole text has ${cut.full} characters.`]
        : []),
      ...(seen.hidden > 0
        ? [
            `${seen.hidden} hidden ${seen.hidden === 1 ? 'character was' : 'characters were'} taken out. Text can hide words in them.`,
          ]
        : []),
    ],
  };
}

const WRITERS: ReadonlyMap<string, string> = new Map([
  ['Practitioner', 'a clinician'],
  ['RelatedPerson', 'someone close to the patient'],
]);
/** Without a source it says so. Nobody's words are made into the patient's words. */
const writerOf = (reference: string | undefined, r: ChartRecord) => {
  const [kind = ''] = reference?.split('/') ?? [];
  if (kind === 'Patient') return reference === subjectOf(r) ? 'the patient' : 'another patient';
  return WRITERS.get(kind) ?? 'source not stated';
};

function textOf(d: DocumentReference): { text: string } | { why: string } {
  const texts: string[] = [];
  for (const { attachment: a } of d.content) {
    if (a.data === undefined)
      return { why: 'Its text is kept at another address, and this server never fetches anything' };
    if (!/^text\/plain\s*(;|$)/i.test(a.contentType ?? '')) return { why: 'It isn’t plain text' };
    try {
      texts.push(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.from(a.data, 'base64')));
    } catch {
      return { why: 'Its text can’t be read' };
    }
  }
  return texts.join('').trim() === '' ? { why: 'It has no text' } : { text: texts.join('\n\n') };
}

function whyNot(d: DocumentReference): string | null {
  if (d.status === 'entered-in-error' || d.docStatus === 'entered-in-error')
    return 'The clinic marked it as a mistake';
  return d.status === 'superseded' ? 'There’s a newer version of it' : null;
}

/** Notes, messages and comments of one patient, newest first. */
export function readNotes(chart: Chart): { quotes: Quote[]; notUsed: NotUsed[] } {
  const quotes: Quote[] = [],
    notUsed: NotUsed[] = [];
  for (const r of chart.records) {
    const mine = subjectOf(r) === chart.reference;
    if (r.resourceType === 'DocumentReference') {
      const title = label(r.type?.text, 'Document'),
        why = mine ? whyNot(r) : 'It isn’t filed under this patient',
        body = textOf(r);
      if (why !== null || 'why' in body) {
        notUsed.push({ record: r.id, title, why: why ?? ('why' in body ? body.why : '') });
        continue;
      }
      const at = {
        record: r.id,
        kind: title,
        date: dateOf(r.date),
        written_by: writerOf(r.author?.[0]?.reference, r),
      };
      quotes.push(
        quote(
          body.text,
          at,
          r.docStatus === 'preliminary' ? ['This note isn’t finished yet.'] : [],
        ),
      );
    }
    // A comment on a record that is a mistake, or somebody else's, goes the way of its record.
    if (mine && r.status !== 'entered-in-error') quotes.push(...commentsOn(r));
  }
  return {
    quotes: quotes.sort((a, b) => (b.stands_in.date ?? '').localeCompare(a.stands_in.date ?? '')),
    notUsed,
  };
}

const whenOf = (r: ChartRecord) =>
  [r.effectiveDateTime, r.authoredOn, r.dateAsserted, r.recordedDate, r.date].find(
    (x) => typeof x === 'string',
  );

export function commentsOn(r: ChartRecord): Quote[] {
  const about = r.resourceType === 'Observation' ? label(r.code.text, 'a result') : 'a record';
  return (r.note ?? []).map((n) =>
    quote(n.text, {
      record: r.id,
      kind: `Comment on ${about}`,
      date: dateOf(n.time ?? whenOf(r)),
      written_by: writerOf(n.authorReference?.reference, r),
    }),
  );
}

/** Places in a record that never reach a sentence. */
const NOT_SHOWN = new Set(['resourceType', 'id', 'system', 'reference', 'status', 'note', 'meta']);

/**
 * The summary rules put names and doses into their own sentences, as they are. So this looks at every text in a record
 * first. Short ones stay, on one line. Long ones move to a quote, and the sentence says where they went.
 */
export function moveLongText(records: readonly ChartRecord[]): {
  records: ChartRecord[];
  quotes: Quote[];
} {
  const quotes: Quote[] = [],
    // The same long text gets the same words. Otherwise two records that agree would look as if they didn't.
    places = new Map<string, string>();
  const fit = (text: string, r: ChartRecord): string => {
    const line = oneLine(text);
    if (isShort(line)) return line;
    const place = places.get(line) ?? `[quoted from ${r.id}]`;
    if (!places.has(line)) {
      places.set(line, place);
      quotes.push(
        quote(text, {
          record: r.id,
          kind: 'Long name or dose',
          date: dateOf(whenOf(r)),
          written_by: 'source not stated',
        }),
      );
    }
    return place;
  };
  const walk = (x: unknown, r: ChartRecord, key = ''): unknown => {
    if (NOT_SHOWN.has(key)) return x;
    if (typeof x === 'string') return fit(x, r);
    // Several doses become one sentence, so together they have to be short too.
    if (Array.isArray(x)) {
      if (key === 'dosageInstruction' || key === 'dosage') {
        const all = x.map((d: { text?: string }) => d.text ?? '').filter(Boolean);
        if (all.length > 1) return [{ text: fit(all.join(' and '), r) }];
      }
      return x.map((y) => walk(y, r, key));
    }
    if (typeof x !== 'object' || x === null) return x;
    return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, walk(v, r, k)]));
  };
  // The walk changes texts and nothing else, so a record keeps its type.
  return { records: records.map((r) => walk(r, r) as ChartRecord), quotes };
}
