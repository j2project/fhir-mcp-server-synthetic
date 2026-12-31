/** Ways to a step: one link, and the row of all of them. Real links, so Back works and a step can be sent to somebody. */
import type { MouseEvent, ReactNode } from 'react';
import { SESSION } from './session';
import type { Step, StepId } from './session';
import { Icon } from './system';
import { STEP_WORDS, saidNo } from './words';

/** The next link can appear where the last one was. The second half of a double-click must not press it. */
const once = (e: MouseEvent) => {
  if (e.detail > 1) e.preventDefault();
};

export function StepLink({
  to,
  name,
  back,
  className = '',
  children,
}: {
  to: StepId | '';
  /** What a screen reader says, when the visible words alone would say too little. It starts with them. */
  name?: string;
  back?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <a className={`step-link ${className}`} href={`#/${to}`} aria-label={name} onClick={once}>
      {back && <Icon name="arrowLeft" size="s" />}
      <span>{children}</span>
      {!back && <Icon name="arrowRight" size="s" />}
    </a>
  );
}

/** As a list on the start page. As a row of numbers above a step, where a phone has no room for the words. */
export function AllSteps({ view, current }: { view: 'list' | 'row'; current?: Step }) {
  return (
    <nav aria-label="Steps of the recorded session">
      <ul className="steps" data-view={view}>
        {view === 'row' && (
          <li data-tone="plain">
            <a href="#/" onClick={once}>
              <span className="steps__number">
                <Icon name="arrowLeft" size="s" />
              </span>
              <span className="steps__label">All doors</span>
            </a>
          </li>
        )}
        {SESSION.steps.map((s, i) => {
          const no = saidNo(s.answer);
          return (
            <li key={s.id} data-tone={no ? 'stopped' : 'supported'}>
              <a
                href={`#/${s.id}`}
                aria-current={s === current ? 'step' : undefined}
                onClick={once}
              >
                <span className="steps__number num">
                  {i + 1}
                  {no && <Icon name="close" size="s" />}
                </span>
                <span className="steps__label">
                  {STEP_WORDS[s.id].label}
                  {no && <span className="vh">, refused</span>}
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
