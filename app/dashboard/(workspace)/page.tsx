"use client";

import { useDashboard } from "@/components/dashboard/DashboardChrome";
import { SearchHero } from "@/components/dashboard/SearchHero";
import { AISuggestions } from "@/components/dashboard/AISuggestions";
import { FileBrowser } from "@/components/dashboard/FileBrowser";

export default function DashboardHomePage() {
  const d = useDashboard();

  return (
    <>
      <SearchHero greeting={d.user.firstName} onOpenPalette={d.openPalette} />

      <AISuggestions
        collections={d.collections}
        suggestions={d.suggestions}
        onReviewDuplicate={d.reviewDuplicate}
        onViewCollection={d.openCollection}
      />

      <FileBrowser
        files={d.homeFiles}
        uploads={d.uploads}
        realCollections={d.collections}
        onCancelUpload={d.cancelUpload}
        onOpenFile={d.openFile}
        onDownloadFile={d.downloadFile}
        onOpenCollection={d.openCollection}
        onSeeAllCollections={d.goToCollections}
      />
    </>
  );
}
