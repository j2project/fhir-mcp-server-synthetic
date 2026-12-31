/**
 * The records, read when the server starts and then frozen. This is the only place they come from.
 * A number is looked up in a list. It is never used as a path or an address.
 */
import { z } from 'zod';
import p1001 from './data/patients/patient-1001.json' with { type: 'json' };
import p1002 from './data/patients/patient-1002.json' with { type: 'json' };
import p1003 from './data/patients/patient-1003.json' with { type: 'json' };
import p1004 from './data/patients/patient-1004.json' with { type: 'json' };
import p1005 from './data/patients/patient-1005.json' with { type: 'json' };
import p1006 from './data/patients/patient-1006.json' with { type: 'json' };
import caseFiles from './copied/proof-before-autonomy/cases.json' with { type: 'json' };
import policyFile from './copied/proof-before-autonomy/fictional-imaging.json' with { type: 'json' };
import { MOST_ROWS } from './answers.ts';
import { Bundle } from './fhir.ts';
import type { ChartRecord, Patient } from './fhir.ts';

const PriorAuthCase = z.strictObject({
  case_number: z.string().regex(/^C-\d{3}$/),
  copied_from: z.string(),
  submission: z.looseObject({
    plan_id: z.string(),
    service_code: z.string().regex(/^SYN-[A-Z]{1,8}-\d{1,4}$/),
    service_date: z.iso.date(),
    urgency: z.string(),
    cited_policy_version: z.int().nullable(),
    evidence: z.array(
      z.strictObject({
        evidence_id: z.string().regex(/^DOC-\d{1,3}$/),
        kind: z.string(),
        text: z.string(),
      }),
    ),
  }),
});
/** These numbers stand in our own sentences, so each has one form. */
const CLAUSE_ID = z.string().regex(/^[A-Z]{1,8}-\d{1,2}\.\d{1,2}$/);
const PolicyVersion = z.looseObject({
  policy_id: z.string().regex(/^fictional-[a-z]{1,20}$/),
  version: z.int(),
  title: z.string(),
  plan_id: z.string(),
  service_codes: z.array(z.string()),
  effective_from: z.iso.date(),
  effective_to: z.iso.date().nullable(),
  clauses: z.array(z.strictObject({ clause_id: CLAUSE_ID, title: z.string(), text: z.string() })),
  // The list of rules in an answer is never cut, so there can't be more than it holds.
  criteria: z
    .array(z.looseObject({ clause_id: CLAUSE_ID, label: z.string(), request_text: z.string() }))
    .max(MOST_ROWS),
});
export type PriorAuthCase = z.infer<typeof PriorAuthCase>;
export type PolicyVersion = z.infer<typeof PolicyVersion>;

/** One patient and everything filed under them. */
export interface Chart {
  readonly number: string;
  readonly patient: Patient;
  /** How records name this patient. */
  readonly reference: string;
  readonly records: readonly ChartRecord[];
}

function freeze<T>(x: T): T {
  if (typeof x === 'object' && x !== null && !Object.isFrozen(x)) {
    Object.freeze(x);
    Object.values(x).forEach(freeze);
  }
  return x;
}

export function readChart(file: unknown): Chart {
  const all = Bundle.parse(file).entry.map((e) => e.resource);
  const [patient, ...others] = all.filter((r) => r.resourceType === 'Patient');
  if (!patient || others.length > 0) throw new Error('A file needs exactly one patient.');
  if (new Set(all.map((r) => r.id)).size < all.length)
    throw new Error('Two records have the same number.');
  return freeze({
    number: patient.identifier[0].value,
    patient,
    reference: `Patient/${patient.id}`,
    records: all.filter((r) => r.resourceType !== 'Patient'),
  });
}

export const CHARTS: ReadonlyMap<string, Chart> = new Map(
  [p1001, p1002, p1003, p1004, p1005, p1006].map(readChart).map((c) => [c.number, c]),
);
export const readCases = (file: unknown): readonly PriorAuthCase[] =>
  freeze(z.array(PriorAuthCase).parse(file));
export const readPolicies = (file: unknown): readonly PolicyVersion[] =>
  freeze(z.looseObject({ versions: z.array(PolicyVersion) }).parse(file).versions);
export const CASES: ReadonlyMap<string, PriorAuthCase> = new Map(
  readCases(caseFiles).map((c) => [c.case_number, c]),
);
export const POLICIES = readPolicies(policyFile);

/** For a number that was checked before. Not finding it now is a fault in this server. */
export function found<T>(list: ReadonlyMap<string, T>, number: string): T {
  const x = list.get(number);
  if (x === undefined) throw new Error('A checked number is gone.');
  return x;
}
