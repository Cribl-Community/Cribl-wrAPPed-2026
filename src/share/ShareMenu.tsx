import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import { snapshotBackground } from '../bg/snapshot';
import { copyCard, downloadCard, encodeCard, openBlob, openCard, renderCard } from './card';
import type { CardContent } from './card';
import './share.css';

interface ShareMenuProps {
  content: CardContent;
  /** The recap's live Ian, rasterized onto the card; null until he has mounted. */
  ian: SVGSVGElement | null;
}

type Action = 'download' | 'copy' | 'open';

const OPTIONS: { id: Action; label: string }[] = [
  { id: 'download', label: 'Download' },
  { id: 'copy', label: 'Copy image' },
  { id: 'open', label: 'Open image' },
];

/** After Download, always: a blocked download can't be detected inside the sandboxed iframe. */
export const DOWNLOAD_HINT = 'Nothing downloaded? Downloads can be blocked here. Try Copy image or Open image.';
const COPIED = 'Copied. Paste it into Slack, an email or a doc.';
const COPY_FAILED = "Couldn't copy the image here. Try Open image or Download.";
const OPENED = 'Opened in a new tab. Save or share it from there.';
const OPEN_BLOCKED = 'The new tab was blocked. Try Copy image or Download.';
const NOT_READY = "Ian isn't ready yet. Try again in a moment.";
const RENDER_FAILED = "Couldn't make the image. Try again.";

/**
 * The recap's Share control (spec "Share delivery"): a button that discloses Download, Copy image
 * and Open image. The card is rendered once when the menu opens, so each option acts inside its
 * click; the JPEG is pre-encoded too, so Open calls `window.open` synchronously in its click when it's
 * ready (Safari and popup blockers need the activation). Keyboard: opening focuses the first option,
 * and ↓ on Share (while open) returns to it; ↑/↓ (and ←/→, Home, End) move between options
 * without paging the story; Esc closes and returns focus to Share. Results are spoken through a
 * polite live region that's always mounted, in the story's soft text color (never red).
 */
export default function ShareMenu({ content, ian }: ShareMenuProps) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const card = useRef<Promise<HTMLCanvasElement> | null>(null);
  /** The card's JPEG, once encoded, so Open can run synchronously inside its click. */
  const jpeg = useRef<Blob | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  const root = useRef<HTMLDivElement>(null);
  const listId = useId();

  /** Opens the menu and starts the card (background baked now, while the recap's palette shows). */
  const show = () => {
    setMessage('');
    jpeg.current = null;
    if (ian) {
      const pending = renderCard(snapshotBackground(), content, ian);
      pending.catch(() => {}); // reported by the option that awaits it
      card.current = pending;
      // Pre-encode the JPEG for Open (and keep only this opening's).
      pending.then((c) => encodeCard(c, 'image/jpeg')).then(
        (b) => {
          if (card.current === pending) jpeg.current = b;
        },
        () => {},
      );
    } else {
      card.current = null;
    }
    setOpen(true);
  };

  const close = (refocus: boolean) => {
    setOpen(false);
    if (refocus) trigger.current?.focus();
  };

  // Focus the first option once the menu is shown.
  useEffect(() => {
    if (open) items.current[0]?.focus();
  }, [open]);

  // A press outside closes the menu (focus stays where the press put it).
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  const act = async (id: Action) => {
    const pending = card.current;
    if (!pending) {
      setMessage(NOT_READY);
      return;
    }
    // Open with the JPEG ready: no await before window.open, so the click's activation holds.
    if (id === 'open' && jpeg.current) {
      try {
        openBlob(jpeg.current);
        setMessage(OPENED);
      } catch {
        setMessage(OPEN_BLOCKED);
      }
      return;
    }
    if (id === 'copy') {
      try {
        await copyCard(pending);
        setMessage(COPIED);
      } catch {
        setMessage(COPY_FAILED);
      }
      return;
    }
    let c: HTMLCanvasElement;
    try {
      c = await pending;
    } catch {
      setMessage(RENDER_FAILED);
      return;
    }
    if (id === 'download') {
      try {
        await downloadCard(c);
      } catch {
        // Undetectable either way; the hint below covers it.
      }
      setMessage(DOWNLOAD_HINT);
      return;
    }
    try {
      await openCard(c);
      setMessage(OPENED);
    } catch {
      setMessage(OPEN_BLOCKED);
    }
  };

  const onMenuKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const list = items.current.filter((x): x is HTMLButtonElement => x !== null);
    const at = list.findIndex((x) => x === document.activeElement);
    let next: number | null = null;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close(true);
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') next = (at + 1) % list.length;
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') next = (at - 1 + list.length) % list.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = list.length - 1;
    if (next === null) return;
    // Keep the story's pager (a window listener) from paging away.
    e.preventDefault();
    e.stopPropagation();
    list[next]?.focus();
  };

  return (
    <div className="share" ref={root}>
      <button
        ref={trigger}
        type="button"
        className="share-btn"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => (open ? close(false) : show())}
        onKeyDown={(e) => {
          if (!open) return;
          if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            close(true);
          } else if (e.key === 'ArrowDown') {
            // Into the options, without paging the story.
            e.preventDefault();
            e.stopPropagation();
            items.current[0]?.focus();
          }
        }}
      >
        Share
      </button>
      <div id={listId} className="share-options" role="group" aria-label="Share image" hidden={!open} onKeyDown={onMenuKey}>
        {OPTIONS.map((o, i) => (
          <button
            key={o.id}
            ref={(el) => {
              items.current[i] = el;
            }}
            type="button"
            className="share-option"
            onClick={() => void act(o.id)}
          >
            {o.label}
          </button>
        ))}
      </div>
      <p className="share-msg" role="status" aria-live="polite">{message}</p>
    </div>
  );
}
