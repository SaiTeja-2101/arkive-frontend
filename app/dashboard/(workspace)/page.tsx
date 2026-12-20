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
      <SearchHero greeting={d.user.firstName} />

      <div className="mb-6 flex justify-end">
        <Link href="/dashboard/review-uploads" className="inline-flex items-center gap-2 rounded-lg border border-line bg-card/60 px-3.5 py-2.5 text-sm font-medium text-heading transition-colors hover:border-line-strong hover:bg-surface focus-visible:outline-2 focus-visible:outline-accent">
          <Inbox size={15} className="text-accent" aria-hidden="true" />
          Review uploads
          <ArrowUpRight size={14} className="text-muted" aria-hidden="true" />
        </Link>
      </div>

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
