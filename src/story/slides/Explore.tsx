import Chars from '../motion/Chars';
import Rocket from '../backdrops/Rocket';
import type { ExploreItem } from '../../rules/explore';
import { at } from './slide';
import type { SlideProps } from './slide';
import { exploreWindow } from './window';
import './slides.css';

interface ExploreProps extends SlideProps {
  items: ExploreItem[];
}

/**
 * Still to explore (spec "Still to explore"): up to seven products not used yet, each with its
 * name, line and a Docs link that opens in a new tab (owner, 2026-12-05: Docs only for now). A
 * short window is labelled with its real coverage. Kumquat, never red. An outline rocket lifts off
 * in the art band below (`.s-art`, ruling R30). The story shows this slide only with items.
 */
export default function Explore({ headingId, items }: ExploreProps) {
  return (
    <div className="s s-explore s-art">
      <Rocket />
      <div className="s-inner s-inner-wide s-scroll">
        <h2 id={headingId} className="eyebrow s-rise" style={at(0)}>Still to explore</h2>
        <p className="s-explore-hero s-step" style={at(1)}>
          <Chars text="Your next adventure" gradient />
        </p>
        <ul className="s-explore-list">
          {items.map((item, i) => {
            const win = exploreWindow(item);
            return (
              <li key={item.id} className="s-row s-explore-item" style={at(2, i)}>
                <span className="s-explore-text">
                  <span className="s-explore-name">{item.name}</span>
                  <span className="s-explore-line">
                    {item.line}
                    {win ? <span className="s-explore-win"> {win}</span> : null}
                  </span>
                </span>
                <a className="s-explore-docs" href={item.docs} target="_blank" rel="noopener">
                  <span className="sr-only">{item.name} </span>Docs
                  <span className="sr-only"> (opens in a new tab)</span>
                  <span className="s-explore-arrow" aria-hidden="true"> ↗</span>
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
