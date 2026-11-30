import bcrypt from "bcryptjs";
import { z } from "zod";
import { getAuthByEmail } from "@/lib/store";
import { createSession, fail, ok, sameOrigin } from "@/lib/auth";

export const dynamic = "force-dynamic";
const schema = z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1).max(72) });
// hash palsu agar waktu respons sama baik email ada maupun tidak
const DUMMY = "$2a$12$C6UzMDM.H6dfI/f/IKcEeO5pQe7q5uUuY5mQy1p3m1Hq8G9d9d9d6";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail("Origin tidak valid.", 403);
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("Email atau password salah.", 401);
  const { email, password } = parsed.data;
  const user = await getAuthByEmail(email);
  const valid = await bcrypt.compare(password, user?.passwordHash ?? DUMMY);
  if (!user || !valid) return fail("Email atau password salah.", 401);
  await createSession(user.id);
  return ok();
}
