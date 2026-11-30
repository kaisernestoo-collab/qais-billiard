import { ItemDef } from "@/lib/catalog";

export default function ItemArt({ item }: { item: ItemDef }) {
  if (item.kind === "STICK") {
    return (
      <div className="flex h-24 items-center justify-center rounded-xl bg-ink-900 px-3">
        <div className="relative h-3 w-full -rotate-6 overflow-hidden rounded-full" style={{ background: `linear-gradient(90deg, #7dd3fc 0 2%, ${item.shaft} 2% 55%, ${item.accent} 55% 58%, ${item.butt} 58% 98%, ${item.accent} 98%)` }} />
      </div>
    );
  }
  return (
    <div className="flex h-24 items-center justify-center rounded-xl bg-ink-900">
      <div className="h-14 w-28 rounded-md p-1.5" style={{ background: item.rail }}>
        <div className="h-full w-full rounded-sm" style={{ background: item.felt, boxShadow: "inset 0 0 0 3px rgba(0,0,0,.25)" }} />
      </div>
    </div>
  );
}

export const tierClass = (t: string) => (t === "LEGENDARY" ? "border-gold-400 text-gold-300" : t === "PREMIUM" ? "border-sky-400/70 text-sky-300" : "border-ink-500 text-ash-300");
export const tierLabel = (t: string) => (t === "LEGENDARY" ? "Legendary" : t === "PREMIUM" ? "Premium" : "Biasa");
