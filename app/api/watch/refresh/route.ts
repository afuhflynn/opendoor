import { NextResponse } from "next/server";
import { inngest } from "@/inngest/client";
import { authServer } from "@/lib/auth-server";

export async function POST() {
  const token = authServer
    ? await authServer.getToken().catch(() => null)
    : null;
  if (authServer && !token) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await inngest.send({
    name: "opendoor/watch.refresh.requested",
    data: { requestedAt: Date.now() },
  });

  return NextResponse.json({ ok: true });
}
