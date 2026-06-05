"use client";

import { useDashboard } from "@/components/dashboard/DashboardChrome";
import { TrashView } from "@/components/dashboard/DashboardViews";

export default function TrashPage() {
  const d = useDashboard();
  return (
    <TrashView
      onChanged={() => {
        void d.refetchCollections();
        void d.refetchStorage();
      }}
    />
  );
}
