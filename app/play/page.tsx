import PlayFlow from "@/components/PlayFlow";
import { requirePlayer } from "@/lib/page-data";
import { TABLES } from "@/lib/catalog";
export const dynamic = "force-dynamic";
export default async function Play() {
  const { profile, ownedIds } = await requirePlayer();
  return <PlayFlow username={profile.username} balance={profile.balance} ownedTableIds={ownedIds.filter((id) => TABLES.some((t) => t.id === id))} equippedTableId={profile.equippedTableId} />;
}
