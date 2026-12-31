/** Four doors for the four questions. Where the fifth would be, there is a wall. */
import type { ReactNode } from 'react';
import { StepLink } from './Steps';
import { DOORS } from './words';

/** A door that stands a little open. The light behind it is the answer. */
function OpenDoor() {
  return (
    <svg className="door__art" viewBox="0 0 120 150" aria-hidden="true">
      <rect className="door__light" x="24" y="14" width="72" height="134" rx="3" />
      <path className="door__leaf" d="M24 14 70 26V138L24 148Z" />
      <circle className="door__knob" cx="61" cy="84" r="3.5" />
      <rect className="door__frame" x="24" y="14" width="72" height="134" rx="3" />
    </svg>
  );
}

const ROWS = [14, 33, 52, 71, 90, 110, 129];
/** The same frame, filled with bricks. */
function BrickedUp() {
  return (
    <svg className="door__art" viewBox="0 0 120 150" aria-hidden="true">
      <rect className="door__light" x="24" y="14" width="72" height="134" rx="3" />
      <path
        className="door__bricks"
        d={ROWS.map((y, i) => {
          const joints = i % 2 ? [36, 60, 84] : [48, 72];
          return `M24 ${String(y)}H96${joints.map((x) => `M${String(x)} ${String(y)}v19`).join('')}`;
        }).join('')}
      />
      <rect className="door__frame" x="24" y="14" width="72" height="134" rx="3" />
    </svg>
  );
}

function Place({
  tone,
  art,
  title,
  children,
  link,
}: {
  tone: 'supported' | 'stopped';
  art: ReactNode;
  title: string;
  children: ReactNode;
  link: ReactNode;
}) {
  return (
    <li className="door" data-tone={tone}>
      <div className="door__wall">{art}</div>
      <div className="door__words">
        <h3>{title}</h3>
        {children}
        {link}
      </div>
    </li>
  );
}

export function Doors() {
  return (
    <section aria-labelledby="doors" className="stack">
      <h2 id="doors">What an assistant may ask</h2>
      <ul className="doors j-card">
        {DOORS.map((d) => (
          <Place
            key={d.tool}
            tone="supported"
            art={<OpenDoor />}
            title={d.title}
            link={
              <StepLink to={d.step} name={`See it asked: ${d.title}`} className="door__go">
                See it asked
              </StepLink>
            }
          >
            <code>{d.tool}</code>
            <p className="small">{d.gives}</p>
          </Place>
        ))}
        <Place
          tone="stopped"
          art={<BrickedUp />}
          title="Change a record"
          link={
            <StepLink to="change" name="See it refused: Change a record" className="door__go">
              See it refused
            </StepLink>
          }
        >
          <p className="door__no">No door here</p>
          <p className="small">
            The server has no tool for it, so there is nothing a text could switch on.
          </p>
        </Place>
      </ul>
    </section>
  );
}
