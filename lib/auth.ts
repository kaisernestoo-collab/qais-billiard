import { cookies } from "next/headers";
import { createHash, randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { getUserById, redis, sessionKey } from "./store";

export const SESSION_COOKIE = "qb_session";
const SESSION_DAYS = 30;
const hash = (t: string) => createHash("sha256").update(t).digest("hex");

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("hex");
  await redis().set(sessionKey(hash(token)), userId, { ex: SESSION_DAYS * 86400 });
  cookies().set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 86400,
  });
}

export async function destroySession() {
  const token = cookies().get(SESSION_COOKIE)?.value;
  if (token) await redis().del(sessionKey(hash(token)));
  cookies().delete(SESSION_COOKIE);
}

/** Pemain yang sedang login (atau null). Selalu dicek ke database. */
export async function getCurrentUser() {
  const token = cookies().get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const userId = await redis().get<string>(sessionKey(hash(token)));
  return userId ? getUserById(userId) : null;
}

/** Tolak request lintas-situs (perlindungan CSRF tambahan di atas SameSite=Lax). */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true; // request non-browser / same-origin tanpa header Origin
  try { return new URL(origin).host === req.headers.get("host"); } catch { return false; }
}

export const fail = (message: string, status = 400) => NextResponse.json({ ok: false, error: message }, { status });
export const ok = (data: object = {}) => NextResponse.json({ ok: true, ...data });

export async function requireUser(req: Request) {
  if (!sameOrigin(req)) return { error: fail("Origin tidak valid.", 403) } as const;
  const user = await getCurrentUser();
  if (!user) return { error: fail("Silakan login terlebih dahulu.", 401) } as const;
  return { user } as const;
}
