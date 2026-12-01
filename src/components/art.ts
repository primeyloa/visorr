// Deezer serves the same cover at any size; ask for a sharp one for big tiles.
// Plain module (no "use client") so server pages and client parts can both call it.
export const big = (url: string | null, px = 600) => url?.replace(/\/\d+x\d+-/, `/${px}x${px}-`) ?? null;
