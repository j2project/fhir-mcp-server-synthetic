import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import type { Transport } from '@modelcontextprotocol/client';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import type { Log, LogLine } from '../log.ts';
import { createServer } from '../server.ts';
import { readChart } from '../store.ts';
import type { Chart } from '../store.ts';

/** A client of the newest specification, or one that only knows the 2025 one. */
export type Era = '2026' | '2025';
export const ERAS: readonly Era[] = ['2026', '2025'];

export async function clientOn(transport: Transport, era: Era): Promise<Client> {
  const client = new Client(
    { name: 'test', version: '1.0.0' },
    { versionNegotiation: { mode: era === '2025' ? 'legacy' : { pin: '2026-07-28' } } },
  );
  await client.connect(transport);
  return client;
}

/** The real server and a real client in one program, without a network or a second process. */
export async function talk(era: Era = '2026', log?: Log) {
  const lines: LogLine[] = [],
    [mine, its] = InMemoryTransport.createLinkedPair();
  const handle = serveStdio(() => createServer(log ?? ((line) => lines.push(line))), {
    transport: its,
  });
  const client = await clientOn(mine, era);
  return {
    client,
    lines,
    call: (name: string, input: Record<string, unknown>) =>
      client.callTool({ name, arguments: input }),
    async close() {
      await client.close();
      await handle.close();
    },
  };
}

/** The sentence in a refusal. */
export const sentence = (r: { content: readonly { type: string }[] }): string => {
  const [first] = r.content;
  return first && 'text' in first && typeof first.text === 'string' ? first.text : '';
};

/** Every text in an answer, with the name of the field it stands in. */
export function textsIn(x: unknown, key = ''): { key: string; text: string }[] {
  if (typeof x === 'string') return [{ key, text: x }];
  if (typeof x !== 'object' || x === null) return [];
  return Object.entries(x).flatMap(([k, v]) => textsIn(v, Array.isArray(x) ? key : k));
}

/** Every text outside quoted_text, as one string. */
export const ownWords = (x: unknown) =>
  textsIn(x)
    .filter((t) => t.key !== 'quoted_text')
    .map((t) => t.text)
    .join('\n');
export const quotesIn = (x: unknown) =>
  textsIn(x)
    .filter((t) => t.key === 'quoted_text')
    .map((t) => t.text);

const subject = { reference: 'Patient/patient-1' };
/** One record of a made-up patient, for a test that needs something the six patients don't have. */
export const record = {
  lab: (id: string, more: object = {}) => ({
    resourceType: 'Observation',
    id: `result-${id}`,
    status: 'final',
    code: { coding: [{ system: 'http://loinc.org', code: '2823-3' }], text: 'Potassium' },
    subject,
    effectiveDateTime: '2026-05-01T08:00:00Z',
    valueQuantity: { value: 4.1, unit: 'mmol/L' },
    ...more,
  }),
  order: (id: string, name: string, dose: string, more: object = {}) => ({
    resourceType: 'MedicationRequest',
    id: `medicine-${id}`,
    status: 'active',
    intent: 'order',
    medicationCodeableConcept: { text: name },
    subject,
    authoredOn: '2026-05-01',
    dosageInstruction: [{ text: dose }],
    ...more,
  }),
  report: (id: string, name: string, dose: string, more: object = {}) => ({
    resourceType: 'MedicationStatement',
    id: `medicine-${id}`,
    status: 'active',
    medicationCodeableConcept: { text: name },
    subject,
    dateAsserted: '2026-06-01',
    informationSource: subject,
    dosage: [{ text: dose }],
    ...more,
  }),
  allergy: (id: string, name: string, more: object = {}) => ({
    resourceType: 'AllergyIntolerance',
    id: `allergy-${id}`,
    code: { text: name },
    patient: subject,
    recordedDate: '2026-05-01',
    ...more,
  }),
  note: (id: string, text: string, more: object = {}) => ({
    resourceType: 'DocumentReference',
    id: `note-${id}`,
    status: 'current',
    type: { text: 'Visit note' },
    subject,
    date: '2026-05-01',
    content: [
      {
        attachment: {
          contentType: 'text/plain',
          data: Buffer.from(text, 'utf8').toString('base64'),
        },
      },
    ],
    ...more,
  }),
};

/** A file with one patient, as it would be read. `patient` changes what is known about them. */
export const bundleWith = (patient: object, ...records: object[]) => ({
  resourceType: 'Bundle',
  type: 'collection',
  entry: [
    {
      resourceType: 'Patient',
      id: 'patient-1',
      identifier: [{ value: 'P-0001' }],
      name: [{ family: 'Test', given: ['Case'] }],
      birthDate: '1970-01-01',
      ...patient,
    },
    ...records,
  ].map((resource) => ({ resource })),
});
export const chartWith = (...records: object[]): Chart => readChart(bundleWith({}, ...records));
