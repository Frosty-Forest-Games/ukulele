export default function ComingSoon({ title, items }: { title: string; items: [string, number][] }) {
  return (
    <div className="page">
      <h1>{title}</h1>
      {items.length > 0 && (
        <div className="card">
          <p className="muted">Coming in later phases:</p>
          <ul className="plain-list">
            {items.map(([what, phase]) => (
              <li key={what}>
                <span className="phase-badge">Phase {phase}</span> {what}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
