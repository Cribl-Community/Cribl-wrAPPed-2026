/** The calm screen for a story that couldn't be shown: the not-enough look, with no blame. */
export default function StoryError() {
  return (
    <main className="not-enough">
      <div className="not-enough-inner">
        <p className="eyebrow">Cribl Wrapped</p>
        <h1 className="not-enough-title">Something went wrong showing your year</h1>
        <p className="lede">Come back in a little while.</p>
      </div>
    </main>
  );
}
