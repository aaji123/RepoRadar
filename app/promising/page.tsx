import { RepositoryPage } from "@/components/repository-page";
import type { RawSearchParams } from "@/lib/server-search";

export const dynamic = "force-dynamic";

export default async function PromisingPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return <RepositoryPage view="promising" searchParams={await searchParams} />;
}
