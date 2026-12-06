import Ian from './Ian';
import { Float, Glyph } from './costumes/parts';

/**
 * The drumroll's mystery Ian (spec: "The drumroll and the reveal"): plain Ian, no costume, so the
 * outfit can't spoil the archetype. One fixed violet palette whatever the archetype, glowing at the
 * edges and trembling, with "?" marks floating around him. The same rig as `<Ian>`, so a rig swap
 * carries over. Still under reduced motion; frozen on pause.
 */
export default function Silhouette({ label = 'A mystery silhouette of Ian the goat', className }: { label?: string; className?: string }) {
  return (
    <Ian
      costume="plain"
      label={label}
      variant="silhouette"
      className={className}
      floaters={(
        <>
          <Float d={0}><Glyph x={60} y={130} size={60} c="violetsoft">?</Glyph></Float>
          <Float d={850}><Glyph x={350} y={90} size={46} c="violetsoft">?</Glyph></Float>
          <Float d={1700}><Glyph x={84} y={330} size={38} c="violetsoft">?</Glyph></Float>
        </>
      )}
    />
  );
}
