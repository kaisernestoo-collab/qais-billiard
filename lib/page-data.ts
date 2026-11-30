import { redirect } from "next/navigation";
import { getCurrentUser } from "./auth";
import { ownedIds } from "./store";

/** Data pemain untuk halaman terproteksi; mengarahkan ke /login bila belum masuk. */
export async function requirePlayer() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return { user, profile: user.profile, ownedIds: await ownedIds(user.id) };
}
