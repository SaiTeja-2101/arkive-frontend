"use client";

import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { SEARCH_QUERY_LIMIT, searchHref } from "@/lib/search";

export function SearchHero({ greeting }: { greeting: string }) {
  const router = useRouter();

  return (
    <section aria-labelledby="workspace-greeting">
      <h1 id="workspace-greeting" className="font-heading text-4xl font-bold tracking-[-0.035em] text-heading md:text-[44px]">
        Welcome back, <span className="font-serif font-normal italic text-accent">{greeting}.</span>
      </h1>
      <form
        role="search"
        className="mt-7 flex max-w-[760px] items-center gap-2 rounded-xl border border-line-strong bg-surface p-2 pl-3 shadow-sm focus-within:border-accent sm:gap-3 sm:pl-4"
        onSubmit={(event) => {
          event.preventDefault();
          const q = String(new FormData(event.currentTarget).get("q") ?? "").trim();
          router.push(searchHref({ q }));
        }}
      >
        <Search size={19} className="shrink-0 text-accent" aria-hidden="true" />
        <input
          type="search"
          name="q"
          aria-label="Search files and contents"
          placeholder="Search files and contents"
          maxLength={SEARCH_QUERY_LIMIT}
          className="min-w-0 flex-1 bg-transparent py-2 text-base text-heading outline-none placeholder:text-fg/65"
        />
        <button type="submit" className="min-h-10 shrink-0 rounded-lg bg-accent px-3 text-sm font-semibold text-accent-on hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:px-4">
          Search
        </button>
      </form>
    </section>
  );
}
