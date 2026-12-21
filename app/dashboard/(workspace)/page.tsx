"use client";

import { useDashboard } from "@/components/dashboard/DashboardChrome";
import { SearchHero } from "@/components/dashboard/SearchHero";
import { AISuggestions } from "@/components/dashboard/AISuggestions";
import { FileBrowser } from "@/components/dashboard/FileBrowser";

export default function DashboardHomePage() {
  const d = useDashboard();

  return (
    <>
      <SearchHero />
      <FileBrowser
        files={d.homeFiles}
        uploads={d.uploads}
        collections={d.collections}
        onCancelUpload={d.cancelUpload}
        onRetryUpload={d.retryUpload}
        onReplaceUpload={d.replaceUploadFile}
        onOpenFile={d.openFile}
        onDownloadFile={d.downloadFile}
        onOpenCollection={d.openCollection}
        onSeeAllCollections={d.goToCollections}
        onUpload={d.openUpload}
      />
      <AISuggestions
        collections={d.collections}
        suggestions={d.suggestions}
        onReviewDuplicate={d.reviewDuplicate}
        onViewCollection={d.openCollection}
      />
    </>
  );
}
