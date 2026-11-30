import bcrypt from "bcryptjs";
import { z } from "zod";
import { createSession, fail, ok, sameOrigin } from "@/lib/auth";
import { registerUser } from "@/lib/store";

export const dynamic = "force-dynamic";

const schema = z.object({
  username: z.string().trim().min(3, "Nama minimal 3 karakter").max(16, "Nama maksimal 16 karakter")
    .regex(/^[A-Za-z0-9_ ]+$/, "Nama hanya boleh huruf, angka, spasi, dan _"),
  email: z.string().trim().toLowerCase().email("Email tidak valid").max(120),
  password: z.string().min(8, "Password minimal 8 karakter").max(72, "Password maksimal 72 karakter"),
});

export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail("Origin tidak valid.", 403);
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const { username, email, password } = parsed.data;
  try {
    const passwordHash = await bcrypt.hash(password, 12);
    const r = await registerUser(username, email, passwordHash); // cek email & nama unik + simpan, atomik
    if (r.error === "EMAIL") return fail("Email sudah terdaftar.", 409);
    if (r.error === "NAME") return fail("Nama sudah dipakai pemain lain.", 409);
    await createSession(r.id!);
    return ok();
  } catch (e) {
    console.error(e);
    return fail("Gagal membuat akun. Coba lagi.", 500);
  }
}
