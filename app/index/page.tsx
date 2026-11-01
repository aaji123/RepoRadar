import { RepositoryPage } from "@/components/repository-page";
import type { RawSearchParams } from "@/lib/server-search";

export const dynamic = "force-dynamic";

export default async function FullIndexPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return <RepositoryPage view="index" searchParams={await searchParams} />;
}
