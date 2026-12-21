"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CalendarDays, FileText, ScanText, Search } from "lucide-react";
import { SEARCH_QUERY_LIMIT, searchHref } from "@/lib/search";
import { Headland } from "./Headland";

export const quickFilters = [
  { label: "PDFs", icon: FileText, filters: { type: "pdf" } },
  { label: "Images with text", icon: ScanText, filters: { type: "image-text" } },
  { label: "This week", icon: CalendarDays, filters: { uploaded: "this-week" } },
] as const;

export function SearchHero() {
  const router = useRouter();

  return (
    <section aria-label="Find files" className="home-search workspace-panel relative isolate overflow-hidden">
      <Headland />
      <div className="home-search-tools">
        <form
          role="search"
          className="workspace-input-shell"
          onSubmit={(event) => {
            event.preventDefault();
            const q = String(new FormData(event.currentTarget).get("q") ?? "").trim();
            router.push(searchHref({ q }));
          }}
        >
          <Search size={18} strokeWidth={1.8} className="shrink-0" aria-hidden="true" />
          <input
            type="search"
            name="q"
            aria-label="Search files and contents"
            placeholder="Search files and contents"
            maxLength={SEARCH_QUERY_LIMIT}
          />
          <button type="submit" aria-label="Search" title="Search" className="workspace-button workspace-icon">
            <ArrowRight size={18} aria-hidden="true" />
          </button>
        </form>
        <nav aria-label="Quick filters" className="flex items-center gap-1 sm:gap-2">
          {quickFilters.map(({ label, icon: Icon, filters }) => (
            <Link key={label} href={searchHref({ q: "", ...filters })} className="workspace-button workspace-quiet">
              <Icon size={15} strokeWidth={1.7} aria-hidden="true" />{label}
            </Link>
          ))}
        </nav>
      </div>
    </section>
  );
}
