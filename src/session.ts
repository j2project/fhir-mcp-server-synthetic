/**
 * The recorded session: what a script asked the real server, and what came back. The page only reads it.
 * Types come from the server, so the page stops building when an answer changes its shape. No server code comes with them.
 */
import type {
  FindPatients,
  ListResults,
  PatientSummary,
  PriorAuthEvidence,
} from '../server/answers';
import type { LogLine } from '../server/log';
import file from './session.json';

export type StepId =
  | 'tools'
  | 'search'
  | 'summary'
  | 'results'
  | 'evidence'
  | 'change'
  | 'stranger'
  | 'nonsense'
  | 'orders';

export interface ListedTool {
  name: string;
  title: string;
  description: string;
  inputSchema: { properties: Record<string, unknown>; required: string[] };
}
export type Answer =
  | { is: 'tools'; tools: ListedTool[] }
  | { is: 'patients'; data: FindPatients }
  | { is: 'summary'; data: PatientSummary }
  | { is: 'results'; data: ListResults }
  | { is: 'evidence'; data: PriorAuthEvidence }
  /** The server understood the call and said no, with a sentence the assistant can act on. */
  | { is: 'refused'; say: string }
  /** The call wasn't one the server has. */
  | { is: 'error'; code: number; say: string };

export interface Step {
  id: StepId;
  /** Null for the question which tools there are. That one isn't a call to a tool, so it leaves no log line. */
  call: { tool: string; input: Record<string, unknown> } | null;
  answer: Answer;
  log: LogLine | null;
}
export interface Session {
  server: { name: string; version: string; protocol: string };
  recorded: string;
  steps: Step[];
}

// A JSON file has no types of its own. The test "R17 …" compares it with a new recording of the real server.
export const SESSION = file as unknown as Session;
