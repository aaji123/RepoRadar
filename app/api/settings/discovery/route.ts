import { NextRequest, NextResponse } from "next/server";
import { getDatabase } from "@/db/connection";
import { discoverySettingsSchema, getDiscoverySettings, saveDiscoverySettings } from "@/discovery/settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json(getDiscoverySettings(getDatabase().db));
}

export async function PUT(request: NextRequest) {
  const parsed = discoverySettingsSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid discovery settings", details: parsed.error.flatten() }, { status: 400 });
  saveDiscoverySettings(getDatabase().db, parsed.data);
  return NextResponse.json(parsed.data);
}
