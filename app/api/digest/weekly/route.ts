import { NextResponse } from "next/server";
import { getDatabase } from "@/db/connection";
import { getWeeklyDigest } from "@/db/digest";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  const digest = getWeeklyDigest(getDatabase().db);
  return digest ? NextResponse.json(digest) : NextResponse.json({ error: "No successful ingestion runs" }, { status: 404 });
}
