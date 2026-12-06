import type { StepId } from '../data/load';

/** The load's steps, in the order loadStats reports them. Labels from the approved prototype. */
export const LOAD_STEPS: { id: StepId; label: string }[] = [
  { id: 'usage', label: 'Adding up a year of data' },
  { id: 'footprint', label: 'Counting worker groups and fleets' },
  { id: 'config', label: 'Reading sources, destinations and pipelines' },
  { id: 'activity', label: 'Checking 30 days of activity' },
  { id: 'search', label: 'Looking through Search and Lake' },
  { id: 'products', label: 'Seeing which products you use' },
];

/** The rotating lines under the title, one every ROTATE_MS. */
export const LOADING_LINES = [
  'Counting every event…',
  'Herding the goats…',
  'Measuring your pipelines…',
  'Checking what you built…',
  'Asking the Lake what it remembers…',
];
export const ROTATE_MS = 3000;

/** Added by boot's slow flag (about 20 s in). */
export const SLOW_NOTE =
  'The first visit takes a minute or two while we add up your year. After that we save a snapshot, so it opens instantly.';

/** Shown in place of the checklist while another visit holds the refresh lock. */
export const WAITING_NOTE = "Someone's already wrapping your year. Picking it up when it's ready.";
