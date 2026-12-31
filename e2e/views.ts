import type { Page } from '@playwright/test';

/** Every screen and state a person can meet. The accessibility, layout and picture scripts all use this list. */
export interface View {
  name: string;
  path: string;
  go?: (page: Page) => Promise<void>;
}

export const heading = (page: Page) => page.getByRole('heading', { level: 1 });

/** Waits for the step to be on screen, because the page moves there by itself. */
export const step = (page: Page, title: string) =>
  page.getByRole('heading', { level: 1, name: title, exact: true });

export const openRaw = (page: Page) => page.getByText('The same answer as data (JSON)').click();

const at = (name: string, id: string, title: string): View => ({
  name,
  path: `/#/${id}`,
  go: (p) => step(p, title).waitFor(),
});

export const VIEWS: readonly View[] = [
  { name: 'Four questions', path: '/' },
  at('The tools', 'tools', 'First, the script asks which tools there are'),
  at('Find a patient', 'search', 'Who is there?'),
  at('One patient', 'summary', 'What is known about one patient?'),
  at('A test over time', 'results', 'How did a test change?'),
  at('Documents for a request', 'evidence', 'Which documents are there?'),
  at('No tool for a change', 'change', 'Can it change a dose?'),
  at('Unknown patient', 'stranger', 'What if nobody has this number?'),
  at('Wrong input', 'nonsense', 'What if the question makes no sense?'),
  at('Text that gives orders', 'orders', 'Text that gives orders'),
  {
    name: 'Everything open',
    path: '/#/orders',
    go: async (p) => {
      await p.getByText('The rest of this answer').click();
      await openRaw(p);
    },
  },
  {
    name: 'About',
    path: '/',
    go: (p) => p.getByRole('button', { name: 'About this prototype' }).click(),
  },
];
