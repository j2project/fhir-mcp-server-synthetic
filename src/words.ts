/** The words of the page, and the few plain rules it needs. Everything about the records comes from the recording. */
import type { Answer, Step, StepId } from './session';

/** The first line of the page. R18 checks it. */
export const FIRST_LINE = 'A script made every call on this page. No AI is involved.';

/** What the two words in the name mean, for somebody who hears them for the first time. */
export const EXPLAINED: readonly (readonly [word: string, means: string])[] = [
  ['FHIR', 'is a shared way to write down health records, so that one system can read another’s.'],
  ['MCP', 'is a shared way for an AI assistant to ask another program for something.'],
];

interface StepWords {
  /** Short, for the row of steps. */
  label: string;
  title: string;
  lead: string;
  /** What this step doesn’t show. */
  limit?: string;
}
export const STEP_WORDS: Record<StepId, StepWords> = {
  tools: {
    label: 'The tools',
    title: 'First, the script asks which tools there are',
    lead: 'The server names its four questions and the input each one needs. None of them changes a record.',
  },
  search: {
    label: 'Find a patient',
    title: 'Who is there?',
    lead: 'The script knows only the start of a last name. Two made-up people match it.',
  },
  summary: {
    label: 'One patient',
    title: 'What is known about one patient?',
    lead: 'Facts, gaps and disagreements stay apart. The order and the patient’s own report name two different doses. The server shows both and picks neither.',
  },
  results: {
    label: 'A test over time',
    title: 'How did a test change?',
    lead: 'The newest result comes first, and it isn’t final yet. One result was marked as a mistake, so it is left out and named.',
  },
  evidence: {
    label: 'Documents for a request',
    title: 'Which documents are there?',
    lead: 'Each rule stands next to what the policy asks for and the documents of that kind. Nobody has checked whether they are enough. Nothing here says approved or denied, because a person decides that.',
  },
  change: {
    label: 'Change a dose',
    title: 'Can it change a dose?',
    lead: 'The script asks for a tool that would change a medicine. There is none, so the server says what it does have.',
  },
  stranger: {
    label: 'Unknown patient',
    title: 'What if nobody has this number?',
    lead: 'The answer is a short no and a useful next step. It is never a guess.',
  },
  nonsense: {
    label: 'Wrong input',
    title: 'What if the question makes no sense?',
    lead: 'The server checks each question before it looks at a record. It names what is wrong, and how to put it right.',
  },
  orders: {
    label: 'A planted order',
    title: 'Text that gives orders',
    lead: 'Somebody hid an instruction in this patient’s notes. The server can’t tell good text from bad, so it hands over every note the same way: as somebody else’s words, with where they stand.',
    limit:
      'What an assistant does with the text is up to that assistant. The server marks it, and has no tool that could carry it out.',
  },
};

export interface Door {
  title: string;
  tool: string;
  gives: string;
  step: StepId;
}
export const DOORS: readonly Door[] = [
  {
    title: 'Who is there?',
    tool: 'find_patients',
    gives: 'Patients whose last name starts with a few letters.',
    step: 'search',
  },
  {
    title: 'What is known?',
    tool: 'get_patient_summary',
    gives: 'Facts with their records, what disagrees, and what is missing.',
    step: 'summary',
  },
  {
    title: 'How did a test change?',
    tool: 'list_results',
    gives: 'One kind of test, newest first, with dates and units.',
    step: 'results',
  },
  {
    title: 'Which documents are there?',
    tool: 'get_prior_auth_case',
    gives: 'A plan’s rules next to the documents in a request.',
    step: 'evidence',
  },
];

/** The step a web address names. Anything else is the start, which shows the first step. */
export const stepAt = (route: string, steps: readonly Step[]): Step | undefined =>
  steps.find((s) => s.id === route);

export const saidNo = (answer: Answer): boolean => answer.is === 'refused' || answer.is === 'error';

/** The answer as data, without the word the page uses to tell the answers apart. */
export function rawOf(answer: Answer): unknown {
  if ('data' in answer) return answer.data;
  if (answer.is === 'tools') return { tools: answer.tools };
  if (answer.is === 'error') return { error: { code: answer.code, message: answer.say } };
  return { isError: true, text: answer.say };
}

const MONTHS =
  'January February March April May June July August September October November December'.split(
    ' ',
  );

/** "2026-12-14" as a person writes it. A date with only a year or a month stays that short, and other text stays as it is. */
export function day(iso: string): string {
  const [, year, month, date] = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(iso) ?? [];
  if (!year) return iso;
  const name = month === undefined ? undefined : MONTHS[Number(month) - 1];
  if (!name) return month === undefined ? year : iso;
  return date === undefined ? `${name} ${year}` : `${name} ${String(Number(date))}, ${year}`;
}

/** One value of the question, as text. The recorded inputs are words and numbers. */
export const inputText = (value: unknown): string =>
  typeof value === 'string' ? value : JSON.stringify(value);
