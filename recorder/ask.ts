/**
 * The first answer, without an assistant: "npm run ask", or "npm run ask -- P-1003" for another patient.
 * A script starts the real server, asks for one summary and prints it. No AI is involved.
 */
import path from 'node:path';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { PatientSummary } from '../server/answers.ts';

const say = (line = '') => process.stdout.write(`${line}\n`);
const from = (records: readonly { record: string }[]) =>
  records.length > 0 ? `  [${records.map((r) => r.record).join(', ')}]` : '';

function part(title: string, lines: readonly string[]) {
  if (lines.length === 0) return;
  say(`\n${title}`);
  for (const l of lines) say(`  - ${l}`);
}

const log = process.env.FHIR_MCP_LOG,
  client = new Client({ name: 'first-answer', version: '0.1.0' });
await client.connect(
  new StdioClientTransport({
    command: process.execPath,
    args: [path.resolve(import.meta.dirname, '../server/stdio.ts')],
    ...(log === undefined ? {} : { env: { FHIR_MCP_LOG: log } }),
    stderr: 'inherit',
  }),
);
try {
  const answer = await client.callTool({
    name: 'get_patient_summary',
    arguments: { patient_number: process.argv[2] ?? 'P-1001' },
  });
  if (answer.isError === true) {
    const [first] = answer.content;
    say(first?.type === 'text' ? first.text : 'No answer.');
    process.exitCode = 1;
  } else {
    const a = PatientSummary.parse(answer.structuredContent);
    say(`${a.patient.name}, born ${a.patient.birth_year}, ${a.patient.patient_number}. Made up.`);
    part(
      'Records that disagree',
      a.disagreements.rows.map((x) => `${x.text}${from(x.records)}`),
    );
    part(
      'Not final yet',
      a.not_final.rows.map((x) => `${x.text}${from(x.records)}`),
    );
    part(
      'Not found',
      a.not_found.rows.map((x) => x.text),
    );
    part(
      'What the records say',
      a.facts.rows.map((x) => `${x.text}${from(x.records)}`),
    );
    part(
      'Quoted, other people’s words',
      a.quotes.rows.map((q) => `“${q.quoted_text}”${from([q.stands_in])}`),
    );
    say(`\nThis call left one line in ${log ?? 'calls.log'}.`);
  }
} finally {
  await client.close();
}
