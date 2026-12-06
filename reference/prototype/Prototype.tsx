// THROWAWAY PROTOTYPE (2026-12-04) for the owner to test in live preview. Not the real build:
// no GSAP/Lenis, no brand fonts bundled, no Ian art, no KV cache, no backend. Real data only.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { loadStats, formatBytes, type WrappedStats, type TopItem, type ActiveIO } from './data';
import { startBackground, type Background, type RGB } from './background';
import { renderCard, downloadCard, copyCard, openCard, type CardContent } from './share';
import './prototype.css';
import { Ian, type Costume } from './Ian';
import { computeArchetype, type ArchetypeResult } from './archetype';
import { GrowthGraph, SavedGraph, HoofTrail, GearTrain, Magnifier, Robot, RankBars, Rocket } from './Backdrops';
import streamLogo from './logos/Cribl-Stream-Logo-2C-White.svg';
import edgeLogo from './logos/Cribl-Edge-Logo-2C-White.svg';
import searchLogo from './logos/Cribl-Search-Logo-2C-White.svg';
import lakeLogo from './logos/Cribl-Lake-Logo-2C-White.svg';
import detectLogo from './logos/Cribl_Detect_Logo_2C_White.svg';
import streamAiLogo from './logos/Cribl_StreamAI_Logo_2C_White.svg';
import insightsMark from './logos/Cribl-Insights-Mark-cropped.png';
import guardMark from './logos/PROTECT.SECURITY.svg';

const C = {
  teal: '#00CCCC', cyan: '#00FFFF', violet: '#5955FF', kumquat: '#FF6600', lime: '#DDFF87',
};
// Text gradients per slide palette (brand colors only). Applied to big numbers, highlighted words and chips.
const G: Record<string, string> = {
  teal: 'linear-gradient(100deg, #00FFFF 0%, #00CCCC 30%, #8C8AFF 65%, #00FFFF 100%)',
  violet: 'linear-gradient(100deg, #B3B1FF 0%, #5955FF 35%, #00FFFF 70%, #B3B1FF 100%)',
  cyan: 'linear-gradient(100deg, #00FFFF 0%, #DDFF87 35%, #00CCCC 70%, #00FFFF 100%)',
  lime: 'linear-gradient(100deg, #DDFF87 0%, #00FFFF 40%, #00CCCC 70%, #DDFF87 100%)',
  kumquat: 'linear-gradient(100deg, #FFB380 0%, #FF6600 35%, #FF4FA3 65%, #FFB380 100%)',
};
const P: Record<string, [RGB, RGB]> = {
  teal: [[0, 0.8, 0.8], [0.35, 0.33, 1]],
  violet: [[0.35, 0.33, 1], [0, 0.8, 0.8]],
  kumquat: [[1, 0.4, 0], [0.35, 0.33, 1]],
  lime: [[0.87, 1, 0.53], [0, 0.8, 0.8]],
  cyan: [[0, 1, 1], [0.35, 0.33, 1]],
};

interface Slide {
  id: string;
  palette: keyof typeof P;
  accent: string;
  shareable: boolean;
  card?: Omit<CardContent, 'footer'>;
  body: ReactNode;
  /** Optional unlabeled background visual (owner, 2026-12-05). */
  backdrop?: ReactNode;
}

const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function Words({ text, hl = [] }: { text: string; hl?: (string | { w: string; c: string })[] }) {
  const norm = (w: string) => w.toLowerCase().replace(/[^a-z0-9%.]/g, '');
  const find = (w: string) => hl.find((h) => norm(typeof h === 'string' ? h : h.w) === norm(w));
  return (
    <span className="words">
      {text.split(' ').map((w, i) => {
        const h = find(w);
        const cls = h ? (typeof h === 'string' ? ' hl' : ` hl ${h.c}`) : '';
        return (
          <span key={i}>
            <span className="mask"><span className={'word' + cls} style={{ ['--i' as string]: i }}>{w}</span></span>{' '}
          </span>
        );
      })}
    </span>
  );
}

// Letter-by-letter masked reveal for big titles. gradWords get the slide gradient (one continuous sweep).
function Chars({ text, gradWords = [] }: { text: string; gradWords?: string[] }) {
  let n = 0;
  return (
    <span className="chars" aria-label={text}>
      {text.split(' ').map((w, wi) => (
        <span key={wi} aria-hidden="true">
          <span className="cword">
            {[...w].map((ch, ci) => (
              <span key={ci} className="mask"><span className={'ch' + (gradWords.includes(w) ? ' ch-grad' : '')} style={{ ['--i' as string]: n++ }}>{ch}</span></span>
            ))}
          </span>{' '}
        </span>
      ))}
    </span>
  );
}

// Odometer: each digit rolls up through 0–9 to its value when the slide builds, and rolls back when it leaves.
function Odometer({ text }: { text: string }) {
  let di = 0;
  return (
    <span className="odo" aria-label={text}>
      {[...text].map((ch, i) =>
        /\d/.test(ch) ? (
          <span key={i} className="odo-col" aria-hidden="true">
            <span className="odo-strip" style={{ ['--d' as string]: Number(ch), ['--i' as string]: di++ }}>
              {Array.from({ length: 20 }, (_, k) => <span key={k} className="ch-grad">{k % 10}</span>)}
            </span>
          </span>
        ) : (
          <span key={i} className="odo-sep ch-grad" aria-hidden="true">{ch}</span>
        ),
      )}
    </span>
  );
}

// Scramble: random digits that lock in left to right.
function Scramble({ value }: { value: number }) {
  const final = value.toLocaleString();
  const ref = useRef<HTMLSpanElement>(null);
  const [txt, setTxt] = useState(final);
  useEffect(() => {
    const el = ref.current;
    if (!el || reduced) return;
    let timer = 0;
    const run = () => {
      clearInterval(timer);
      const t0 = performance.now();
      timer = window.setInterval(() => {
        const t = performance.now() - t0;
        const out = [...final].map((c, i) => (/\d/.test(c) && t < 250 + i * 110 ? String(Math.floor(Math.random() * 10)) : c)).join('');
        setTxt(out);
        if (out === final) clearInterval(timer);
      }, 45);
    };
    const io = new IntersectionObserver(([e]) => {
      if (e.intersectionRatio >= 0.25) run();
    }, { threshold: [0, 0.25] });
    io.observe(el);
    return () => { io.disconnect(); clearInterval(timer); };
  }, [final]);
  return <span ref={ref} aria-label={final}>{txt}</span>;
}

// 944765 -> "945K", 2_300_000 -> "2.3M"
// { dispensary: 4, file: 2, built: 2, preinstalled: 1 } -> "4 from the Dispensary, 2 from a file, 2 built by you, 1 preinstalled"
function packBreakdown(p: Record<string, number>) {
  const parts: [string, string][] = [['dispensary', 'from Dispensary'], ['file', 'Uploaded'], ['built', 'Built'], ['preinstalled', 'Preinstalled']];
  return parts.filter(([k]) => p[k] > 0).map(([k, t]) => `${p[k]} ${t}`).join(', ');
}

/** "within the last 30 days", or the fallback window as-is ("recently"). */
function within(window?: string) {
  if (!window) return 'recently';
  return window.startsWith('last') ? `within the ${window}` : window;
}

function tokenWords(n: number) {
  if (n >= 1e9) return `${(n / 1e9).toFixed(1)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${Math.round(n / 1e3)}K`;
  return String(n);
}

// Official files only (design doc). Insights and Guard have only a mark (Guard: the icon set's lock-in-shield), so their name sits beside it.
const LOGOS: Record<string, { src: string; mark?: boolean }> = {
  Stream: { src: streamLogo }, Edge: { src: edgeLogo }, Search: { src: searchLogo }, Lake: { src: lakeLogo },
  Detect: { src: detectLogo }, 'Stream AI': { src: streamAiLogo }, Insights: { src: insightsMark, mark: true }, Guard: { src: guardMark, mark: true },
};

function ProductLogo({ name, used, i }: { name: string; used: boolean; i: number }) {
  const logo = LOGOS[name];
  return (
    <div className={`logo${logo?.mark ? ' logo-mark' : ''}${used ? '' : ' off'}`} style={{ ['--i' as string]: i }} role="img" aria-label={`Cribl ${name}${used ? ', in use' : ', not in use'}`}>
      {logo && <img src={logo.src} alt="" />}
      {(!logo || logo.mark) && <span className="logo-name">Cribl {name}</span>}
    </div>
  );
}

function nextStopText(a: ArchetypeResult): string | undefined {
  if (a.next === 'done') return "You've walked the whole trail.";
  return a.next ? `Next stop: ${a.next.name}` : undefined;
}

// The journey: only reached stops plus the next one; a skipped stop never appears (design doc).
function Trail({ arch }: { arch: ArchetypeResult }) {
  if (!arch.trail.length) return null;
  return (
    <ol className="trail" aria-label="Your Cribl journey">
      {arch.trail.map((t, i) => (
        <li key={t.stop} className={`trail-stop ${t.state}`} style={{ ['--i' as string]: i }}>
          <span className="trail-dot" aria-hidden="true" />
          <span className="trail-name">{t.stop}{t.state === 'next' && <span className="sr-only"> (next stop)</span>}</span>
        </li>
      ))}
    </ol>
  );
}

function Stat({ label, sub, value }: { label: string; sub?: string; value?: number }) {
  if (value === undefined) return null;
  return (
    <div className="stat">
      <div className="stat-n"><Scramble value={value} /></div>
      <div className="stat-l">{label}</div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  );
}

function TopList({ title, rows }: { title: string; rows?: TopItem[] }) {
  if (!rows?.length) return null;
  return (
    <div className="top">
      <div className="eyebrow">{title}</div>
      <ol>
        {rows.map((r, i) => {
          const b = formatBytes(r.bytes);
          return (
            <li key={r.id} style={{ transitionDelay: `${i * 90}ms` }}>
              <span className="top-id">{r.id}</span>
              <span className="top-v">{b.value} {b.unit}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function ActivityDetails({ sources, destinations }: { sources: ActiveIO[]; destinations: ActiveIO[] }) {
  const Row = ({ x }: { x: ActiveIO }) => {
    const b = formatBytes(x.bytes);
    return (
      <tr className={x.counted ? 'yes' : 'no'}>
        <td>{x.counted ? '✓' : '–'}</td>
        <td>{x.name}</td>
        <td>{x.group}</td>
        <td className="num">{b.value} {b.unit}</td>
        <td>{x.reason}</td>
      </tr>
    );
  };
  return (
    <details className="activity">
      <summary>See what counted (prototype check)</summary>
      {[['Sources', sources], ['Destinations', destinations]].map(([title, rows]) => (
        <div key={title as string}>
          <div className="eyebrow">{title as string}</div>
          <table>
            <thead><tr><th></th><th>Name (type:id)</th><th>Group / fleet</th><th>30-day volume</th><th>Why</th></tr></thead>
            <tbody>{(rows as ActiveIO[]).map((x) => <Row key={x.key} x={x} />)}</tbody>
          </table>
        </div>
      ))}
    </details>
  );
}

const THIS_YEAR = new Date().getFullYear();
let loadOnce: Promise<WrappedStats> | null = null;
let progressListener: ((step: string, detail?: string) => void) | null = null;

const STEPS: { id: string; label: string }[] = [
  { id: 'usage', label: 'Adding up a year of data' },
  { id: 'footprint', label: 'Counting worker groups and fleets' },
  { id: 'config', label: 'Reading sources, destinations and pipelines' },
  { id: 'activity', label: 'Checking 30 days of activity' },
  { id: 'search', label: 'Looking through Search and Lake' },
  { id: 'products', label: 'Seeing which products you use' },
];
const QUIPS = [
  'Routing your highlights…',
  'Reducing the noise…',
  'Shaping your year…',
  'Sending it to the right destination…',
];

function Loading({ progress }: { progress: { step: string; done: string[]; detail?: string } }) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const t0 = Date.now();
    const id = setInterval(() => setElapsed(Math.floor((Date.now() - t0) / 1000)), 1000);
    return () => clearInterval(id);
  }, []);
  const idx = Math.max(0, STEPS.findIndex((s) => s.id === progress.step));
  const pct = Math.round(((idx + (progress.step === 'done' ? 1 : 0.5)) / STEPS.length) * 100);
  return (
    <section className="slide in loading" aria-busy="true" aria-live="polite" style={{ ['--grad' as string]: G.teal }}>
      <div className="inner">
        <div className="eyebrow">Cribl Wrapped</div>
        <h1 className="loading-title">Wrapping your <span className="cover-year-sm">{THIS_YEAR}</span></h1>
        <p className="lede loading-quip" key={Math.floor(elapsed / 4)}>{QUIPS[Math.floor(elapsed / 4) % QUIPS.length]}</p>
        <div className="loading-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}><span style={{ width: `${pct}%` }} /></div>
        <ol className="loading-steps">
          {STEPS.map((s, i) => {
            const state = progress.done.includes(s.id) || i < idx ? 'done' : s.id === progress.step ? 'now' : 'todo';
            return (
              <li key={s.id} className={state}>
                <span className="mark">{state === 'done' ? '✓' : state === 'now' ? '' : '·'}</span>
                {s.label}
                {state === 'now' && progress.detail && <span className="detail"> — {progress.detail}</span>}
              </li>
            );
          })}
        </ol>
        {elapsed > 20 && <p className="note">First visits take the longest while we read a year of activity. After that, a daily snapshot makes this instant.</p>}
      </div>
    </section>
  );
}

function buildSlides(s: WrappedStats): Slide[] {
  const out: Slide[] = [];
  const ws = s.workspace ? `the ${s.workspace} workspace` : 'this workspace';
  out.push({
    id: 'cover', palette: 'teal', accent: C.teal, shareable: false,
    body: (
      <>
        <div className="eyebrow">Cribl Wrapped</div>
        <h1 className="cover">
          <span className="cover-your"><Chars text="Your" /></span>
          <span className="cover-year">{s.year}</span>
          <span className="cover-ws"><Words text={`in ${ws}`} hl={s.workspace ? [{ w: s.workspace, c: 'c-lime' }] : []} /></span>
        </h1>
        <p className="lede"><Words text="Scroll to see what you built, moved and tamed this year." hl={[{ w: 'built,', c: 'c-teal' }, { w: 'moved', c: 'c-violet' }, { w: 'tamed', c: 'c-kumquat' }]} /></p>
      </>
    ),
  });
  if (s.usage) {
    const b = formatBytes(s.usage.inBytes);
    out.push({
      id: 'ingested', palette: 'teal', accent: C.teal, shareable: true,
      backdrop: (s.usage.weeks?.length ?? 0) >= 3 ? <GrowthGraph values={s.usage.weeks!.map((w) => w.inBytes)} color={C.cyan} /> : undefined,
      card: { eyebrow: 'Data ingested', big: b.value, unit: b.unit, caption: `flowed through Cribl in ${s.year}.`, accent: C.teal },
      body: (
        <>
          <div className="eyebrow">Data ingested in {s.year}</div>
          <div className="big xl odo-host"><Odometer text={b.value} /><span className="unit">{b.unit}</span></div>
          <p className="lede"><Words text={`across ${s.usage.days} days of data.`} /></p>
          {s.usage.busiestDay && (
            <p className="note">Busiest day: {new Date(s.usage.busiestDay.t).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })} ({formatBytes(s.usage.busiestDay.inBytes).value} {formatBytes(s.usage.busiestDay.inBytes).unit})</p>
          )}
        </>
      ),
    });
    if (s.usage.inBytes > 0) {
      const pct = Math.max(0, (1 - s.usage.outBytes / s.usage.inBytes) * 100);
      const saved = formatBytes(Math.max(0, s.usage.inBytes - s.usage.outBytes));
      if (pct >= 0.5) out.push({
        id: 'reduced', palette: 'violet', accent: C.violet, shareable: true,
        backdrop: (s.usage.weeks?.length ?? 0) >= 3 ? <SavedGraph inValues={s.usage.weeks!.map((w) => w.inBytes)} outValues={s.usage.weeks!.map((w) => w.outBytes)} color={C.violet} inColor={C.cyan} /> : undefined,
        card: { eyebrow: 'Data reduced', big: `${pct.toFixed(0)}%`, caption: `less data sent downstream — ${saved.value} ${saved.unit} your destinations never had to store.`, accent: C.violet },
        body: (
          <>
            <div className="eyebrow">Data reduced</div>
            <div className="big xl odo-host"><Odometer text={String(Math.round(pct))} /><span className="unit">%</span></div>
            <p className="lede"><Words text={`${saved.value} ${saved.unit} your destinations never had to store.`} /></p>
          </>
        ),
      });
    }
  }
  // Top 5 (owner, 2026-12-05): right after Reduced, before Your hoofprint, with larger text.
  if (s.top) {
    out.push({
      id: 'top', palette: 'kumquat', accent: C.kumquat, shareable: true,
      backdrop: (() => { const v = (s.top.sources?.length ? s.top.sources : s.top.destinations ?? []).map((r) => r.bytes); return v.length >= 3 ? <RankBars values={v} color={C.kumquat} /> : undefined; })(),
      card: { eyebrow: `Busiest source, ${s.top.window}`, big: (s.top.sources?.[0]?.id ?? s.top.destinations?.[0]?.id ?? '').split(':').pop() ?? '', caption: 'was your hardest-working source.', accent: C.kumquat },
      body: (
        <>
          <div className="eyebrow">Top 5 busiest · {s.top.window}</div>
          <div className="tops">
            <TopList title="Sources" rows={s.top.sources} />
            <TopList title="Destinations" rows={s.top.destinations} />
          </div>
        </>
      ),
    });
  }
  if (s.footprint) {
    out.push({
      id: 'footprint', palette: 'cyan', accent: C.cyan, shareable: true,
      backdrop: <HoofTrail color={C.cyan} />,
      card: { eyebrow: 'Your hoofprint', big: String(s.footprint.stream + s.footprint.edge), caption: `worker groups and Edge fleets (${s.footprint.stream} Stream, ${s.footprint.edge} Edge)${s.footprint.workers !== undefined ? `, ${s.footprint.workers} Stream workers` : ''}${s.footprint.edgeNodes !== undefined ? `, ${s.footprint.edgeNodes} Edge nodes` : ''}.`, accent: C.cyan },
      body: (
        <>
          <div className="eyebrow">Your hoofprint</div>
          <div className="stats stats-wide">
            <Stat label="Stream worker groups" value={s.footprint.stream} />
            <Stat label="Edge fleets" value={s.footprint.edge} />
            <Stat label="Stream workers" value={s.footprint.workers} />
            <Stat label="Edge nodes" value={s.footprint.edgeNodes} />
          </div>
        </>
      ),
    });
  }
  if (s.built) {
    const b = s.built;
    out.push({
      id: 'built', palette: 'lime', accent: C.lime, shareable: true,
      backdrop: <GearTrain color={C.lime} />,
      card: b.activeSources !== undefined && b.activeDestinations !== undefined
        ? { eyebrow: 'Data on the move', big: String(b.activeSources + b.activeDestinations), caption: `active sources and destinations in the ${s.activity?.window} (${b.activeSources} in, ${b.activeDestinations} out)${b.pipelines !== undefined ? `, shaped by ${b.pipelines} pipelines` : ''}.`, accent: C.lime }
        : b.pipelines !== undefined && b.routes !== undefined
          ? { eyebrow: 'What you built', big: String(b.pipelines + b.routes), caption: 'pipelines and routes of your own.', accent: C.lime }
          : undefined,
      body: (
        <>
          <div className="eyebrow">What you built</div>
          <div className="stats">
            {b.activeSources !== undefined
              ? <Stat label="Sources" sub={`Ingesting ${within(s.activity?.window)}`} value={b.activeSources} />
              : <Stat label="Sources" sub="Configured (activity unavailable)" value={b.sources} />}
            {b.activeDestinations !== undefined
              ? <Stat label="Destinations" sub={`Receiving ${within(s.activity?.window)}`} value={b.activeDestinations} />
              : <Stat label="Destinations" sub="Configured (activity unavailable)" value={b.destinations} />}
            <Stat label="Pipelines" value={b.pipelines} />
            <Stat label="Routes" value={b.routes} />
            <Stat label="Collectors" value={b.collectors} />
            <Stat label="Packs" sub={b.packSources ? packBreakdown(b.packSources) : 'Installed'} value={b.packs} />
            <Stat label="Lookup files" value={b.lookups} />
            <Stat label="Commits" sub="All time" value={s.changes} />
          </div>
          {s.activity && <ActivityDetails sources={s.activity.sources} destinations={s.activity.destinations} />}
        </>
      ),
    });
  }
  if (s.search || s.lake) {
    out.push({
      id: 'search-lake', palette: 'violet', accent: C.violet, shareable: true,
      backdrop: <Magnifier color={C.cyan} found={C.kumquat} />,
      card: { eyebrow: 'Search & Lake', big: String((s.search?.dashboards ?? 0) + (s.search?.saved ?? 0) + (s.lake?.userDatasets ?? 0)), caption: 'dashboards, saved searches and Lake datasets you put to work.', accent: C.violet },
      body: (
        <>
          <div className="eyebrow">Search &amp; Lake</div>
          <div className="stats">
            {/* Order and wording: owner, 2026-12-05. */}
            <Stat label="Searches run" sub="By people, within the last 30 days" value={s.searchesRun} />
            <Stat label="Lakehouse engines" sub="Fast search on Cribl Lake" value={s.lake?.lakehouses} />
            <Stat label="Dashboards" sub="Built in Cribl Search" value={s.search?.dashboards} />
            <Stat label="Alerts" sub="Saved searches that notify someone" value={s.search?.alerts} />
            <Stat label="Notebooks" sub="For investigations" value={s.notebooks} />
            <Stat label="Saved searches" sub="Not counting Cribl's examples" value={s.search?.savedOwn} />
            <Stat label="Search datasets" sub="Not counting built-ins" value={s.search?.datasets} />
            <Stat label="Lake datasets" sub="Not counting built-ins" value={s.lake?.userDatasets} />
          </div>
        </>
      ),
    });
  }
  // AI slide (owner, 2026-12-05): its own slide, with a robot backdrop. Hidden when there were no AI conversations.
  if (s.aiUse && s.aiUse.conversations > 0) {
    const ai = s.aiUse;
    out.push({
      id: 'ai', palette: 'lime', accent: C.lime, shareable: true,
      backdrop: <Robot color={C.lime} accent={C.teal} />,
      card: { eyebrow: 'AI assistant', big: ai.conversations.toLocaleString(), caption: `AI conversations in the last 30 days, and ${tokenWords(ai.tokens)} tokens of work done for you.`, accent: C.lime },
      body: (
        <>
          <div className="eyebrow">AI assistant · last 30 days</div>
          <div className="big xl odo-host"><Odometer text={ai.conversations.toLocaleString()} /></div>
          <p className="lede">
            <Words
              text={`AI conversations, and the assistant did ${tokenWords(ai.tokens)} tokens of work for you.`}
              hl={[{ w: 'AI', c: 'c-lime' }, { w: tokenWords(ai.tokens), c: 'c-teal' }]}
            />
          </p>
          <div className="stats">
            <Stat label="Requests" sub="Questions and tasks sent to the assistant" value={ai.requests} />
            <Stat label="Assistants used" sub={ai.assistants.join(', ')} value={ai.assistants.length} />
          </div>
        </>
      ),
    });
  }
  // Products in use (owner, 2026-12-05): official logos; used products bright, unused dim.
  if (s.products?.length) {
    const used = s.products.filter((p) => p.used);
    const ordered = [...used, ...s.products.filter((p) => !p.used)];
    out.push({
      id: 'products', palette: 'teal', accent: C.teal, shareable: true,
      card: { eyebrow: 'Products in use', big: String(used.length), caption: used.map((p) => p.name).join(' · '), accent: C.teal },
      body: (
        <>
          <div className="eyebrow">Products in use</div>
          <div className="big odo-host"><Odometer text={String(used.length)} /></div>
          <p className="lede"><Words text={`of ${s.products.length} Cribl products are working for you.`} hl={[]} /></p>
          <div className="logos">
            {ordered.map((p, i) => <ProductLogo key={p.name} name={p.name} used={p.used} i={i} />)}
          </div>
        </>
      ),
    });
  }
  // Callouts (owner's starter list): one slide per callout earned, colors rotating through the brand palette.
  const CALLOUT_COLORS: [string, string][] = [['kumquat', C.kumquat], ['lime', C.lime], ['violet', C.violet], ['cyan', C.cyan], ['teal', C.teal]];
  const calloutColor = (i: number) => CALLOUT_COLORS[i % CALLOUT_COLORS.length];
  (s.callouts ?? []).forEach((c, i) => {
    const [palette, accent] = calloutColor(i);
    out.push({
      id: `callout-${c.id}`, palette, accent, shareable: false,
      body: (
        <div className="callout">
          <div className="callout-text">
            <div className="eyebrow">Callout · You are a</div>
            <h2 className="hero callout-name"><Chars text={c.name} gradWords={c.name.split(' ')} /></h2>
            <p className="lede"><Words text={c.line} /></p>
            {c.detail && <p className="note">{c.detail}</p>}
          </div>
          <div className="ian-wrap"><Ian costume={c.id as Costume} label={`Ian the goat as ${c.name}`} /></div>
        </div>
      ),
    });
  });
  const toExplore = s.explore ?? [];
  out.push({
    id: 'explore', palette: 'kumquat', accent: C.kumquat, shareable: false,
    backdrop: <Rocket color={C.kumquat} flame={C.cyan} />,
    body: (
      <>
        <div className="eyebrow">Still to explore</div>
        <h2 className="hero"><Chars text="Your next adventure" gradWords={['adventure']} /></h2>
        {toExplore.length ? (
          <ul className="explore">
            {toExplore.map((p) => (
              <li key={p.name}>
                <span className="explore-name">{p.name}<small>{p.line}</small></span>
                {/* Owner (2026-12-05): Docs links only for now; no Learn more. */}
                {p.docs && <a className="explore-docs" href={p.docs} target="_blank" rel="noreferrer" aria-label={`${p.name} docs (opens in a new tab)`}>Docs ↗</a>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="lede">You've tried everything new we can see. Impressive.</p>
        )}
      </>
    ),
  });
  // Archetype reveal + closing recap (design doc, owner 2026-12-05): the ladder, the level across every
  // rung reached, bright spots, and the callout badges.
  const arch = computeArchetype(s);
  const ARCH_COLORS: Record<string, [string, string]> = {
    pipelinepro: ['teal', C.teal], edgeranger: ['cyan', C.cyan], datasleuth: ['violet', C.violet], tokentamer: ['lime', C.lime], titan: ['kumquat', C.kumquat],
  };
  const [archPalette, archAccent] = ARCH_COLORS[arch.rung.id];
  // Drumroll (owner, 2026-12-05): builds suspense before the recap, and gives nothing away. A silhouette of
  // plain Ian (no costume, so the outfit can't spoil it) trembles under a spotlight while "?" marks float.
  out.push({
    id: 'reveal', palette: 'violet', accent: C.violet, shareable: false, // fixed color: the archetype's own color would hint at it
    body: (
      <div className="callout drumroll">
        <div className="callout-text">
          <div className="eyebrow">One more thing…</div>
          <h2 className="hero callout-name"><Chars text="Who were you this year?" gradWords={['you']} /></h2>
          <p className="lede"><Words text="We added it all up. Your Cribl type is ready." /></p>
          <p className="drumroll-cue" aria-hidden="true">Drumroll, please <span className="drumroll-dots"><i>.</i><i>.</i><i>.</i></span></p>
        </div>
        <div className="ian-wrap drumroll-stage">
          <span className="drumroll-q q1" aria-hidden="true">?</span>
          <span className="drumroll-q q2" aria-hidden="true">?</span>
          <span className="drumroll-q q3" aria-hidden="true">?</span>
          <div className="drumroll-ian"><Ian costume="plain" label="A mystery silhouette of Ian the goat" /></div>
        </div>
      </div>
    ),
  });
  const badges: { text: string; accent: string }[] = [];
  (s.callouts ?? []).forEach((c, i) => badges.push({ text: c.name, accent: calloutColor(i)[1] }));
  const nextText = nextStopText(arch);
  out.push({
    id: 'closing', palette: archPalette, accent: archAccent, shareable: true,
    card: {
      eyebrow: `My ${s.year} in Cribl`,
      big: arch.rung.name,
      caption: nextText ?? '',
      accent: archAccent,
      recap: { archetype: arch.rung.name, level: arch.level, trail: arch.trail, next: nextText, spots: arch.brightSpots, badges },
    },
    body: (
      <>
        <div className="eyebrow">My {s.year} in Cribl</div>
        <div className="recap-arch">
          <div className="recap-ian"><Ian costume={arch.rung.id as Costume} label={`Ian the goat as a ${arch.rung.name}`} /></div>
          <div>
            <div className="eyebrow recap-you">You were a…</div>
            <h2 className="recap-arch-name"><Chars text={arch.rung.name} gradWords={arch.rung.name.split(' ')} /></h2>
            {arch.level !== undefined && <div className="recap-level">Level <span className="recap-level-n">{arch.level}</span></div>}
            <p className="recap-line">{arch.rung.line}</p>
            <Trail arch={arch} />
            {nextText && <div className="recap-next">{nextText}</div>}
          </div>
        </div>
        {arch.brightSpots.length > 0 && (
          <div className="recap-spots">
            {arch.brightSpots.map((b) => (
              <div className="recap-spot" key={b.key}>
                <div className="recap-spot-n">{b.value}{b.unit && <span className="unit">{b.unit}</span>}</div>
                <div className="recap-spot-l">{b.label}{b.window && <span> · {b.window}</span>}</div>
              </div>
            ))}
          </div>
        )}
        {badges.length > 0 && (
          <div className="chips">
            {badges.map((b) => <span className="chip" key={b.text} style={{ ['--accent' as string]: b.accent }}>{b.text}</span>)}
          </div>
        )}
      </>
    ),
  });
  return out;
}

// Owner, 2026-12-04: no workspace/org toggle; share images never carry the workspace or org name.
function SharePanel({ slide, bg }: { slide: Slide; bg: Background | null }) {
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState('');
  // Dev-only hook so screenshot scripts can render the share card without clicking (never in a build).
  useEffect(() => {
    if (!import.meta.env.DEV || slide.id !== 'closing' || !slide.card) return;
    (window as any).__shareCard = async () => (await renderCard(bg?.canvas ?? null, { ...slide.card! })).toDataURL('image/jpeg', 0.9);
  }, [slide, bg]);
  // Owner, 2026-12-04: Share appears only on the final recap page.
  if (slide.id !== 'closing' || !slide.card) return null;
  const run = async (kind: 'download' | 'copy' | 'open') => {
    setMsg('Working…');
    const card = await renderCard(bg?.canvas ?? null, { ...slide.card! });
    const r = kind === 'download' ? await downloadCard(card, `cribl-wrapped-${slide.id}`) : kind === 'copy' ? await copyCard(card) : await openCard(card);
    setMsg(r.message);
  };
  return (
    <div className="share">
      {!open ? (
        <button className="pill" onClick={() => setOpen(true)}>Share</button>
      ) : (
        <div className="share-row">
          <button className="pill" onClick={() => run('download')}>Download</button>
          <button className="pill" onClick={() => run('copy')}>Copy image</button>
          <button className="pill" onClick={() => run('open')}>Open image</button>
          <button className="pill ghost" onClick={() => { setOpen(false); setMsg(''); }}>Close</button>
        </div>
      )}
      {msg && <div className="share-msg" role="status">{msg}</div>}
    </div>
  );
}

export default function Prototype() {
  const [stats, setStats] = useState<WrappedStats | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ step: string; done: string[]; detail?: string }>({ step: '', done: [] });
  const [active, setActive] = useState(0);
  const [showDebug, setShowDebug] = useState(false);
  const bgRef = useRef<HTMLCanvasElement>(null);
  const [bg, setBg] = useState<Background | null>(null);
  const [webgl, setWebgl] = useState<boolean | null>(null);

  useEffect(() => {
    // Run the load once per page, even when React StrictMode mounts effects twice in development.
    // Progress goes to whichever mount is currently listening.
    progressListener = (step, detail) => setProgress((p) => ({ step, done: [...p.done.filter((d) => d !== p.step), p.step].filter(Boolean), detail: detail ?? p.detail }));
    loadOnce ??= loadStats((step, detail) => progressListener?.(step, detail));
    let live = true;
    loadOnce.then((r) => live && setStats(r)).catch((e) => live && setFailed(String(e)));
    return () => { live = false; };
  }, []);

  useEffect(() => {
    if (!bgRef.current) return;
    let b: Background | null = null;
    try { b = startBackground(bgRef.current, reduced); } catch { b = null; }
    setBg(b);
    setWebgl(!!b);
    return () => b?.destroy();
  }, []);

  const slides = useMemo(() => (stats ? buildSlides(stats) : []), [stats]);
  const statSlides = slides.filter((s) => s.shareable && s.id !== 'closing').length;

  useEffect(() => {
    if (!slides.length) return;
    const els = [...document.querySelectorAll<HTMLElement>('.slide')];
    // Build as a slide moves in (a quarter visible, while the snap is still moving),
    // un-build once it has nearly left, so coming back replays it.
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const el = e.target as HTMLElement;
        if (e.intersectionRatio >= 0.25) el.classList.add('in');
        else if (e.intersectionRatio < 0.08) el.classList.remove('in');
        const i = els.indexOf(el);
        if (e.intersectionRatio > 0.55 && i >= 0) setActive(i);
      }
    }, { threshold: [0, 0.08, 0.25, 0.6] });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [slides]);

  useEffect(() => {
    const s = slides[active];
    if (s && bg) bg.setPalette(...P[s.palette]);
  }, [active, slides, bg]);

  const go = (i: number) => document.querySelectorAll('.slide')[Math.max(0, Math.min(slides.length - 1, i))]?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });

  // Paged scrolling: one deliberate gesture = one slide. Small nudges do nothing, and the rest of a
  // gesture (trackpad momentum) is ignored, so a flick never skips slides.
  const activeRef = useRef(0);
  useEffect(() => { activeRef.current = active; }, [active]);
  useEffect(() => {
    if (!stats) return;
    const THRESHOLD = 60;      // px of wheel travel before we move
    const QUIET_MS = 220;      // a gesture ends after this long with no wheel events
    const LOCK_MS = 750;       // minimum time between moves
    let acc = 0, lockedUntil = 0, gestureUsed = false, quietTimer = 0;
    const count = () => document.querySelectorAll('.slide').length;
    const move = (dir: 1 | -1) => {
      const next = Math.max(0, Math.min(count() - 1, activeRef.current + dir));
      if (next === activeRef.current) return;
      const leaving = document.querySelectorAll('.slide')[activeRef.current] as HTMLElement | undefined;
      activeRef.current = next;
      lockedUntil = performance.now() + LOCK_MS;
      if (reduced || !leaving) { go(next); return; }
      // Staggered exit: the old slide's text lifts away, then the move starts while it finishes.
      leaving.classList.add('leaving');
      window.setTimeout(() => go(next), 140);
      window.setTimeout(() => leaving.classList.remove('leaving'), 1100);
    };
    // Let inner scrollers (the "See what counted" table) scroll on their own until they hit an edge.
    const innerCanScroll = (t: EventTarget | null, dy: number) => {
      for (let el = t as HTMLElement | null; el && el !== document.body; el = el.parentElement) {
        const st = getComputedStyle(el);
        if (/(auto|scroll)/.test(st.overflowY) && el.scrollHeight > el.clientHeight) {
          if (dy > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1) return true;
          if (dy < 0 && el.scrollTop > 0) return true;
        }
      }
      return false;
    };
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || innerCanScroll(e.target, e.deltaY)) return;
      e.preventDefault();
      clearTimeout(quietTimer);
      quietTimer = window.setTimeout(() => { acc = 0; gestureUsed = false; }, QUIET_MS);
      if (gestureUsed || performance.now() < lockedUntil) return;
      acc += e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      if (Math.abs(acc) >= THRESHOLD) { move(acc > 0 ? 1 : -1); acc = 0; gestureUsed = true; }
    };
    let touchY: number | null = null;
    const onTouchStart = (e: TouchEvent) => { touchY = e.touches[0].clientY; };
    const onTouchMove = (e: TouchEvent) => { if (!innerCanScroll(e.target, 1) && !innerCanScroll(e.target, -1)) e.preventDefault(); };
    const onTouchEnd = (e: TouchEvent) => {
      if (touchY === null) return;
      const dy = touchY - e.changedTouches[0].clientY;
      touchY = null;
      if (Math.abs(dy) > 50 && performance.now() >= lockedUntil) move(dy > 0 ? 1 : -1);
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.('input, textarea, select')) return;
      if (['ArrowDown', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); if (performance.now() >= lockedUntil) move(1); }
      else if (['ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); if (performance.now() >= lockedUntil) move(-1); }
      else if (e.key === 'Home') { e.preventDefault(); go(0); }
      else if (e.key === 'End') { e.preventDefault(); go(count() - 1); }
    };
    addEventListener('wheel', onWheel, { passive: false });
    addEventListener('touchstart', onTouchStart, { passive: true });
    addEventListener('touchmove', onTouchMove, { passive: false });
    addEventListener('touchend', onTouchEnd);
    addEventListener('keydown', onKey);
    return () => {
      clearTimeout(quietTimer);
      removeEventListener('wheel', onWheel);
      removeEventListener('touchstart', onTouchStart);
      removeEventListener('touchmove', onTouchMove);
      removeEventListener('touchend', onTouchEnd);
      removeEventListener('keydown', onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stats]);

  return (
    <div className={`proto ${webgl === false ? 'no-webgl' : ''}`}>
      <canvas ref={bgRef} className="bg" aria-hidden="true" />
      <div className="banner">
        Prototype · throwaway · real data · WebGL {webgl === null ? '…' : webgl ? 'on' : 'off (CSS fallback)'}
        {reduced && ' · reduced motion'}
        <button className="link" onClick={() => setShowDebug((v) => !v)}>{showDebug ? 'hide' : 'show'} read errors ({stats?.errors.length ?? 0})</button>
      </div>
      {showDebug && stats && (
        <pre className="debug">{stats.errors.length ? stats.errors.join('\n') : 'No failed reads.'}</pre>
      )}

      {!stats && !failed && (
        <Loading progress={progress} />
      )}
      {failed && <section className="slide in"><h2 className="hero">Something went wrong</h2><p className="note">{failed}</p></section>}

      {stats && statSlides < 3 && (
        <section className="slide in">
          <div className="eyebrow">Cribl Wrapped</div>
          <h2 className="hero">Not enough data yet</h2>
          <p className="lede">Come back once this workspace has a little more history.</p>
          {stats.errors.length > 10 && <p className="note">Most reads failed. This app needs its declared permissions — check the app's Permissions settings tab.</p>}
        </section>
      )}

      {stats && statSlides >= 3 && slides.map((s) => (
        <section key={s.id} className="slide" style={{ ['--accent' as string]: s.accent, ['--grad' as string]: G[s.palette] }}>
          {s.backdrop && <div className="backdrop" aria-hidden="true">{s.backdrop}</div>}
          <div className="inner">{s.body}</div>
          <SharePanel slide={s} bg={bg} />
        </section>
      ))}

      {stats && statSlides >= 3 && (
        <>
          <nav className="dots" aria-label="Progress">
            {slides.map((s, i) => (
              <button key={s.id} className={`dot ${i === active ? 'on' : ''}`} aria-label={`Go to slide ${i + 1}`} onClick={() => go(i)} />
            ))}
          </nav>
          <div className="controls">
            <button className="pill ghost" onClick={() => go(active - 1)} aria-label="Previous slide">↑</button>
            <button className="pill ghost" onClick={() => go(active + 1)} aria-label="Next slide">↓</button>
          </div>
        </>
      )}
    </div>
  );
}
