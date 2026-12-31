/**
 * The call log. One line for each call. This is the only file that may write, and the only one that imports a writer.
 * A line says that somebody asked and never what the answer was. It doesn't say who, because the server doesn't know.
 */
import { appendFileSync } from 'node:fs';

export type Why =
  | 'unknown tool'
  | 'wrong input'
  | 'unknown number'
  | 'wrong host'
  | 'wrong origin'
  | 'server error';

export interface LogLine {
  /** Date and time, in UTC. */
  time: string;
  tool: string | null;
  /** The patient or case number. Null when the call had none, or something that isn't one. */
  number: string | null;
  outcome: 'allowed' | 'refused';
  why: Why | null;
  ms: number;
}
export type Log = (line: LogLine) => void;

/** Fails at once when the file can't be written. A server without a log doesn't start. */
export function openLog(file: string): Log {
  const add = (text: string) => appendFileSync(file, text, { mode: 0o600 });
  add('');
  return (line) => add(`${JSON.stringify(line)}\n`);
}
