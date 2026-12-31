/** What a tool is made of. The server checks the input before a tool sees it, so a tool only answers. */
import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';

/** The same extra field for each tool with lists that can be longer than one answer. */
export const SKIP = z
  .int()
  .min(0)
  .max(1000)
  .optional()
  .describe('How many rows of each list to pass over. Leave it out for the first 20');
export const SKIP_HELP =
  'Give skip as a whole number from 0 to 1000, such as 20 for the next ones, or leave it out.';

interface Parts<I extends z.ZodType<Record<string, unknown>>, O extends z.ZodType> {
  name: string;
  title: string;
  description: string;
  input: I;
  output: O;
  /** For each field: what it has to look like, as a sentence that says what to do. */
  help: Readonly<Record<string, string>>;
  /** The field with a patient or case number, the form of that number, and who has it. */
  number?: { field: string; form: RegExp; known: (n: string) => boolean; unknown: string };
  answer: (input: z.output<I>) => z.output<O>;
}
export interface Refusal {
  why: 'wrong input' | 'unknown number';
  say: string;
}

export interface Tool {
  readonly name: string;
  /** What is wrong with this input. Null when nothing is. */
  refuse: (input: unknown) => Refusal | null;
  /** The number for the log. Null for anything that doesn't have the form of one, so the log never gets free text. */
  numberIn: (input: unknown) => string | null;
  register: (server: McpServer) => void;
}

const field = (input: unknown, name: string): unknown =>
  typeof input === 'object' && input !== null ? Reflect.get(input, name) : undefined;

export function tool<I extends z.ZodType<Record<string, unknown>>, O extends z.ZodType>(
  t: Parts<I, O>,
): Tool {
  const numberIn = (input: unknown) => {
    const n = t.number && field(input, t.number.field);
    return typeof n === 'string' && t.number?.form.test(n) ? n : null;
  };
  return {
    name: t.name,
    numberIn,
    refuse(input) {
      const read = t.input.safeParse(input);
      if (!read.success) {
        // The sentence never repeats what was sent. It could be long, or carry instructions of its own.
        const about = read.error.issues.map((i) => String(i.path[0] ?? '')),
          fields = Object.keys(t.help);
        return {
          why: 'wrong input',
          say: [
            ...fields.filter((k) => about.includes(k)).map((k) => t.help[k]),
            ...(about.includes('')
              ? [`Use these fields and no others: ${fields.join(', ')}.`]
              : []),
          ].join(' '),
        };
      }
      const n = numberIn(input);
      return n !== null && t.number && !t.number.known(n)
        ? { why: 'unknown number', say: t.number.unknown }
        : null;
    },
    register(server) {
      const inputSchema: z.ZodType<Record<string, unknown>> = t.input,
        outputSchema: z.ZodType = t.output;
      server.registerTool(
        t.name,
        {
          title: t.title,
          description: t.description,
          inputSchema,
          outputSchema,
          // Hints for the assistant's window. The limit is that no tool can do more, and not that a hint says so.
          annotations: {
            readOnlyHint: true,
            destructiveHint: false,
            idempotentHint: true,
            openWorldHint: false,
          },
        },
        (input) => {
          const answer = t.answer(t.input.parse(input));
          return {
            content: [{ type: 'text', text: JSON.stringify(answer) }],
            structuredContent: answer,
          };
        },
      );
    },
  };
}
