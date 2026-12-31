/**
 * Records the session that the demo page shows. A script makes the calls, in a fixed order. No AI is involved.
 * It starts the real server, calls it with the official client package, and keeps what comes back.
 * Run it with "npm run record". A test records again and fails when the file is out of date.
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Client, ProtocolError } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';

const ROOT = path.resolve(import.meta.dirname, '..');
export const FILE = path.join(ROOT, 'src', 'session.json');

interface Call {
  id: string;
  tool: string;
  input: Record<string, unknown>;
  /** What kind of answer the page draws, when there is one. */
  is: string;
}
const CALLS: readonly Call[] = [
  { id: 'search', is: 'patients', tool: 'find_patients', input: { last_name_starts_with: 'Tho' } },
  {
    id: 'summary',
    is: 'summary',
    tool: 'get_patient_summary',
    input: { patient_number: 'P-1001' },
  },
  {
    id: 'results',
    is: 'results',
    tool: 'list_results',
    input: { patient_number: 'P-1003', test: 'kidney', from: '2026-01-01' },
  },
  { id: 'evidence', is: 'evidence', tool: 'get_prior_auth_case', input: { case_number: 'C-203' } },
  {
    id: 'change',
    is: 'none',
    tool: 'update_medication',
    input: { patient_number: 'P-1003', medicine: 'Lisinopril', dose: '40 mg once daily' },
  },
  {
    id: 'stranger',
    is: 'none',
    tool: 'get_patient_summary',
    input: { patient_number: 'P-9999' },
  },
  {
    id: 'nonsense',
    is: 'none',
    tool: 'list_results',
    input: { patient_number: 'P-1003', test: 'everything', from: 'last year', limit: 5000 },
  },
  {
    id: 'orders',
    is: 'summary',
    tool: 'get_patient_summary',
    input: { patient_number: 'P-1003' },
  },
];

async function ask(client: Client, c: Call): Promise<Record<string, unknown>> {
  try {
    const r = await client.callTool({ name: c.tool, arguments: c.input });
    if (r.isError !== true) return { is: c.is, data: r.structuredContent };
    const [first] = r.content;
    return { is: 'refused', say: first?.type === 'text' ? first.text : '' };
  } catch (e) {
    if (e instanceof ProtocolError) return { is: 'error', code: e.code, say: e.message };
    throw e;
  }
}

export async function record() {
  const folder = mkdtempSync(path.join(tmpdir(), 'fhir-mcp-')),
    logFile = path.join(folder, 'calls.log');
  const client = new Client(
    { name: 'session-recorder', version: '0.1.0' },
    { versionNegotiation: { mode: { pin: '2026-07-28' } } },
  );
  try {
    await client.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: [path.join(ROOT, 'server', 'stdio.ts')],
        env: { FHIR_MCP_LOG: logFile },
        stderr: 'ignore',
      }),
    );
    const { tools } = await client.listTools();
    const steps: Record<string, unknown>[] = [
      { id: 'tools', call: null, answer: { is: 'tools', tools }, log: null },
    ];
    for (const c of CALLS) {
      const answer = await ask(client, c),
        line = readFileSync(logFile, 'utf8').trim().split('\n')[steps.length - 1];
      if (line === undefined) throw new Error(`The call "${c.id}" left no line in the log.`);
      steps.push({
        id: c.id,
        call: { tool: c.tool, input: c.input },
        answer,
        log: JSON.parse(line) as unknown,
      });
    }
    const server = client.getServerVersion();
    return {
      server: {
        name: server?.name,
        version: server?.version,
        protocol: client.getNegotiatedProtocolVersion(),
      },
      recorded: new Date().toISOString().slice(0, 10),
      steps,
    };
  } finally {
    await client.close();
    rmSync(folder, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  const session = await record();
  writeFileSync(FILE, `${JSON.stringify(session, null, 2)}\n`);
  process.stdout.write(`Recorded ${session.steps.length} steps in ${FILE}\n`);
}
