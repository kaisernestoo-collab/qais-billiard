export default function Logo({ size = "md" }: { size?: "md" | "lg" }) {
  const big = size === "lg";
  return (
    <div className="leading-none select-none">
      <div className={`font-display font-bold tracking-[0.08em] text-gold-400 ${big ? "text-5xl sm:text-6xl" : "text-2xl"}`}>QAIS</div>
      <div className={`font-sans font-semibold tracking-[0.42em] text-ash-300 ${big ? "mt-2 text-sm sm:text-base" : "mt-1 text-[10px]"}`}>BILLIARD</div>
    </div>
  );
}
