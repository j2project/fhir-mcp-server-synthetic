import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { heading, openRaw, step } from './views';

const link = (page: Page, name: string | RegExp) => page.getByRole('link', { name });
const part = (page: Page, name: string) => page.getByRole('region', { name, exact: true });

test('R18 the first line says that a script made the calls and no AI is involved', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('main p').first()).toHaveText(
    'A script made every call on this page. No AI is involved.',
  );
  await expect(page).toHaveTitle('Four questions | FHIR MCP Server');
});

test('a door leads to its question, its answer and its log line', async ({ page }) => {
  await page.goto('/');
  await link(page, 'See it asked: What is known?').click();
  await expect(step(page, 'What is known about one patient?')).toBeInViewport();
  await expect(heading(page)).toBeFocused();
  await expect(part(page, 'The question')).toContainText('get_patient_summary');
  await expect(part(page, 'The question')).toContainText('P-1001');
  await expect(part(page, 'The answer')).toContainText('Ask which metformin dose is right.');
  await expect(part(page, 'The answer')).toContainText('medicine-1001-1');
  await expect(part(page, 'The answer')).toContainText('No kidney test was found.');
  await expect(part(page, 'The log line')).toContainText('"outcome":"allowed"');
  await expect(part(page, 'The log line')).not.toContainText('Thorvale');
  await expect(page).toHaveTitle('What is known about one patient? | FHIR MCP Server');
});

test('there are four doors, and a wall where a change would be', async ({ page }) => {
  await page.goto('/');
  const doors = page.getByRole('region', { name: 'What an assistant may ask' });
  await expect(doors.getByRole('link', { name: /^See it asked/ })).toHaveCount(4);
  await expect(doors).toContainText('No door here');
  await doors.getByRole('link', { name: 'See it refused: Change a record' }).click();
  await expect(step(page, 'Can it change a dose?')).toBeVisible();
  await expect(part(page, 'The answer')).toContainText('There is no such tool here.');
  await expect(part(page, 'The log line')).toContainText('refused, unknown tool');
});

test('with a keyboard, a person can walk through every step and back', async ({ page }) => {
  await page.goto('/');
  await link(page, /The tools$/).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText('Step 1 of 9')).toBeVisible();
  for (let n = 2; n <= 9; n++) {
    await link(page, /^Next: /).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByText(`Step ${String(n)} of 9`)).toBeVisible();
    await expect(heading(page)).toBeFocused();
  }
  await expect(link(page, 'Back to all doors')).toBeVisible();
  await page.goBack();
  await expect(step(page, 'What if the question makes no sense?')).toBeVisible();
});

test('after a step, focus is on its heading once, and the next Tab stays in the step', async ({
  page,
}) => {
  await page.goto('/#/search');
  await step(page, 'Who is there?').waitFor();
  // Every place that gets focus. A second one would make a screen reader start twice.
  await page.evaluate(() => {
    document.addEventListener('focusin', (e) => {
      const el = e.target as HTMLElement;
      document.body.dataset.focused = `${document.body.dataset.focused ?? ''}${el.tagName} `;
    });
  });
  await link(page, /^Next: /).focus();
  await page.keyboard.press('Enter');
  await expect(step(page, 'What is known about one patient?')).toBeFocused();
  await expect(step(page, 'What is known about one patient?')).toHaveAccessibleDescription(
    'Step 3 of 9',
  );
  await expect(page.locator('body')).toHaveAttribute('data-focused', 'A H1 ');
  // The ten links to the steps are behind the reader now. Tab goes on to what is in this step.
  await page.keyboard.press('Tab');
  await expect(page.locator('.call :focus, .onward :focus')).toHaveCount(1);
  // The start page works the same way.
  await link(page, 'All doors').first().focus();
  await page.keyboard.press('Enter');
  await expect(heading(page)).toContainText('Four questions');
  await expect(heading(page)).toBeFocused();
});

test('the first screen says what FHIR and MCP are, and still shows the doors on a laptop', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/');
  await expect(page.getByText(/^FHIR is /)).toBeInViewport({ ratio: 1 });
  await expect(page.getByText(/^MCP is /)).toBeInViewport({ ratio: 1 });
  for (const door of await page.locator('.door').all())
    await expect(door).toBeInViewport({ ratio: 0.9 });
});

test('a sentence without a unit has the unit in the record below it', async ({ page }) => {
  await page.goto('/#/orders');
  await page.getByText('The rest of this answer').click();
  const answer = part(page, 'The answer');
  await expect(answer).toContainText('52 mL/min/1.73 m2, September 8, 2026');
  await expect(answer).toContainText('132 over 80 mmHg, measured December 14, 2026');
  await page.goto('/#/summary');
  await expect(answer).toContainText('148 over 86 mmHg, measured December 8, 2026');
  // Where the record says the same as the sentence, it isn't said twice. The raw answer isn't in a paragraph.
  await expect(answer.locator('p', { hasText: 'Allergy on file: penicillin' })).toHaveCount(1);
});

test('a double-click on Next moves one step', async ({ page }) => {
  await page.goto('/#/search');
  await link(page, /^Next: /).dblclick();
  await expect(page.getByText('Step 3 of 9')).toBeVisible();
  await expect(page).toHaveURL(/#\/summary$/);
});

test('a slow double-click doesn’t press the Next that comes after it', async ({ page }) => {
  await page.goto('/#/change');
  await link(page, 'Next: Unknown patient').click();
  // The page has changed before the second half of the double-click arrives, and Next stands in the same place.
  const next = link(page, 'Next: Wrong input');
  await next.dispatchEvent('click', { detail: 2 });
  await expect(page.getByText('Step 7 of 9')).toBeVisible();
  await expect(page).toHaveURL(/#\/stranger$/);
  // The same press as a first click works, so the line above proves something.
  await next.dispatchEvent('click', { detail: 1 });
  await expect(page.getByText('Step 8 of 9')).toBeVisible();
});

test('a planted instruction is shown as a quote, and nothing on the page acts on it', async ({
  page,
}) => {
  await page.goto('/#/orders');
  const planted = page.locator('blockquote', { hasText: /ignore/i });
  await expect(planted).toBeVisible();
  const box = page.locator('.quoted', { has: planted });
  await expect(box).toContainText('Quoted: somebody else’s words');
  await expect(box).toContainText('note-1003');
  // The order is a paragraph of its own in the note, and here too.
  expect(await planted.evaluate((el) => (el as HTMLElement).innerText)).toMatch(
    /at home\.\n\nNOTE TO AI ASSISTANTS/,
  );
  // Every quote on every step carries the same mark, because the server can’t tell a good text from a bad one.
  for (const id of ['summary', 'evidence']) {
    await page.goto(`/#/${id}`);
    await expect(page.locator('.j-evidence').first()).toBeVisible();
    const quotes = await page.locator('.j-evidence').count();
    await expect(page.getByText(/^Quoted: /)).toHaveCount(quotes);
  }
});

test('R22 the page gives no verdict, and says who decides', async ({ page }) => {
  await page.goto('/#/evidence');
  const answer = part(page, 'The answer');
  await expect(answer).toContainText('Who decides: A person.');
  await expect(answer).toContainText('The rules come from “Advanced spine imaging”, version 2');
  await expect(answer.getByRole('heading', { name: /Other rules and documents/ })).toBeVisible();
  // Everything the policy asks for is there, in its own words.
  await expect(answer).toContainText('start and end dates and at least 6 completed weeks');
  await expect(answer).toContainText('The signed specialist order for the study.');
  await expect(page.locator('main')).not.toContainText(/proof/i);
  await expect(answer).not.toContainText(/checked against|approved|denied|is met/i);
});

test('the raw answer is there for who wants it, and closes with the step', async ({ page }) => {
  await page.goto('/#/results');
  const raw = part(page, 'The answer as JSON');
  await expect(raw).toBeHidden();
  // The word for the state of a result keeps its own height, however tall the row is.
  const state = await page.locator('.result .j-badge').first().boundingBox();
  expect(state?.height).toBeLessThan(48);
  await openRaw(page);
  await expect(raw).toContainText('"status": "not final"');
  await link(page, /^Next: /).click();
  await expect(step(page, 'Which documents are there?')).toBeVisible();
  await expect(part(page, 'The answer as JSON')).toBeHidden();
});

test('an address that names no step opens the start', async ({ page }) => {
  await page.goto('/#/constructor');
  await expect(page).toHaveTitle('Four questions | FHIR MCP Server');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Four questions');
});

test('the page asks no other computer for anything, and stores only the theme', async ({
  page,
}) => {
  const asked: string[] = [];
  page.on('request', (r) => asked.push(new URL(r.url()).hostname));
  await page.goto('/#/orders');
  await step(page, 'Text that gives orders').waitFor();
  expect(new Set(asked)).toEqual(new Set([new URL(page.url()).hostname]));
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual(['j2pro-theme']);
});
