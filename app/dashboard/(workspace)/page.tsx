"use client";

import Link from "next/link";
import { ArrowUpRight, Inbox } from "lucide-react";
import { useDashboard } from "@/components/dashboard/DashboardChrome";
import { SearchHero } from "@/components/dashboard/SearchHero";
import { AISuggestions } from "@/components/dashboard/AISuggestions";
import { FileBrowser } from "@/components/dashboard/FileBrowser";

export default function DashboardHomePage() {
  const d = useDashboard();

  return (
    <>
      <SearchHero onUpload={d.openUpload} />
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
        afterUploads={
          <Link href="/dashboard/review-uploads" className="workspace-panel mt-8 flex items-center gap-3 p-4 transition-colors duration-150 hover:bg-card">
            <Inbox size={18} className="shrink-0 text-muted" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-heading">Review uploads</span>
              <span className="workspace-meta mt-0.5 block">Check suggested names and collections.</span>
            </span>
            <ArrowUpRight size={16} className="shrink-0 text-muted" aria-hidden="true" />
          </Link>
        }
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
