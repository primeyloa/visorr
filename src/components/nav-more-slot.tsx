import Link from "next/link";

// Slot owned by slice S4: community links.
export default function NavMoreSlot() {
  return (
    <>
      <Link href="/charts">Charts</Link>
      <Link href="/prompt">Prompt</Link>
      <Link href="/rooms">Rooms</Link>
      <Link href="/genre">Genres</Link>
    </>
  );
}
