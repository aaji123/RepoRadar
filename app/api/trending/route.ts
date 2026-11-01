import { NextResponse } from "next/server";
import { getDatabase } from "@/db/connection";
import { getTrendingRepositories } from "@/db/trending";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  const data = getTrendingRepositories(getDatabase().db);
  return data ? NextResponse.json(data) : NextResponse.json({ error: "No successful trending snapshots" }, { status: 404 });
}
