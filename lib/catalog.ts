// Katalog barang. Harga di sini adalah SUMBER KEBENARAN untuk server (browser tidak dipercaya).
export type ItemKind = "STICK" | "TABLE";
export type Tier = "COMMON" | "PREMIUM" | "LEGENDARY";

export interface StickDef {
  id: string; kind: "STICK"; name: string; tier: Tier; price: number;
  shaft: string; butt: string; accent: string;
}
export interface TableDef {
  id: string; kind: "TABLE"; name: string; tier: Tier; price: number;
  felt: string; rail: string; frame: string;
}
export type ItemDef = StickDef | TableDef;

const tierOf = (price: number): Tier => (price >= 25000 ? "LEGENDARY" : price >= 1500 ? "PREMIUM" : "COMMON");

// [nama, harga, shaft, butt, accent]
const S: [string, number, string, string, string][] = [
  ["Starter Maple", 0, "#d9b382", "#6b4423", "#caa24a"],
  ["Oak Basic", 100, "#c8a46a", "#4a3220", "#9ca3af"],
  ["Ash Runner", 120, "#e2c9a0", "#2b2b2b", "#c0c0c0"],
  ["Walnut Plain", 150, "#b88a5a", "#3a2414", "#d4af37"],
  ["Birch Light", 180, "#ecdcb8", "#7a5230", "#8b5cf6"],
  ["Cherry Red", 200, "#d9a679", "#9b1c1c", "#fca5a5"],
  ["Ocean Blue", 220, "#e6cfa6", "#1e40af", "#93c5fd"],
  ["Forest Green", 250, "#d8b98a", "#166534", "#86efac"],
  ["Midnight", 280, "#cfc2a8", "#111827", "#6b7280"],
  ["Sunset Orange", 300, "#e8c9a0", "#c2410c", "#fdba74"],
  ["Violet Mist", 330, "#dccdb0", "#6d28d9", "#c4b5fd"],
  ["Pink Pearl", 350, "#ead7c0", "#be185d", "#f9a8d4"],
  ["Steel Grey", 380, "#d6d3d1", "#374151", "#e5e7eb"],
  ["Coffee Bean", 400, "#c9a36f", "#3f2a1d", "#a16207"],
  ["Teal Wave", 420, "#d9c4a0", "#0f766e", "#5eead4"],
  ["Crimson Edge", 450, "#e0c59b", "#7f1d1d", "#ef4444"],
  ["Lime Zest", 470, "#e3d1aa", "#4d7c0f", "#bef264"],
  ["Sky Rider", 500, "#ebd9b8", "#0369a1", "#7dd3fc"],
  ["Carbon Black", 1500, "#1f2937", "#030712", "#38bdf8"],
  ["Silver Arrow", 2500, "#e5e7eb", "#4b5563", "#f8fafc"],
  ["Royal Purple", 3500, "#a78bfa", "#3b0764", "#fde047"],
  ["Emerald Pro", 5000, "#34d399", "#064e3b", "#fbbf24"],
  ["Rosewood Elite", 7500, "#92400e", "#451a03", "#fcd34d"],
  ["Cobalt Master", 10000, "#60a5fa", "#1e3a8a", "#e0f2fe"],
  ["Ruby Strike", 15000, "#f87171", "#7f1d1d", "#fde68a"],
  ["Titanium Edge", 20000, "#cbd5e1", "#0f172a", "#22d3ee"],
  ["Golden Dragon", 50000, "#fde047", "#78350f", "#f59e0b"],
  ["Phantom Blade", 75000, "#0f172a", "#000000", "#a855f7"],
  ["Aurora King", 100000, "#67e8f9", "#4c1d95", "#f0abfc"],
  ["QAIS Imperial", 250000, "#fbbf24", "#111111", "#ffffff"],
];

// [nama, harga, felt, rail, frame]
const T: [string, number, string, string, string][] = [
  ["Classic Green", 0, "#0b6b3a", "#5b3a1e", "#3a2312"],
  ["Royal Blue", 1000, "#12457a", "#4a2c14", "#2d1a0c"],
  ["Crimson Club", 2500, "#8b1a1a", "#2b1b12", "#1a0f0a"],
  ["Midnight Black", 5000, "#1b1b1f", "#c9a227", "#0a0a0a"],
  ["Emerald Lux", 10000, "#047857", "#1f2937", "#111827"],
  ["Violet Lounge", 15000, "#5b21b6", "#2e1065", "#1e1b4b"],
  ["Sunset Gold", 25000, "#b45309", "#451a03", "#292524"],
  ["Ice Arena", 40000, "#0e7490", "#e2e8f0", "#475569"],
  ["Rose Marble", 60000, "#be185d", "#f5f5f4", "#44403c"],
  ["QAIS Platinum", 150000, "#262626", "#d4af37", "#171717"],
];

const pad = (n: number) => String(n).padStart(2, "0");

export const STICKS: StickDef[] = S.map(([name, price, shaft, butt, accent], i) => ({
  id: `stick-${pad(i + 1)}`, kind: "STICK", name, tier: tierOf(price), price, shaft, butt, accent,
}));
export const TABLES: TableDef[] = T.map(([name, price, felt, rail, frame], i) => ({
  id: `table-${pad(i + 1)}`, kind: "TABLE", name, tier: tierOf(price), price, felt, rail, frame,
}));
export const ALL_ITEMS: ItemDef[] = [...STICKS, ...TABLES];

export const DEFAULT_STICK_ID = STICKS[0].id;
export const DEFAULT_TABLE_ID = TABLES[0].id;
export const STARTING_BALANCE = 1000;

export function getItem(id: string): ItemDef | undefined { return ALL_ITEMS.find((i) => i.id === id); }
export function getStick(id: string): StickDef { return STICKS.find((s) => s.id === id) ?? STICKS[0]; }
export function getTable(id: string): TableDef { return TABLES.find((t) => t.id === id) ?? TABLES[0]; }

export type DifficultyKey = "LOW" | "MEDIUM" | "HIGH";
export const DIFFICULTIES: Record<DifficultyKey, { label: string; reward: number; desc: string }> = {
  LOW: { label: "LOW", reward: 100000, desc: "Lawan mudah" },
  MEDIUM: { label: "MEDIUM", reward: 329, desc: "Lawan sedang" },
  HIGH: { label: "HIGH", reward: 782, desc: "Lawan sulit" },
};
// Pertandingan yang selesai lebih cepat dari ini tidak diberi hadiah (anti-spam hadiah).
export const MIN_MATCH_SECONDS = 20;

export const rupiah = (n: number) => "Rp" + new Intl.NumberFormat("id-ID").format(n);
