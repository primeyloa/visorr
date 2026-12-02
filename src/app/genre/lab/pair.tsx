"use client";

import { useMemo, useState } from "react";
import { Hash, type LucideIcon } from "lucide-react";
import SelectMenu from "@/components/select-menu";

const ICON: Record<string, LucideIcon> = { genre: Hash };

/** The two genre pickers of the Genre Lab form. Posts `a` and `b` like the old selects did. */
export default function GenrePair({ genres, a: a0, b: b0 }: { genres: { genre: string; song_count?: number }[]; a: string; b: string }) {
  const [a, setA] = useState(a0);
  const [b, setB] = useState(b0);
  const options = useMemo(
    () => genres.map((g) => ({ value: g.genre, label: g.genre, icon: "genre", hint: g.song_count ? `${g.song_count} ${g.song_count === 1 ? "song" : "songs"}` : undefined })),
    [genres],
  );
  return (
    <>
      <div className="row lab-pair">
        <SelectMenu label="First genre" name="a" value={a} onChange={setA} options={options} icons={ICON} placeholder="First genre" searchPlaceholder="Find a genre" />
        <SelectMenu label="Second genre" name="b" value={b} onChange={setB} options={options} icons={ICON} placeholder="Second genre" searchPlaceholder="Find a genre" />
      </div>
      <button type="submit" disabled={!a || !b}>Stitch hybrid</button>
    </>
  );
}
