import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDatabase } from "@/db/connection";
import { listSavedSearches, saveSearch } from "@/db/personal-state";
import { searchDefinitionSchema } from "@/lib/search";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const createSchema = z.object({ name: z.string().trim().min(1).max(80), definition: searchDefinitionSchema });

export function GET() {
  return NextResponse.json(listSavedSearches(getDatabase().db));
}

export async function POST(request: NextRequest) {
  const parsed = createSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid saved search" }, { status: 400 });
  return NextResponse.json(saveSearch(getDatabase().db, parsed.data.name, parsed.data.definition), { status: 201 });
}
