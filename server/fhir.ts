/**
 * The parts of a FHIR R4 record that this server reads. Everything else in a record is left alone.
 * The records are our own files, and they're checked against this once, when the server starts.
 */
import { z } from 'zod';

const Coded = z.looseObject({
  coding: z.array(z.looseObject({ system: z.string(), code: z.string() })).optional(),
  text: z.string().optional(),
});
const Ref = z.looseObject({ reference: z.string() });
/** Who said or wrote it. FHIR also allows only a name here, with no record behind it. */
const Source = z.looseObject({ reference: z.string().optional() });
const Quantity = z.looseObject({
  value: z.number().optional(),
  unit: z.string().optional(),
  comparator: z.string().optional(),
});
/** Words somebody added to a record. */
const Annotation = z.looseObject({
  text: z.string(),
  time: z.string().optional(),
  authorReference: Source.optional(),
});
const base = { id: z.string().regex(/^[a-z]+-[\d-]+$/), note: z.array(Annotation).optional() };

export const Patient = z.looseObject({
  ...base,
  resourceType: z.literal('Patient'),
  identifier: z.tuple([z.looseObject({ value: z.string().regex(/^P-\d{4}$/) })]),
  name: z.tuple([
    z.looseObject({
      family: z.string().max(60),
      given: z.array(z.string().max(60)).min(1),
    }),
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

/** Who a record is about. A record that names nobody, or somebody else, is never used. */
export const subjectOf = (r: ChartRecord): string | undefined =>
  r.resourceType === 'AllergyIntolerance' ? r.patient.reference : r.subject?.reference;
