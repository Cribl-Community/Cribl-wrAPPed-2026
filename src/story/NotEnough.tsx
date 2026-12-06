export default function NotEnough({ permissionsNote }: { permissionsNote: boolean }) {
  return (
    <main className="not-enough">
      <div className="not-enough-inner">
        <p className="eyebrow">Cribl Wrapped</p>
        <h1 className="not-enough-title">Not enough data yet</h1>
        <p className="lede">Come back once this workspace has a little more history.</p>
        {permissionsNote && (
          <p className="note">
            We couldn't read this workspace's data. An admin can check the app's <strong>Permissions</strong> settings tab.
          </p>
        )}
      </div>
    </main>
  );
}
