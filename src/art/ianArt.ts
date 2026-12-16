import type { Costume } from './costume';
import type { RungId } from '../rules/archetype';
import plainUrl from '../assets/ian/plain.webp';
import pipelineproUrl from '../assets/ian/pipelinepro.webp';
import edgerangerUrl from '../assets/ian/edgeranger.webp';
import datasleuthUrl from '../assets/ian/datasleuth.webp';
import tokentamerUrl from '../assets/ian/tokentamer.webp';
import titanUrl from '../assets/ian/titan.webp';
import packratUrl from '../assets/ian/packrat.webp';
import inquisitorUrl from '../assets/ian/inquisitor.webp';
import uinerdUrl from '../assets/ian/uinerd.webp';
import inspectorUrl from '../assets/ian/inspector.webp';
import edgelordUrl from '../assets/ian/edgelord.webp';
import bleatingUrl from '../assets/ian/bleating.webp';
import speedyUrl from '../assets/ian/speedy.webp';
import conductorUrl from '../assets/ian/conductor.webp';
import hoarderUrl from '../assets/ian/hoarder.webp';
import aiagentUrl from '../assets/ian/aiagent.webp';
import appsUrl from '../assets/ian/apps.webp';
import botbuddyUrl from '../assets/ian/botbuddy.webp';

/** Ian's art: the design team's WebP per costume, as a plain asset URL (fine for an <img>). */
export const IAN_ART: Record<Costume, string> = {
  plain: plainUrl,
  pipelinepro: pipelineproUrl,
  edgeranger: edgerangerUrl,
  datasleuth: datasleuthUrl,
  tokentamer: tokentamerUrl,
  titan: titanUrl,
  packrat: packratUrl,
  inquisitor: inquisitorUrl,
  uinerd: uinerdUrl,
  inspector: inspectorUrl,
  edgelord: edgelordUrl,
  bleating: bleatingUrl,
  speedy: speedyUrl,
  conductor: conductorUrl,
  hoarder: hoarderUrl,
  aiagent: aiagentUrl,
  apps: appsUrl,
  botbuddy: botbuddyUrl,
};

/** The art's width over its height (every image is 4:5). */
export const IAN_ASPECT = 4 / 5;

/** A costume's periodic "big move". */
export type BigMove = 'hop' | 'dash' | 'lunge' | 'rise' | 'beat' | 'pop' | 'pulse';

/**
 * Per-costume motion: `ground` art (Titan's fountain, Bleating Edge's, App Enthusiast's and Inspector's and Edge Ranger's shadows, Data Sleuth's glass on the floor) never moves vertically,
 * and `move` is the big move every few seconds (hop with a wiggle unless the spec says otherwise).
 */
export const IAN_MOTION: Record<Costume, { ground: boolean; move: BigMove }> = {
  plain: { ground: false, move: 'hop' },
  pipelinepro: { ground: false, move: 'hop' },
  edgeranger: { ground: true, move: 'pulse' },
  datasleuth: { ground: true, move: 'pulse' },
  tokentamer: { ground: false, move: 'hop' },
  titan: { ground: true, move: 'pulse' },
  packrat: { ground: false, move: 'hop' },
  inquisitor: { ground: false, move: 'hop' },
  uinerd: { ground: false, move: 'hop' },
  inspector: { ground: true, move: 'pulse' },
  edgelord: { ground: false, move: 'rise' },
  bleating: { ground: true, move: 'lunge' },
  speedy: { ground: false, move: 'dash' },
  conductor: { ground: false, move: 'beat' },
  hoarder: { ground: false, move: 'hop' },
  aiagent: { ground: false, move: 'pop' },
  apps: { ground: true, move: 'pulse' },
  botbuddy: { ground: false, move: 'pop' },
};

/**
 * The archetype art as a `data:image/webp;base64,…` URL, for the silhouette mask and the share card
 * (the sandbox has an opaque origin, so only a data: URL is readable without CORS). Loaded on demand
 * so the base64 stays out of the main bundle.
 */
const INLINE: Record<RungId, () => Promise<{ default: string }>> = {
  pipelinepro: () => import('../assets/ian/pipelinepro.webp?inline'),
  edgeranger: () => import('../assets/ian/edgeranger.webp?inline'),
  datasleuth: () => import('../assets/ian/datasleuth.webp?inline'),
  tokentamer: () => import('../assets/ian/tokentamer.webp?inline'),
  titan: () => import('../assets/ian/titan.webp?inline'),
};

export async function ianArtInline(c: RungId): Promise<string> {
  return (await INLINE[c]()).default;
}
