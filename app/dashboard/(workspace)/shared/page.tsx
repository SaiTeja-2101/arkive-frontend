"use client";

import { useDashboard } from "@/components/dashboard/DashboardChrome";
import { SharedView } from "@/components/dashboard/DashboardViews";

export default function SharedPage() {
  const d = useDashboard();
  return (
    <SharedView
      onOpenFile={d.openFile}
      onDownloadFile={d.downloadFile}
      reloadKey={d.sharedReloadKey}
    />
  );
}
