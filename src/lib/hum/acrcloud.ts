import { createHmac } from "node:crypto";

export type Candidate = { title: string; artist: string; score: number };

type Hit = { title?: string; score?: number; artists?: { name?: string }[] };
type AcrResponse = {
  status?: { code?: number; msg?: string };
  metadata?: { music?: Hit[]; humming?: Hit[] };
};

/** HMAC-SHA1 over "POST\n/v1/identify\n<key>\naudio\n1\n<timestamp>", base64 (ACRCloud identify v1). */
export function sign(accessKey: string, accessSecret: string, timestamp: number): string {
  const s = ["POST", "/v1/identify", accessKey, "audio", "1", String(timestamp)].join("\n");
  return createHmac("sha1", accessSecret).update(s).digest("base64");
}

/** Merge music + humming hits, best score first, dedupe by title+artist, max 3. */
export function toCandidates(res: AcrResponse): Candidate[] {
  const hits = [...(res.metadata?.music ?? []), ...(res.metadata?.humming ?? [])];
  const seen = new Set<string>();
  return hits
    .map((h) => ({ title: h.title ?? "", artist: h.artists?.[0]?.name ?? "", score: Number(h.score ?? 0) }))
    .filter((c) => c.title)
    .sort((a, b) => b.score - a.score)
    .filter((c) => {
      const k = `${c.title}|${c.artist}`.toLowerCase();
      return seen.has(k) ? false : (seen.add(k), true);
    })
    .slice(0, 3);
}

/** Server-only. Reads ACRCLOUD_* env vars; never log them. */
export async function identify(audio: Uint8Array): Promise<{ candidates: Candidate[]; code: number; msg: string }> {
  const host = process.env.ACRCLOUD_HOST;
  const key = process.env.ACRCLOUD_ACCESS_KEY;
  const secret = process.env.ACRCLOUD_ACCESS_SECRET;
  if (!host || !key || !secret) throw new Error("ACRCloud is not configured");
  const ts = Math.floor(Date.now() / 1000);
  const form = new FormData();
  form.set("sample", new Blob([audio as BlobPart]), "sample");
  form.set("sample_bytes", String(audio.byteLength));
  form.set("access_key", key);
  form.set("data_type", "audio");
  form.set("signature_version", "1");
  form.set("signature", sign(key, secret, ts));
  form.set("timestamp", String(ts));
  const res = await fetch(`https://${host}/v1/identify`, { method: "POST", body: form, signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`ACRCloud HTTP ${res.status}`);
  const json = (await res.json()) as AcrResponse;
  return { candidates: toCandidates(json), code: json.status?.code ?? -1, msg: json.status?.msg ?? "" };
}
