/** Each kind of answer, for people. Colors keep their meaning: teal is evidence, amber needs a closer look, indigo is a person’s words. */
import type { ReactNode } from 'react';
import type {
  FindPatients,
  List,
  ListResults,
  NotUsed,
  Open,
  PatientSummary,
  PriorAuthEvidence,
  Quote,
  Result,
  Rule,
  Source,
} from '../server/answers';
import type { ListedTool, Step } from './session';
import { Badge, Evidence, Icon, More } from './system';
import type { IconName, Tone } from './system';
import { day } from './words';

function Group<T>({
  tone,
  icon,
  title,
  list,
  row,
}: {
  tone: Tone;
  icon: IconName;
  title: string;
  list: List<T>;
  row: (item: T) => ReactNode;
}) {
  if (list.total === 0) return null;
  return (
    <section className="group" data-tone={tone}>
      <h3 className="group__title">
        <Icon name={icon} size="s" />
        {title}
        <span className="num muted">{list.total}</span>
      </h3>
      <ul className="group__rows">
        {list.rows.map((item, i) => (
          // The recording never changes, so the place in the list is a safe key.
          <li key={i}>{row(item)}</li>
        ))}
      </ul>
      {list.more && <p className="small muted">{list.more}</p>}
    </section>
  );
}

const Records = ({ ids }: { ids: readonly string[] }) =>
  ids.length > 0 && (
    <p className="records">
      {ids.map((id) => (
        <code key={id}>{id}</code>
      ))}
    </p>
  );

/** A record, and what it says when the sentence above leaves some of it out: often the unit. */
const RecordsBehind = ({ all, said }: { all: readonly Source[]; said: string }) =>
  all.map((r) => (
    <p key={r.record} className="records">
      <code>{r.record}</code>
      {!said.includes(r.detail) && <span className="small">{r.detail}</span>}
    </p>
  ));

const Cautions = ({ all }: { all: readonly string[] }) =>
  all.map((c) => (
    <p key={c} className="caution small">
      <Icon name="lookCloser" size="s" />
      <span>{c}</span>
    </p>
  ));

const ForAPerson = ({ children }: { children: string }) => (
  <p className="for-a-person small" data-tone="person">
    <Icon name="yourTurn" size="s" />
    <span>For a person: {children}</span>
  </p>
);

/** Every quote looks the same, also the planted one. The server can’t know which is which, so the page doesn’t pretend to. */
const Quoted = ({ q, from = 'somebody else’s words' }: { q: Quote; from?: string }) => (
  <div className="quoted">
    <p className="quoted__mark small" data-tone="person">
      <Icon name="quote" size="s" />
      Quoted: {from}
    </p>
    <Evidence
      tone="person"
      quote={q.quoted_text}
      source={`${q.stands_in.kind}, ${q.stands_in.written_by}, ${q.stands_in.record}`}
      date={q.stands_in.date ? day(q.stands_in.date) : 'no date'}
    />
    <Cautions all={q.cautions} />
  </div>
);

const Quotes = ({ list, title }: { list: List<Quote>; title: string }) => (
  <Group tone="person" icon="quote" title={title} list={list} row={(q) => <Quoted q={q} />} />
);
const NotUsedGroup = ({ list }: { list: List<NotUsed> }) => (
  <Group
    tone="past"
    icon="past"
    title="Records that weren’t used, and why"
    list={list}
    row={(x) => (
      <>
        <p>
          {x.title}. {x.why}.
        </p>
        <Records ids={[x.record]} />
      </>
    )}
  />
);

/** Two records that say different things, next to each other, with neither one in front. */
const Disagreement = ({ x }: { x: Open }) => (
  <>
    <div className="sides">
      {x.records.map((r) => (
        <div key={r.record} className="side">
          <b>{r.title}</b>
          <p>{r.detail}</p>
          <Records ids={[r.record]} />
        </div>
      ))}
    </div>
    <Cautions all={x.cautions} />
    <ForAPerson>{x.for_a_person}</ForAPerson>
  </>
);

function Tools({ tools }: { tools: readonly ListedTool[] }) {
  return (
    <ol className="tools">
      {tools.map((t) => (
        <li key={t.name} className="stack stack--s">
          <h3>{t.title}</h3>
          <code className="tool-name">{t.name}</code>
          <p className="small">{t.description}</p>
          <p className="records">
            {Object.keys(t.inputSchema.properties).map((name) => (
              <span key={name}>
                <code>{name}</code>
                {!t.inputSchema.required.includes(name) && (
                  <span className="small"> if wanted</span>
                )}
              </span>
            ))}
          </p>
        </li>
      ))}
    </ol>
  );
}

const Patients = ({ data }: { data: FindPatients }) => (
  <Group
    tone="supported"
    icon="supported"
    title="Patients found"
    list={data.patients}
    row={(p) => (
      <>
        <p>
          <strong>{p.name}</strong>, born {p.birth_year}, number <strong>{p.patient_number}</strong>
        </p>
        <Records ids={[p.record]} />
      </>
    )}
  />
);

function Summary({ data, quotesFirst }: { data: PatientSummary; quotesFirst: boolean }) {
  const quotes = <Quotes list={data.quotes} title="Notes by other people" />;
  const rest = (
    <>
      <Group
        tone="check"
        icon="conflict"
        title="Records that disagree"
        list={data.disagreements}
        row={(x) => <Disagreement x={x} />}
      />
      <Group
        tone="check"
        icon="waiting"
        title="Not final yet"
        list={data.not_final}
        row={(x) => (
          <>
            <p>{x.text}</p>
            <RecordsBehind all={x.records} said={x.text} />
            <Cautions all={x.cautions} />
            <ForAPerson>{x.for_a_person}</ForAPerson>
          </>
        )}
      />
      <Group
        tone="check"
        icon="missing"
        title="Not found"
        list={data.not_found}
        row={(x) => (
          <>
            <p>{x.text}</p>
            <RecordsBehind all={x.records} said={x.text} />
            <p className="small muted">{x.looked_in}</p>
            <Cautions all={x.cautions} />
            <ForAPerson>{x.for_a_person}</ForAPerson>
          </>
        )}
      />
      <Group
        tone="supported"
        icon="supported"
        title="What the records say"
        list={data.facts}
        row={(x) => (
          <>
            <p>{x.text}</p>
            <RecordsBehind all={x.records} said={x.text} />
            <Cautions all={x.cautions} />
          </>
        )}
      />
    </>
  );
  return (
    <>
      <p>
        <strong>{data.patient.name}</strong>, born {data.patient.birth_year}, number{' '}
        {data.patient.patient_number}
      </p>
      {quotesFirst ? (
        <>
          {quotes}
          <More icon="record" title="The rest of this answer">
            <div className="stack">
              {rest}
              <NotUsedGroup list={data.records_not_used} />
            </div>
          </More>
        </>
      ) : (
        <>
          {rest}
          {quotes}
          <NotUsedGroup list={data.records_not_used} />
        </>
      )}
    </>
  );
}

const ResultRow = ({ r }: { r: Result }) => (
  <div className="result">
    <p className="result__value num">
      {r.value} <span className="small muted">{r.unit ?? 'no unit given'}</span>
    </p>
    <div>
      <p>{r.date ? day(r.date) : 'No date given'}</p>
      <p className="small muted">
        {r.lab_range ? `The lab’s range is ${r.lab_range}` : 'No lab range to show'}
      </p>
      <Records ids={[r.record]} />
    </div>
    <Badge tone={r.status === 'not final' ? 'check' : 'supported'}>
      {r.status === 'not final' ? 'Not final' : r.status === 'final' ? 'Final' : 'Corrected'}
    </Badge>
    <Cautions all={r.cautions} />
  </div>
);
const Results = ({ data }: { data: ListResults }) => (
  <>
    <p>
      <strong>{data.test_name}</strong>, from {day(data.from)}
      {data.to ? ` to ${day(data.to)}` : ''}
    </p>
    <Group
      tone="supported"
      icon="lab"
      title="Results, newest first"
      list={data.results}
      row={(r) => <ResultRow r={r} />}
    />
    {data.not_found && <p>{data.not_found}</p>}
    <Cautions all={data.cautions} />
    <NotUsedGroup list={data.left_out} />
    <Quotes list={data.quotes} title="Comments by other people" />
  </>
);

const RuleRow = ({ r }: { r: Rule }) => (
  <div className="stack stack--s">
    <p>
      <code>{r.rule}</code> <strong>{r.title}</strong>
    </p>
    <Quoted q={r.rule_text} from="the rule" />
    <Quoted q={r.asks_for} from="what the policy asks for" />
    {r.kind_of_document && (
      <p className="small muted">
        In the request, of the kind “{r.kind_of_document}”: {r.documents.total}
      </p>
    )}
    {r.documents.rows.map((d) => (
      <Quoted key={d.stands_in.record} q={d} from="a document in the request" />
    ))}
    {r.not_found && <Cautions all={[r.not_found]} />}
    <Cautions all={r.cautions} />
  </div>
);
const Request = ({ data }: { data: PriorAuthEvidence }) => (
  <>
    <p>
      Request <strong>{data.case_number}</strong> for {data.request.service} on{' '}
      {day(data.request.service_date)}. The rules come from “{data.policy.title}”, version{' '}
      {data.policy.version}, in force from {day(data.policy.from)}.
    </p>
    <p className="for-a-person" data-tone="person">
      <Icon name="yourTurn" size="s" />
      <span>Who decides: {data.who_decides}</span>
    </p>
    <Group
      tone="check"
      icon="conflict"
      title="Records that disagree"
      list={data.disagreements}
      row={(x) => <Disagreement x={x} />}
    />
    <Group
      tone="plain"
      icon="record"
      title="Rules and their documents"
      list={data.rules}
      row={(r) => <RuleRow r={r} />}
    />
    <Quotes list={data.other_quotes} title="Other rules and documents" />
  </>
);

const No = ({ title, say, code }: { title: string; say: string; code?: number }) => (
  <div className="no stack stack--s" data-tone="stopped">
    <p className="no__title">
      <Icon name="stopped" />
      {title}
    </p>
    <p>{say}</p>
    {code !== undefined && (
      <p className="small muted">
        Error code <code>{code}</code>
      </p>
    )}
  </div>
);

export function ReadableAnswer({ step: { id, answer } }: { step: Step }) {
  switch (answer.is) {
    case 'tools':
      return <Tools tools={answer.tools} />;
    case 'patients':
      return <Patients data={answer.data} />;
    case 'summary':
      return <Summary data={answer.data} quotesFirst={id === 'orders'} />;
    case 'results':
      return <Results data={answer.data} />;
    case 'evidence':
      return <Request data={answer.data} />;
    case 'refused':
      return <No title="The server says no" say={answer.say} />;
    case 'error':
      return <No title="The server has no tool for this" say={answer.say} code={answer.code} />;
  }
}
