import { useEffect, useState } from 'react';
import { YEAR } from '../config';
import type { Progress, StepId } from '../data/load';
import { LOAD_STEPS, LOADING_LINES, ROTATE_MS, SLOW_NOTE } from './loadingCopy';

interface Props {
  progress?: Progress;
  slow: boolean;
  /** The latest detail each step reported; finished steps keep theirs. */
  details: Partial<Record<StepId, string>>;
}

type StepState = 'done' | 'now' | 'todo';

const STATE_TEXT: Record<StepState, string> = { done: 'Done: ', now: 'In progress: ', todo: 'Waiting: ' };

export default function Loading({ progress, slow, details }: Props) {
  const [line, setLine] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setLine((i) => (i + 1) % LOADING_LINES.length), ROTATE_MS);
    return () => clearInterval(id);
  }, []);

  const done = progress?.done ?? [];
  const stateOf = (id: StepId): StepState => {
    if (done.includes(id)) return 'done';
    return progress?.step === id ? 'now' : 'todo';
  };

  return (
    <main className="loading" aria-busy="true">
      <div className="loading-inner">
        <p className="eyebrow">Cribl Wrapped</p>
        <h1 className="loading-title">Wrapping your {YEAR}</h1>
        <p className="loading-line" key={line} aria-hidden="true">{LOADING_LINES[line]}</p>
        <div
          className="loading-bar"
          role="progressbar"
          aria-label="Loading your year"
          aria-valuemin={0}
          aria-valuemax={LOAD_STEPS.length}
          aria-valuenow={done.length}
        >
          <span style={{ transform: `scaleX(${done.length / LOAD_STEPS.length})` }} />
        </div>
        <ol className="loading-steps">
          {LOAD_STEPS.map((s) => {
            const state = stateOf(s.id);
            const detail = state === 'todo' ? undefined : details[s.id];
            return (
              <li key={s.id} className={state}>
                <span className="mark" aria-hidden="true">{state === 'done' ? '✓' : ''}</span>
                <span className="sr-only">{STATE_TEXT[state]}</span>
                <span>
                  {s.label}
                  {detail && <span className="detail"> · {detail}</span>}
                </span>
              </li>
            );
          })}
        </ol>
        <div role="status">{slow && <p className="loading-note">{SLOW_NOTE}</p>}</div>
      </div>
    </main>
  );
}
