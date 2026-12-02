export const KINDS = ["fire", "heart", "cry", "dance"] as const;
export type Kind = (typeof KINDS)[number];
export const EMOJI: Record<Kind, string> = { fire: "🔥", heart: "💜", cry: "😭", dance: "🕺" };
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const MAX_COMMENT = 280;

export type Social = { counts: Partial<Record<Kind, number>>; comments: number; mine: Kind | null; signedIn: boolean; admin?: boolean };
