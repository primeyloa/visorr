// A template remounts on every navigation, so the page-in animation replays per page.
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-in">{children}</div>;
}
