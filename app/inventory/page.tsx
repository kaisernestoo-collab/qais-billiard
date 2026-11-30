import ItemGrid from "@/components/ItemGrid";
import { requirePlayer } from "@/lib/page-data";
export const dynamic = "force-dynamic";
export default async function Page() {
  const { profile, ownedIds } = await requirePlayer();
  return <ItemGrid mode="inventory" username={profile.username} balance={profile.balance} ownedIds={ownedIds} stickId={profile.equippedStickId} tableId={profile.equippedTableId} />;
}
