import { NextRequest, NextResponse } from "next/server";
import { getDatabase } from "@/db/connection";
import { listRepositories } from "@/db/repositories";
import { parseSearchParams } from "@/lib/search";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  try {
    const search = parseSearchParams(request.nextUrl.searchParams);
    return NextResponse.json(listRepositories(getDatabase().db, search));
  } catch {
    return NextResponse.json({ error: "Invalid search parameters" }, { status: 400 });
  }
}
