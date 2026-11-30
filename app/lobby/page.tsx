import Link from "next/link";
import TopBar from "@/components/TopBar";
import Logo from "@/components/Logo";
import TablePreview from "@/components/TablePreview";
import { requirePlayer } from "@/lib/page-data";
import { getStick, getTable } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export default async function Lobby() {
  const { profile } = await requirePlayer();
  const table = getTable(profile.equippedTableId), stick = getStick(profile.equippedStickId);
  return (
    <>
      <TopBar username={profile.username} balance={profile.balance} />
      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[1.4fr_1fr] lg:items-center lg:py-12">
        <section className="panel relative h-[320px] overflow-hidden sm:h-[420px] lg:h-[500px]">
          <TablePreview tableId={profile.equippedTableId} />
          <div className="pointer-events-none absolute bottom-3 left-4 text-xs text-ash-300">{table.name} · {stick.name}</div>
        </section>
        <section className="flex flex-col gap-6">
          <div className="hidden lg:block"><Logo size="lg" /></div>
          <div>
            <p className="text-sm text-ash-400">Selamat datang,</p>
            <p className="font-display text-3xl text-white">{profile.username}</p>
          </div>
          <div className="grid gap-3">
            <Link href="/play" className="btn-gold !py-4 text-base">PLAY</Link>
            <div className="grid grid-cols-2 gap-3">
              <Link href="/shop" className="btn-dark !py-4">SHOP</Link>
              <Link href="/inventory" className="btn-dark !py-4">INVENTORY</Link>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
