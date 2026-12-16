import Odometer from '../motion/Odometer';
import Words from '../motion/Words';
import Robot from '../backdrops/Robot';
import { formatTokens } from '../../data/format';
import StatGrid from './StatGrid';
import type { StatItem } from './StatGrid';
import { at } from './slide';
import type { SlideProps } from './slide';
import { lastWindow } from './window';
import './slides.css';

/**
 * Slide 8: the AI assistant (its own slide, owner 2026-12-05). Conversations extra-large, then
 * "…and the assistant did 945K tokens of work for you", then Requests and Assistants used (named in
 * the sub-label), over the window. A friendly outline robot waves behind, low on the right. The
 * story shows this slide only for a successful read with conversations (availability.ts); the
 * `a` guard below is for the type, not a state the story reaches.
 */
/** Joins a name's words with no-break spaces, so a long list wraps between names, never inside one. */
const keepWhole = (name: string) => name.replace(/ /g, '\u00a0');

export default function Ai({ story, headingId }: SlideProps) {
  const { aiUse } = story.stats;
  const a = aiUse.ok ? aiUse.value : undefined;
  const conversations = a ? a.conversations.toLocaleString('en-US') : '';
  const tokens = a && a.tokens > 0 ? formatTokens(a.tokens) : undefined;
  const stats: StatItem[] = a
    ? [
      { label: 'Requests', sub: 'Questions and tasks sent to the assistant', value: a.requests },
      ...(a.assistants.length > 0
        ? [{ label: 'Assistants used', sub: a.assistants.map(keepWhole).join(', '), value: a.assistants.length } as const]
        : []),
    ]
    : [];
  return (
    <div className="s s-ai">
      {a ? <Robot /> : null}
      <div className="s-inner s-scroll">
        <h2 id={headingId} className="eyebrow s-rise" style={at(0)}>
          {a ? `AI assistant · ${lastWindow(aiUse).replace(/^the /, '')}` : 'AI assistant'}
        </h2>
        {a ? (
          <>
            <p className="s-big s-step" style={at(1)} role="img" aria-label={`${conversations} AI conversations`}>
              {/* The wrapper carries the one accessible name; the number's own label stays out of the tree. */}
              <span aria-hidden="true"><Odometer text={conversations} /></span>
            </p>
            <p className="s-big-l s-rise" style={at(1)} aria-hidden="true">AI conversations</p>
            {tokens ? (
              <p className="lede s-step" style={at(2)}>
                <Words text={`…and the assistant did ${tokens} tokens of work for you.`} hl={[{ w: tokens, c: 'lime' }]} />
              </p>
            ) : null}
            <StatGrid items={stats} step={3} className="s-stats-two" />
          </>
        ) : null}
      </div>
    </div>
  );
}
