/**
 * The parts of a FHIR R4 record that this server reads. Everything else in a record is left alone.
 * The records are our own files, and they're checked against this once, when the server starts.
 */
import { z } from 'zod';
import { isShort, oneLine } from './plain.ts';

const HL7 = 'http://terminology.hl7.org/CodeSystem';

const Coded = z.looseObject({
  coding: z
    .array(z.looseObject({ system: z.string(), code: z.string(), display: z.string().optional() }))
    .optional(),
  text: z.string().optional(),
});
/** A status that FHIR has a fixed list for. The summary rules read only the first code, so there is exactly one. */
const Status = <T extends readonly string[]>(list: string, codes: T) =>
  z
    .looseObject({
      coding: z.tuple([
        z.looseObject({ system: z.literal(`${HL7}/${list}`), code: z.enum(codes) }),
      ]),
    })
    .optional();
const Ref = z.looseObject({ reference: z.string() });
/** Who said or wrote it. FHIR also allows only a name here, with no record behind it. */
const Source = z.looseObject({ reference: z.string().optional() });
const Quantity = z.looseObject({
  value: z.number().optional(),
  unit: z.string().optional(),
  system: z.string().optional(),
  code: z.string().optional(),
  // The four signs of FHIR R4. Anything else here would be somebody's words in the middle of a value.
  comparator: z.enum(['<', '<=', '>', '>=']).optional(),
});
/** Words somebody added to a record. */
const Annotation = z.looseObject({
  text: z.string(),
  time: z.string().optional(),
  authorReference: Source.optional(),
});
/** A record number stands in our own sentences, so it has one form: a word, and one or two numbers. */
const base = {
  id: z.string().regex(/^[a-z]{1,20}-\d{1,6}(-\d{1,6})?$/),
  note: z.array(Annotation).optional(),
};

/** All names of a patient, on one line. */
export const fullName = (n: { given: readonly string[]; family: string }) =>
  oneLine([...n.given, n.family].join(' '));

export const Patient = z.looseObject({
  ...base,
  resourceType: z.literal('Patient'),
  identifier: z.tuple([z.looseObject({ value: z.string().regex(/^P-\d{4}$/) })]),
  name: z.tuple([
    z
      .looseObject({ family: z.string().min(1), given: z.array(z.string()).min(1) })
      .refine((n) => isShort(fullName(n)), 'All names of a patient have 60 characters at most.'),
  ]),
  birthDate: z.iso.date(),
});
export const Observation = z.looseObject({
  ...base,
  resourceType: z.literal('Observation'),
  status: z.string(),
  code: Coded,
  subject: Ref,
  effectiveDateTime: z.string().optional(),
  valueQuantity: Quantity.optional(),
  component: z.array(z.looseObject({ code: Coded, valueQuantity: Quantity.optional() })).optional(),
  referenceRange: z
    .array(z.looseObject({ low: Quantity.optional(), high: Quantity.optional() }))
    .optional(),
});
const Medicine = {
  ...base,
  status: z.string(),
  medicationCodeableConcept: Coded,
  subject: Ref,
};
const Dose = z.array(z.looseObject({ text: z.string().optional() })).optional();
const MedicationRequest = z.looseObject({
  ...Medicine,
  resourceType: z.literal('MedicationRequest'),
  intent: z.string(),
  dosageInstruction: Dose,
});
const MedicationStatement = z.looseObject({
  ...Medicine,
  resourceType: z.literal('MedicationStatement'),
  informationSource: Source.optional(),
  dosage: Dose,
});
const AllergyIntolerance = z.looseObject({
  ...base,
  resourceType: z.literal('AllergyIntolerance'),
  patient: Ref,
  code: Coded.optional(),
  clinicalStatus: Status('allergyintolerance-clinical', ['active', 'inactive', 'resolved']),
  verificationStatus: Status('allergyintolerance-verification', [
    'unconfirmed',
    'confirmed',
    'refuted',
    'entered-in-error',
  ]),
  reaction: z.array(z.looseObject({ manifestation: z.array(Coded) })).optional(),
});
export const DocumentReference = z.looseObject({
  ...base,
  resourceType: z.literal('DocumentReference'),
  status: z.string(),
  docStatus: z.string().optional(),
  type: Coded.optional(),
  subject: Ref.optional(),
  date: z.string().optional(),
  author: z.array(Source).optional(),
  content: z
    .array(
      z.looseObject({
        attachment: z.looseObject({
          contentType: z.string().optional(),
          data: z.string().optional(),
          url: z.string().optional(),
        }),
      }),
    )
    .min(1),
});
const Condition = z.looseObject({ ...base, resourceType: z.literal('Condition'), subject: Ref });

const Resource = z.discriminatedUnion('resourceType', [
  Patient,
  Observation,
  MedicationRequest,
  MedicationStatement,
  AllergyIntolerance,
  DocumentReference,
  Condition,
]);
export const Bundle = z.looseObject({
  resourceType: z.literal('Bundle'),
  type: z.literal('collection'),
  entry: z.array(z.looseObject({ resource: Resource })).min(1),
});

export type Patient = z.infer<typeof Patient>;
export type Observation = z.infer<typeof Observation>;
export type DocumentReference = z.infer<typeof DocumentReference>;
export type Coded = z.infer<typeof Coded>;
export type Quantity = z.infer<typeof Quantity>;
/** Any record in a patient’s file, except the one about the patient. */
export type ChartRecord = Exclude<z.infer<typeof Resource>, Patient>;

/** The words of a code, chosen the way the copied summary rules choose them. */
export const nameIn = (c: Coded | undefined) => oneLine(c?.text ?? c?.coding?.[0]?.display ?? '');

/** Who a record is about. A record that names nobody, or somebody else, is never used. */
export const subjectOf = (r: ChartRecord): string | undefined =>
  r.resourceType === 'AllergyIntolerance' ? r.patient.reference : r.subject?.reference;
