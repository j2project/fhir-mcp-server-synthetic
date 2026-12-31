/**
 * The call log. One line for each call. This is the only file that may write, and the only one that imports a writer.
 * A line says that somebody asked and never what the answer was. It doesn't say who, because the server doesn't know.
 */
import { appendFileSync, statSync } from 'node:fs';

export type Why =
  | 'unknown tool'
  | 'wrong input'
  | 'unknown number'
  | 'wrong host'
  | 'wrong origin'
  | 'wrong request'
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

/** Tried at once, because a server without a log doesn't start. */
export function openLog(file: string): Log | { refuse: string } {
  const add = (text: string) => appendFileSync(file, text, { mode: 0o600 });
  try {
    add('');
    // On Windows, adding nothing to a folder works. Adding a line doesn't.
    if (!statSync(file).isDirectory()) return (line) => add(`${JSON.stringify(line)}\n`);
  } catch {
    // Said below. What Node says about it is for a programmer.
  }
  return {
    refuse: `The log can’t be written at ${file}. Set FHIR_MCP_LOG to a file in a folder that exists and start again.`,
  };
}
