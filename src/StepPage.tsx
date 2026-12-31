/** One step of the recorded session: the question, the answer and the log line side by side. */
import type { ReactNode } from 'react';
import { ReadableAnswer } from './Answers';
import { SESSION } from './session';
import type { Step } from './session';
import { AllSteps, StepLink } from './Steps';
import { Facts, Icon, More, Note } from './system';
import type { IconName } from './system';
import { STEP_WORDS, inputText, rawOf } from './words';

function Part({
  icon,
  title,
  side,
  children,
}: {
  icon: IconName;
  title: string;
  side?: boolean;
  children: ReactNode;
}) {
  return (
    <section className={`part ${side ? 'part--side' : 'part--answer'}`} aria-label={title}>
      <h2 className="part__title">
        <Icon name={icon} size="s" />
        {title}
      </h2>
      {children}
    </section>
  );
}

function Question({ call }: { call: Step['call'] }) {
  if (!call)
    return (
      <>
        <code className="tool-name">tools/list</code>
        <p className="small muted">This asks what the server can do. It needs no input.</p>
      </>
    );
  return (
    <>
      <code className="tool-name">{call.tool}</code>
      <Facts
        items={Object.entries(call.input).map(([name, value]) => [
          name,
          <q key={name}>{inputText(value)}</q>,
        ])}
      />
    </>
  );
}

function LogLine({ log }: { log: Step['log'] }) {
  if (!log)
    return (
      <p className="small muted">
        None. Asking which tools there are touches no record. Every call to a tool leaves a line.
      </p>
    );
  return (
    <>
      <Facts
        items={[
          ['Outcome', log.why ? `${log.outcome}, ${log.why}` : log.outcome],
          ['Number', log.number ?? 'none'],
          ['Took', `${String(log.ms)} ms`],
        ]}
      />
      <code className="log-line">{JSON.stringify(log)}</code>
      <p className="small muted">No name and no answer goes into the log.</p>
    </>
  );
}

export function StepPage({ step }: { step: Step }) {
  const words = STEP_WORDS[step.id],
    at = SESSION.steps.indexOf(step),
    before = SESSION.steps[at - 1],
    after = SESSION.steps[at + 1];
  return (
    // The key closes what was open in the step before.
    <article key={step.id} className="step">
      <AllSteps view="row" current={step} />
      <header className="step__head">
        <p id="place" className="small muted num">
          Step {at + 1} of {SESSION.steps.length}
        </p>
        <h1 tabIndex={-1} aria-describedby="place">
          {words.title}
        </h1>
        <p>{words.lead}</p>
      </header>
      <div className="call">
        <Part side icon="question" title="The question">
          <Question call={step.call} />
        </Part>
        <Part icon="record" title="The answer">
          <ReadableAnswer step={step} />
          {words.limit && (
            <Note tone="check">
              <span>{words.limit}</span>
            </Note>
          )}
          <More icon="code" title="The same answer as data (JSON)">
            <pre
              className="raw"
              data-scrolls
              role="region"
              aria-label="The answer as JSON"
              // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- it scrolls, and a keyboard has to reach what scrolls
              tabIndex={0}
            >
              {JSON.stringify(rawOf(step.answer), null, 2)}
            </pre>
          </More>
        </Part>
        <Part side icon="history" title="The log line">
          <LogLine log={step.log} />
        </Part>
      </div>
      <nav className="onward" aria-label="Back and forward">
        {before ? (
          <StepLink to={before.id} back>
            Back: {STEP_WORDS[before.id].label}
          </StepLink>
        ) : (
          <StepLink to="" back>
            Back: All doors
          </StepLink>
        )}
        {after ? (
          <StepLink to={after.id} className="step-link--strong">
            Next: {STEP_WORDS[after.id].label}
          </StepLink>
        ) : (
          <StepLink to="" className="step-link--strong">
            Back to all doors
          </StepLink>
        )}
      </nav>
    </article>
  );
}
