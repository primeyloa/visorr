// Pure nav model. No imports, so plain node can test it.
export type NavLink = { href: string; label: string };
export type NavGroup = { title: string; links: NavLink[] };

export function navGroups(signedIn: boolean): NavGroup[] {
  return [
    { title: "Discover", links: [
      { href: "/feed", label: "Feed" },
      { href: "/charts", label: "Charts" },
      { href: "/genre", label: "Genres" },
      { href: "/rooms", label: "Rooms" },
      { href: "/spotify", label: "Spotify" },
    ] },
    { title: "Create", links: [
      { href: "/search", label: signedIn ? "Post" : "Search" },
      { href: "/hum", label: "Hum" },
      { href: "/seance", label: "Séance" },
      { href: "/prompt", label: "Prompt" },
    ] },
    { title: "Play", links: [
      { href: "/monster", label: "Taste Monster" },
      { href: "/genre/lab", label: "Genre Lab" },
    ] },
  ];
}

/** The longest link that owns the path ("/genre/lab" beats "/genre"). Null when none does. */
export function activeHref(pathname: string, hrefs: string[]): string | null {
  let best: string | null = null;
  for (const h of hrefs) {
    if ((pathname === h || pathname.startsWith(h + "/")) && (!best || h.length > best.length)) best = h;
  }
  return best;
}
