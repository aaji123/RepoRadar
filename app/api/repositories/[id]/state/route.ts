import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDatabase } from "@/db/connection";
import { updatePersonalState } from "@/db/personal-state";
import { repositories } from "@/db/schema";

export const runtime = "nodejs";
const stateSchema = z.object({ bookmarked: z.boolean().optional(), seen: z.boolean().optional() }).refine((value) => value.bookmarked !== undefined || value.seen !== undefined);

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const repositoryId = Number((await params).id);
  if (!Number.isSafeInteger(repositoryId)) return NextResponse.json({ error: "Invalid repository ID" }, { status: 400 });
  const parsed = stateSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid personal state" }, { status: 400 });
  const { db } = getDatabase();
  const repository = db.select({ id: repositories.id }).from(repositories).where(eq(repositories.id, repositoryId)).get();
  if (!repository) return NextResponse.json({ error: "Repository not found" }, { status: 404 });
  return NextResponse.json(updatePersonalState(db, repositoryId, parsed.data));
}
