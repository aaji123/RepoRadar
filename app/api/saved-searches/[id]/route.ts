import { NextResponse } from "next/server";
import { getDatabase } from "@/db/connection";
import { deleteSearch } from "@/db/personal-state";

export const runtime = "nodejs";

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const deleted = deleteSearch(getDatabase().db, (await params).id);
  return deleted ? NextResponse.json({ deleted: true }) : NextResponse.json({ error: "Saved search not found" }, { status: 404 });
}
