/**
 * The first answer, without an assistant: "npm run ask", or "npm run ask -- P-1003" for another patient.
 * A script starts the real server, asks for one summary and prints all of it. No AI is involved.
 */
import path from 'node:path';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { PatientSummary } from '../server/answers.ts';
import type { List } from '../server/answers.ts';

const say = (line = '') => process.stdout.write(`${line}\n`);
const from = (records: readonly { record: string }[]) =>
  records.length > 0 ? `  [${records.map((r) => r.record).join(', ')}]` : '';

/** One line, and below it what a reader must not miss. */
interface Row {
  text: string;
  mind?: readonly string[];
}
function part<T>(title: string, list: List<T>, row: (x: T) => Row) {
  if (list.total === 0) return;
  say(`\n${title}`);
  for (const { text, mind = [] } of list.rows.map(row)) {
    say(`  - ${text}`);
    for (const m of mind) say(`    ! ${m}`);
  }
  if (list.shown < list.total) say(`  ${list.shown} of ${list.total} are shown.`);
}

function print(a: PatientSummary) {
  const toAsk = (x: string) => `For a person: ${x}`;
  say(`${a.patient.name}, born ${a.patient.birth_year}, ${a.patient.patient_number}. Made up.`);
  part('Records that disagree', a.disagreements, (x) => ({
    text: `${x.text}${from(x.records)}`,
    mind: [...x.cautions, toAsk(x.for_a_person)],
  }));
  part('Not final yet', a.not_final, (x) => ({
    text: `${x.text}${from(x.records)}`,
    mind: [...x.cautions, toAsk(x.for_a_person)],
  }));
  part('Not found', a.not_found, (x) => ({
    text: `${x.text}${from(x.records)}`,
    mind: [...x.cautions, x.looked_in, toAsk(x.for_a_person)],
  }));
  part('What the records say', a.facts, (x) => ({
    text: `${x.text}${from(x.records)}`,
    mind: x.cautions,
  }));
  part('Quoted, other people’s words', a.quotes, (q) => ({
    text: `“${q.quoted_text}”${from([q.stands_in])}`,
    mind: q.cautions,
  }));
  part('Records that weren’t used', a.records_not_used, (x) => ({
    text: `${x.title}. ${x.why}.${from([x])}`,
  }));
}

const log = process.env.FHIR_MCP_LOG,
  client = new Client({ name: 'first-answer', version: '0.1.0' });
const started = await client
  .connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [path.resolve(import.meta.dirname, '../server/stdio.ts')],
      ...(log === undefined ? {} : { env: { FHIR_MCP_LOG: log } }),
      stderr: 'inherit',
    }),
  )
  .then(() => true)
  .catch(() => false);
if (!started) {
  say('The server didn’t start, so there is no answer. The reason is above.');
  process.exitCode = 1;
} else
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
      print(PatientSummary.parse(answer.structuredContent));
      say(`\nThis call left one line in ${log ?? 'calls.log'}.`);
    }
  } finally {
    await client.close();
  }
