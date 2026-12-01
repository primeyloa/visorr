import type { Metadata } from "next";
import Link from "next/link";
import RoomCreate from "@/components/room-create";
import { getMe } from "@/lib/profile/data";
import { loadRooms, syncGenreRooms } from "@/lib/rooms/data";
import { cleanRoomName } from "@/lib/rooms/rules";
import s from "./rooms.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Rooms - Visorr" };

export default async function Rooms({ searchParams }: { searchParams: Promise<{ name?: string | string[] }> }) {
  const sp = await searchParams;
  const me = await getMe();
  const signedIn = me.state === "ready";
  // Genre rooms follow the genres in the database. Signed-in visits keep them up to date (idempotent).
  if (me.state === "ready" || me.state === "new") await syncGenreRooms();
  // A failure (for example migration 0010 not applied yet) shows a note, not an error page.
  const loaded = await loadRooms().then((r) => ({ rooms: r, failed: false }), () => ({ rooms: [] as Awaited<ReturnType<typeof loadRooms>>, failed: true }));
  const { rooms, failed } = loaded;
  const raw = Array.isArray(sp.name) ? sp.name[0] : sp.name;
  const prefill = cleanRoomName(raw) ?? "";
  const mine = rooms.filter((r) => r.is_member);

  const card = (r: (typeof rooms)[number]) => (
    <li key={r.slug}>
      <Link href={`/rooms/${r.slug}`} className={s.card}>
        {r.art_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className={s.art} src={r.art_url} alt="" loading="lazy" />
        ) : (
          <span className={s.art} />
        )}
        <span>
          {r.kind === "genre" && <span className={s.badge}>Genre </span>}
          <span className={s.name}>{r.name}</span>
        </span>
        <span className={s.meta}>
          {r.member_count} {r.member_count === 1 ? "member" : "members"} · {r.story_count} {r.story_count === 1 ? "Story" : "Stories"}
        </span>
      </Link>
    </li>
  );

  return (
    <div>
      <header className="page-head"><h1>Rooms</h1><p className="muted">Join a room, post a song into it, see what the room is playing.</p></header>
      {mine.length > 0 && (
        <>
          <h2>Your rooms</h2>
          <ul className={s.grid}>{mine.map(card)}</ul>
        </>
      )}
      <h2>All rooms</h2>
      {failed ? (
        <div className="empty"><p>Rooms are not available right now. Try again later.</p></div>
      ) : rooms.length === 0 ? (
        <div className="empty"><p>No rooms yet. Start the first one.</p></div>
      ) : (
        <ul className={s.grid}>{rooms.map(card)}</ul>
      )}
      <section className={s.start} id="start">
        <h2>Start a room</h2>
        <RoomCreate initialName={prefill} signedIn={signedIn} />
        {me.state === "new" && <p className="muted"><Link href="/welcome">Pick a username</Link> to start a room.</p>}
      </section>
    </div>
  );
}
