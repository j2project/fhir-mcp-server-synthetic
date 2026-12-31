import { Doors } from './Doors';
import { SESSION } from './session';
import { StepPage } from './StepPage';
import { AllSteps } from './Steps';
import { Icon, Shell, usePageTitle, useRoute } from './system';
import { useHeadingFirst } from './useHeadingFirst';
import { EXPLAINED, FIRST_LINE, STEP_WORDS, day, stepAt } from './words';

function Start() {
  return (
    <>
      <header className="intro">
        <div className="intro__what">
          <h1 tabIndex={-1}>
            Four questions an AI assistant may ask, and no way to change a record
          </h1>
          <p className="intro__lede">
            This is a small server for made-up health records. An assistant can connect to it, ask
            one of four fixed questions, and get an answer that names its records.
          </p>
        </div>
        <div className="intro__words">
          {EXPLAINED.map(([word, means]) => (
            <p key={word}>
              <strong>{word}</strong> {means}
            </p>
          ))}
        </div>
      </header>
      <Doors />
      <section className="start__steps stack" aria-labelledby="session">
        <h2 id="session">What the script asked, step by step</h2>
        <p className="muted">
          {SESSION.steps.length} steps, recorded from the real server, version{' '}
          {SESSION.server.version}, on {day(SESSION.recorded)}. Each shows the question, the answer
          and the log line. A test records them again and compares.
        </p>
        <AllSteps view="list" />
      </section>
    </>
  );
}

function Page() {
  const chosen = stepAt(useRoute(), SESSION.steps);
  usePageTitle('FHIR MCP Server', chosen ? STEP_WORDS[chosen.id].title : 'Four questions');
  useHeadingFirst(chosen?.id ?? '');
  return (
    <div className="page">
      <p className="first-line">
        <Icon name="code" size="s" />
        {FIRST_LINE}
      </p>
      {chosen ? <StepPage step={chosen} /> : <Start />}
    </div>
  );
}

export function App() {
  return (
    <Shell
      name="FHIR MCP Server"
      slug="fhir-mcp-server-synthetic"
      caseStudy={false}
      purpose="A server with four read-only questions an AI assistant may ask about made-up health records. This page shows a recorded session with it."
      tryThis={[
        'Choose a door and see the question, the answer and the log line.',
        'Look at the wall: what happens when the script asks for a change.',
        'Open the last step, where a note in the record tries to give orders.',
      ]}
      limits={[
        'The page replays a recording. It isn’t connected to a server, and no AI is running.',
        'Patients, results, notes and rules are made up. Nobody from the field has looked at them.',
        'Marking a text as a quote tells an assistant what it is. It can’t make the assistant ignore it.',
        'The server has no sign-in. It runs on one computer and only listens to that computer.',
      ]}
    >
      <Page />
    </Shell>
  );
}
