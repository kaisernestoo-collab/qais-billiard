import { destroySession, fail, ok, sameOrigin } from "@/lib/auth";
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail("Origin tidak valid.", 403);
  await destroySession();
  return ok();
}
