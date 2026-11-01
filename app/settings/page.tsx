import type { Metadata } from "next";
import { getDatabase } from "@/db/connection";
import { getDiscoverySettings } from "@/discovery/settings";
import { DiscoverySettingsForm } from "@/components/discovery-settings-form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Discovery settings" };

export default function SettingsPage() {
  const settings = getDiscoverySettings(getDatabase().db);
  return (
    <>
      <section className="page-heading"><div><p className="eyebrow">Tune your radar</p><h1>Discovery settings.</h1><p className="heading-description">Use simple presets or edit the exact GitHub searches. Changes are stored locally and apply to the next manual ingestion run.</p></div></section>
      <DiscoverySettingsForm initialSettings={settings} />
    </>
  );
}
