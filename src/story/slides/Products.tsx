import Words from '../motion/Words';
import { Nudges } from '../Nudge';
import { LOGOS } from '../../art/logos';
import { products } from '../../rules/products';
import { at } from './slide';
import type { SlideProps } from './slide';
import './slides.css';

/**
 * Slide 9: products in use, as the official logos: used products first and bright, unused dim. A
 * product whose read failed is left out (unknown is never "not used"), but still counts in the 8.
 * Insights and Guard have only a mark, so their name sits beside it. Bot Buddy's nudge comes last.
 */
export default function Products({ story, headingId }: SlideProps) {
  const all = products(story.stats);
  const known = all.flatMap((p) => (p.used.ok ? [{ name: p.name, used: p.used.value }] : []));
  const ordered = [...known.filter((p) => p.used), ...known.filter((p) => !p.used)];
  const n = known.filter((p) => p.used).length;
  return (
    <div className="s s-products">
      <div className="s-inner s-inner-wide s-scroll">
        <h2 id={headingId} className="eyebrow s-rise" style={at(0)}>Products in use</h2>
        <ul className="logos">
          {ordered.map((p, i) => {
            const logo = LOGOS[p.name];
            return (
              <li key={p.name} className="s-rise" style={at(1, i)}>
                <div className={`logo${logo.mark ? ` logo-mark logo-${logo.mark}` : ''}${p.used ? '' : ' off'}`}>
                  <img src={logo.src} alt={`Cribl ${p.name}`} />
                  {logo.mark ? <span className="logo-name" aria-hidden="true">Cribl {p.name}</span> : null}
                  <span className="sr-only">{p.used ? ', in use' : ', not in use'}</span>
                </div>
              </li>
            );
          })}
        </ul>
        {known.length > 0 ? (
          <p className="lede s-products-n s-step" style={at(2)}>
            <Words text={`${n} of ${all.length} Cribl products are working for you.`} hl={[{ w: String(n), c: 'teal' }]} />
          </p>
        ) : null}
        <Nudges nudges={story.nudges} slide="products" step={3} />
      </div>
    </div>
  );
}
