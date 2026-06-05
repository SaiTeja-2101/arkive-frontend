"use client";

import { useDashboard } from "@/components/dashboard/DashboardChrome";
import { CollectionsGridView } from "@/components/dashboard/DashboardViews";

export default function CollectionsPage() {
  const d = useDashboard();
  return (
    <CollectionsGridView
      collections={d.collections}
      onOpen={d.openCollection}
      onNewCollection={() => d.openCreateCollection()}
    />
  );
}
