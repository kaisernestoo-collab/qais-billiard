import { z } from "zod";
import { fail, ok, requireUser } from "@/lib/auth";
import { startMatch } from "@/lib/store";

export const dynamic = "force-dynamic";
const schema = z.object({ difficulty: z.enum(["LOW", "MEDIUM", "HIGH"]) });

export async function POST(req: Request) {
  const auth = await requireUser(req);
  if ("error" in auth) return auth.error;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("Level tidak valid.");
  return ok(await startMatch(auth.user, parsed.data.difficulty));
}
