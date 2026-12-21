"use client";

import { useRouter } from "next/navigation";
import { Search, Upload } from "lucide-react";
import { SEARCH_QUERY_LIMIT, searchHref } from "@/lib/search";

export function SearchHero({ onUpload }: { onUpload: () => void }) {
  const router = useRouter();

  return (
    <section aria-labelledby="workspace-heading">
      <h1 id="workspace-heading" className="workspace-title">Home</h1>
      <div className="mt-4 flex min-w-0 flex-wrap items-center gap-2">
        <form
          role="search"
          className="flex min-w-0 flex-[1_1_220px] items-center gap-2 sm:max-w-[600px]"
          onSubmit={(event) => {
            event.preventDefault();
            const q = String(new FormData(event.currentTarget).get("q") ?? "").trim();
            router.push(searchHref({ q }));
          }}
        >
          <div className="workspace-input-shell min-w-0 flex-1">
            <Search size={16} className="shrink-0" aria-hidden="true" />
            <input
              type="search"
              name="q"
              aria-label="Search files and contents"
              placeholder="Search files"
              maxLength={SEARCH_QUERY_LIMIT}
            />
          </div>
          <button type="submit" className="workspace-button">Search</button>
        </form>
        <button type="button" onClick={onUpload} className="workspace-button workspace-primary ml-auto">
          <Upload size={16} aria-hidden="true" /> Upload
        </button>
      </div>
    </section>
  );
}
