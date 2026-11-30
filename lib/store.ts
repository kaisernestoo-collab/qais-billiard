import { Redis } from "@upstash/redis";
import { randomUUID } from "crypto";
import { BUY, FINISH, REGISTER } from "./lua";
import { DEFAULT_STICK_ID, DEFAULT_TABLE_ID, DIFFICULTIES, DifficultyKey, MIN_MATCH_SECONDS, STARTING_BALANCE } from "./catalog";

let client: Redis | null = null;
/** Klien dibuat saat pertama dipakai (bukan saat build), agar build tidak butuh env. */
export function redis(): Redis {
  if (!client) {
    const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
    const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
    if (!url || !token) throw new Error("UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN belum diisi.");
    client = new Redis({ url, token, automaticDeserialization: false });
  }
  return client;
}

const k = {
  user: (id: string) => `user:${id}`, email: (e: string) => `email:${e}`, uname: (n: string) => `uname:${n.toLowerCase()}`,
  inv: (id: string) => `inv:${id}`, tx: (id: string) => `tx:${id}`, session: (h: string) => `session:${h}`,
  match: (id: string) => `match:${id}`, active: (id: string) => `activematch:${id}`, matches: (id: string) => `matches:${id}`,
};
export const sessionKey = k.session;

/** HGETALL tanpa deserialisasi otomatis bisa mengembalikan array datar [k1, v1, k2, v2, ...]; ubah ke objek. */
async function hgetallObj(key: string): Promise<Record<string, string> | null> {
  const res = (await redis().hgetall(key)) as unknown;
  if (!res) return null;
  if (Array.isArray(res)) {
    if (!res.length) return null;
    const o: Record<string, string> = {};
    for (let i = 0; i + 1 < res.length; i += 2) o[String(res[i])] = String(res[i + 1]);
    return o;
  }
  const o = res as Record<string, string>;
  return Object.keys(o).length ? o : null;
}

export interface Profile { username: string; balance: number; equippedStickId: string; equippedTableId: string }
export interface PlayerUser { id: string; email: string; profile: Profile }

export async function getUserById(id: string): Promise<PlayerUser | null> {
  const h = await hgetallObj(k.user(id));
  if (!h || !h.email) return null;
  return { id, email: h.email, profile: { username: h.username, balance: Number(h.balance), equippedStickId: h.stick, equippedTableId: h.table } };
}
export async function getAuthByEmail(email: string): Promise<{ id: string; passwordHash: string } | null> {
  const id = await redis().get<string>(k.email(email));
  if (!id) return null;
  const hash = await redis().hget<string>(k.user(id), "passwordHash");
  return hash ? { id, passwordHash: hash } : null;
}

export async function registerUser(username: string, email: string, passwordHash: string): Promise<{ id?: string; error?: "EMAIL" | "NAME" }> {
  const id = randomUUID();
  const r = (await redis().eval(REGISTER, [k.email(email), k.uname(username), k.user(id), k.inv(id), k.tx(id)],
    [id, email, username, passwordHash, String(STARTING_BALANCE), DEFAULT_STICK_ID, DEFAULT_TABLE_ID, String(Date.now())])) as number;
  if (r === 1) return { error: "EMAIL" };
  if (r === 2) return { error: "NAME" };
  return { id };
}

export async function ownedIds(userId: string): Promise<string[]> { return (await redis().smembers(k.inv(userId))) as string[]; }

export async function buyItem(userId: string, itemId: string, price: number): Promise<{ code: number; balance: number }> {
  const [code, balance] = (await redis().eval(BUY, [k.user(userId), k.inv(userId), k.tx(userId)], [itemId, String(price), String(Date.now())])) as number[];
  return { code, balance };
}

export async function equipItem(userId: string, kind: "STICK" | "TABLE", itemId: string): Promise<boolean> {
  if (!(await redis().sismember(k.inv(userId), itemId))) return false;
  await redis().hset(k.user(userId), kind === "STICK" ? { stick: itemId } : { table: itemId });
  return true;
}

export async function startMatch(user: PlayerUser, difficulty: DifficultyKey) {
  const r = redis(), userId = user.id;
  const old = await r.get<string>(k.active(userId));
  if (old) { // pertandingan lama yang belum selesai dianggap ditinggalkan (tanpa hadiah)
    const st = await r.hget<string>(k.match(old), "status");
    if (st === "IN_PROGRESS") await r.hset(k.match(old), { status: "ABANDONED", finishedAt: String(Date.now()) });
  }
  const matchId = randomUUID();
  const rec = { userId, difficulty, status: "IN_PROGRESS", reward: "0", stick: user.profile.equippedStickId, table: user.profile.equippedTableId, startedAt: String(Date.now()) };
  await r.hset(k.match(matchId), rec);
  await r.expire(k.match(matchId), 60 * 60 * 24 * 90);
  await r.set(k.active(userId), matchId);
  await r.lpush(k.matches(userId), matchId); await r.ltrim(k.matches(userId), 0, 199);
  return { matchId, stickId: rec.stick, tableId: rec.table, difficulty };
}

export async function finishMatch(userId: string, matchId: string, result: "WIN" | "LOSE") {
  const m = await hgetallObj(k.match(matchId));
  if (!m || m.userId !== userId) return { code: -3 as const };
  const elapsed = (Date.now() - Number(m.startedAt)) / 1000;
  const wins = result === "WIN" && elapsed >= MIN_MATCH_SECONDS;
  const reward = wins ? DIFFICULTIES[m.difficulty as DifficultyKey].reward : 0; // nominal dari server
  const [code, balance] = (await redis().eval(FINISH, [k.match(matchId), k.user(userId), k.tx(userId)],
    [userId, String(reward), wins ? "WON" : "LOST", String(Date.now()), matchId])) as number[];
  return { code, balance, reward, won: wins, tooFast: result === "WIN" && !wins };
}
