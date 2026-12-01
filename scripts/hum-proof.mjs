// Proves the ACRCloud pipeline without a microphone. Run:
//   node --env-file=.env.local scripts/hum-proof.mjs "daft punk get lucky"
// Downloads a Deezer 30s preview to /tmp, sends it through src/lib/hum/acrcloud.ts. Prints no secrets.
import { writeFile } from "node:fs/promises";
const { identify } = await import("../src/lib/hum/acrcloud.ts");
const q = process.argv[2] ?? "daft punk get lucky";
const s = await (await fetch(`https://api.deezer.com/search?limit=1&q=${encodeURIComponent(q)}`)).json();
const t = s.data[0];
console.log("Deezer preview of:", t.title, "-", t.artist.name);
const audio = new Uint8Array(await (await fetch(t.preview)).arrayBuffer());
await writeFile("/tmp/hum-proof.mp3", audio);
console.log("bytes:", audio.byteLength);
const r = await identify(audio);
console.log("acrcloud status:", r.code, r.msg);
console.log("candidates:", JSON.stringify(r.candidates));
