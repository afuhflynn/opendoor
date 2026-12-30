import { type NextRequest, NextResponse } from "next/server";
import { authServer } from "@/lib/auth-server";
import { authAj, protectIfConfigured } from "@/lib/security/arcjet";

function notConfigured() {
  return NextResponse.json(
    {
      error: "AUTH_NOT_CONFIGURED",
      message:
        "Authentication is not configured. Set NEXT_PUBLIC_CONVEX_URL and NEXT_PUBLIC_CONVEX_SITE_URL.",
    },
    { status: 503 },
  );
}

export async function GET(request: NextRequest) {
  if (!authServer) return notConfigured();
  return authServer.handler.GET(request);
}

export async function POST(request: NextRequest) {
  if (!authServer) return notConfigured();

  const denied = await protectIfConfigured(authAj, request);
  if (denied) return denied;

  return authServer.handler.POST(request);
}
