import { getMe } from "@/lib/profile/data";
import NavBellSlot from "./nav-bell-slot";
import NavShell from "./nav-shell";

export default async function Nav() {
  const me = await getMe();
  const signedIn = me.state === "new" || me.state === "ready";
  return (
    <NavShell
      signedIn={signedIn}
      isNew={me.state === "new"}
      username={me.state === "ready" ? me.username : null}
      color={me.state === "ready" ? me.color : null}
      isAdmin={me.state === "ready" && me.isAdmin}
      bell={<NavBellSlot />}
    />
  );
}
