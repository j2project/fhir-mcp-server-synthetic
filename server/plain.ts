/**
 * Text that somebody else wrote. A name or a dose may stand in one of our sentences if it is short and on one line.
 * Anything longer moves out of the sentence and into `quoted_text`. It isn't cut, because half a dose is a wrong dose.
 */
export const SHORT = 60;
export const LONGEST_QUOTE = 2000;

/**
 * Characters nobody can see, and characters that turn the reading direction. They can hide words from a person that
 * an assistant still reads. Line breaks and tabs stay.
 */
const HIDDEN = /[\p{Cc}\p{Cf}\p{Co}\p{Variation_Selector}\u2028\u2029]/gu;
const KEPT = new Set(['\n', '\t']);

export function visible(text: string): { text: string; hidden: number } {
  let hidden = 0;
  const clean = text.replace(/\r\n?/g, '\n').replace(HIDDEN, (c) => {
    if (KEPT.has(c)) return c;
    hidden += 1;
    return '';
  });
  return { text: clean, hidden };
}

export const oneLine = (text: string) => visible(text).text.replace(/\s+/g, ' ').trim();
export const isShort = (text: string) => text.length <= SHORT;

/** For a label of ours that comes from a record, such as the kind of a document. */
export const label = (text: string | undefined, otherwise: string) => {
  const t = oneLine(text ?? '');
  return t !== '' && isShort(t) ? t : otherwise;
};

/** Cuts between characters, so an emoji is never cut in half. */
export function cutTo(text: string, most: number): { text: string; full: number } {
  const all = Array.from(text);
  return { text: all.length > most ? all.slice(0, most).join('') : text, full: all.length };
}

/** "2026-12-14" out of a FHIR date, or less if the record says less. Null when there is no date to read. */
export const dateOf = (iso: string | undefined): string | null =>
  /^\d{4}(-\d{2}(-\d{2})?)?(?=T|$)/.exec(iso ?? '')?.[0] ?? null;
