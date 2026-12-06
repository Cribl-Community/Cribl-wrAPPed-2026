interface ControlsProps {
  count: number;
  active: number;
  paused: boolean;
  staleDays?: number;
  onGo(index: number): void;
  onTogglePause(): void;
}

function staleText(days: number): string {
  if (days <= 0) return 'Updated today';
  return `Updated ${days} ${days === 1 ? 'day' : 'days'} ago`;
}

/** Always-visible controls: progress dots, ↑/↓, Pause motion and the "Updated N days ago" note. */
export default function Controls({ count, active, paused, staleDays, onGo, onTogglePause }: ControlsProps) {
  return (
    <>
      <nav className="dots" aria-label="Slides">
        {Array.from({ length: count }, (_, i) => (
          <button
            key={i}
            type="button"
            className="dot"
            aria-label={`Go to slide ${i + 1} of ${count}`}
            aria-current={i === active ? 'step' : undefined}
            onClick={() => onGo(i)}
          />
        ))}
      </nav>
      <div className="controls">
        {staleDays !== undefined && <p className="stale">{staleText(staleDays)}</p>}
        <button type="button" className="ctl" aria-label="Previous slide" onClick={() => onGo(active - 1)}>
          <span aria-hidden="true">↑</span>
        </button>
        <button type="button" className="ctl" aria-label="Next slide" onClick={() => onGo(active + 1)}>
          <span aria-hidden="true">↓</span>
        </button>
        <button type="button" className="ctl" aria-label="Pause motion" aria-pressed={paused} onClick={onTogglePause}>
          <span aria-hidden="true">{paused ? '▶' : '❚❚'}</span>
        </button>
      </div>
    </>
  );
}
