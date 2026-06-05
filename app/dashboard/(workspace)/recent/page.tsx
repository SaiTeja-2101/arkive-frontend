"use client";

import { useDashboard } from "@/components/dashboard/DashboardChrome";
import { RecentView } from "@/components/dashboard/DashboardViews";

export default function RecentPage() {
  const d = useDashboard();
  return (
    <RecentView
      onOpenFile={d.openFile}
      onDownloadFile={d.downloadFile}
      collections={d.collections}
      onChanged={() => {
        void d.refetchCollections();
        void d.refetchStorage();
      }}
    />
  );
}
