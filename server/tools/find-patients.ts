/** Which made-up patients are there? */
import { z } from 'zod';
import { FindPatients, listOf } from '../answers.ts';
import type { PatientSummary } from '../answers.ts';
import { oneLine } from '../plain.ts';
import { CHARTS } from '../store.ts';
import type { Chart } from '../store.ts';
import { tool } from './tool.ts';

/** Accents don't count, because not every keyboard has them. */
const plain = (name: string) => name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export const patientLine = (c: Chart): PatientSummary['patient'] => {
  const [name] = c.patient.name;
  return {
    patient_number: c.number,
    name: oneLine(`${name.given.join(' ')} ${name.family}`),
    birth_year: Number(c.patient.birthDate.slice(0, 4)),
    record: c.patient.id,
  };
};

export const findPatients = tool({
  name: 'find_patients',
  title: 'Which made-up patients are there?',
  description:
    'Finds made-up patients by the start of their last name. Returns name, birth year and patient number. The other tools need the patient number.',
  input: z.strictObject({
    last_name_starts_with: z
      .string()
      .min(2)
      .max(40)
      // Two letters, also when a mark stands between them, as in O'Brien.
      .regex(/^\p{L}[\p{M}' -]*\p{L}[\p{L}\p{M}' -]*$/u)
      .describe('The first letters of the last name, at least two'),
  }),
  output: FindPatients,
  help: {
    last_name_starts_with:
      'Give last_name_starts_with as 2 to 40 letters from the start of a last name, such as "Tho".',
  },
  answer({ last_name_starts_with }) {
    const start = plain(last_name_starts_with.trim()),
      hits = [...CHARTS.values()].filter((c) => plain(c.patient.name[0].family).startsWith(start));
    return {
      patients: listOf(hits.map(patientLine), 'Use more letters of the last name.'),
      ...(hits.length === 0
        ? {
            not_found: `No last name starts with these letters. Looked through all ${CHARTS.size} made-up patients.`,
          }
        : {}),
    };
  },
});
