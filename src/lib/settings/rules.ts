// Pure settings rules. No imports, so plain node can test them.
// The database enforces the same keys (supabase/migrations/0015_settings.sql, table user_settings).

export const SETTING_KEYS = [
  "notify_follow", "notify_reaction", "notify_comment", "notify_reply",
  "hide_wrapped", "hide_dna", "hide_from_monster",
  "suggest_personal", "suggest_spotify", "suggest_searches",
] as const;
export type SettingKey = (typeof SETTING_KEYS)[number];
export type Settings = Record<SettingKey, boolean>;

export const DEFAULT_SETTINGS: Settings = {
  notify_follow: true, notify_reaction: true, notify_comment: true, notify_reply: true,
  hide_wrapped: false, hide_dna: false, hide_from_monster: false,
  suggest_personal: true, suggest_spotify: true, suggest_searches: true,
};

/** A stored row (or nothing) to a full Settings object. Anything that is not a real boolean falls back to the default. */
export function withDefaults(row: unknown): Settings {
  const r = (row && typeof row === "object" ? row : {}) as Record<string, unknown>;
  const out = { ...DEFAULT_SETTINGS };
  for (const k of SETTING_KEYS) if (typeof r[k] === "boolean") out[k] = r[k] as boolean;
  return out;
}

/** Keep only known keys with boolean values. null when nothing usable was sent. */
export function cleanPatch(body: unknown): Partial<Settings> | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const out: Partial<Settings> = {};
  for (const k of SETTING_KEYS) {
    const v = (body as Record<string, unknown>)[k];
    if (typeof v === "boolean") out[k] = v;
  }
  return Object.keys(out).length ? out : null;
}

export const DELETE_WORD = "DELETE";

/** The typed confirmation for account delete: the exact word, or the user's own username. Case matters for the word. */
export function deleteConfirmed(typed: unknown, username: string): boolean {
  if (typeof typed !== "string") return false;
  const t = typed.trim();
  return t === DELETE_WORD || (username !== "" && t.toLowerCase() === username.toLowerCase());
}

export type Playback = { autoplay: boolean; volume: number };
export const DEFAULT_PLAYBACK: Playback = { autoplay: false, volume: 1 };

/** Parse the localStorage string. Bad or missing data gives the defaults; volume is clamped to 0..1. */
export function parsePlayback(raw: string | null | undefined): Playback {
  try {
    const j = JSON.parse(raw ?? "null");
    const v = typeof j?.volume === "number" && Number.isFinite(j.volume) ? Math.min(1, Math.max(0, j.volume)) : DEFAULT_PLAYBACK.volume;
    return { autoplay: j?.autoplay === true, volume: v };
  } catch {
    return { ...DEFAULT_PLAYBACK };
  }
}

export const PLAYBACK_KEY = "visorr.playback";
