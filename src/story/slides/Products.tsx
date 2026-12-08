import Words from '../motion/Words';
import { Nudges } from '../Nudge';
import { LOGOS } from '../../art/logos';
import { products } from '../../rules/products';
import { at } from './slide';
import type { SlideProps } from './slide';
import './slides.css';

/**
 * Slide 9: products in use, as the official logos: used products first and bright, the rest dim. All
 * 8 always show; a product whose read failed is dimmed too (not counted as used, and its screen-reader
 * label says "not confirmed", never "not in use").
 * Insights and Guard have only a mark, so their name sits beside it. Bot Buddy's nudge comes last.
 */
export default function Products({ story, headingId }: SlideProps) {
  const all = products(story.stats);
  const shown = all.map((p) => ({ name: p.name, used: p.used.ok && p.used.value, known: p.used.ok }));
  const ordered = [...shown.filter((p) => p.used), ...shown.filter((p) => !p.used)];
  const n = shown.filter((p) => p.used).length;
  const anyKnown = shown.some((p) => p.known);
  return (
    <div className="s s-products">
      <div className="s-inner s-inner-wide">
        <h2 id={headingId} className="eyebrow s-rise" style={at(0)}>Products in use</h2>
        <ul className="logos">
          {ordered.map((p, i) => {
            const logo = LOGOS[p.name];
            return (
              <li key={p.name} className="s-rise" style={at(1, i)}>
                <div className={`logo${logo.mark ? ` logo-mark logo-${logo.mark}` : ''}${p.used ? '' : ' off'}`}>
                  <img src={logo.src} alt={`Cribl ${p.name}`} />
                  {logo.mark ? <span className="logo-name" aria-hidden="true">Cribl {p.name}</span> : null}
                  <span className="sr-only">{p.used ? ', in use' : p.known ? ', not in use' : ', not confirmed'}</span>
                </div>
              </li>
            );
          })}
        </ul>
        {anyKnown ? (
          <p className="lede s-products-n s-step" style={at(2)}>
            <Words text={`${n} of ${all.length} Cribl products are working for you.`} hl={[{ w: String(n), c: 'teal', at: 0 }]} />
          </p>
        ) : null}
        <Nudges nudges={story.nudges} slide="products" step={3} />
      </div>
    </div>
  );
}
