/** The shipped files: two rules of FHIR R4 they broke once, and the dates the copied rules can't sort. */
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

interface Entry {
  fullUrl?: string;
  resource: { resourceType: string; id: string } & Record<string, unknown>;
}
const FOLDER = path.resolve(import.meta.dirname, '../data/patients');
const files = readdirSync(FOLDER).map((name) => ({
  name,
  entries: (JSON.parse(readFileSync(path.join(FOLDER, name), 'utf8')) as { entry: Entry[] }).entry,
}));
const codeOf = (x: unknown) =>
  (x as { coding?: { code: string }[] } | undefined)?.coding?.[0]?.code ?? null;

describe.each(files)('$name', ({ entries }) => {
  it('has a full address for each entry, as FHIR R4 asks for in a bundle', () => {
    for (const { fullUrl, resource: r } of entries)
      expect(fullUrl, r.id).toBe(`https://example.org/fhir/${r.resourceType}/${r.id}`);
    expect(new Set(entries.map((e) => e.fullUrl)).size).toBe(entries.length);
  });

  it('gives each allergy a clinical status, unless the record is a mistake', () => {
    for (const { resource: r } of entries.filter(
      (e) => e.resource.resourceType === 'AllergyIntolerance',
    )) {
      const mistake = codeOf(r.verificationStatus) === 'entered-in-error';
      expect(codeOf(r.clinicalStatus) === null, r.id).toBe(mistake);
    }
  });

  it('has dates that sort the same as text and as moments, because the copied rules sort text', () => {
    const at = entries.flatMap(({ resource: r }) => {
      const x = r.effectiveDateTime ?? r.authoredOn ?? r.dateAsserted;
      return typeof x === 'string' ? [x] : [];
    });
    const asText = [...at].sort((a, b) => a.localeCompare(b)),
      asMoments = [...at].sort((a, b) => Date.parse(a) - Date.parse(b));
    // Two results of one day may change places. The day is all that the copied rules show.
    expect(asText.map((x) => x.slice(0, 10))).toEqual(asMoments.map((x) => x.slice(0, 10)));
  });
});
