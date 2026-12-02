// Shown while a page's data loads: the shape of a cover grid, not a spinner.
export default function LoadingGrid() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="sk sk-title" />
      <div className="sk sk-line" />
      <ul className="grid sk-grid">
        {Array.from({ length: 10 }, (_, i) => (
          <li key={i}><div className="sk sk-cover" /><div className="sk sk-t" /><div className="sk sk-a" /></li>
        ))}
      </ul>
    </div>
  );
}
