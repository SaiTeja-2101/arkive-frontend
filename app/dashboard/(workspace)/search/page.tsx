import { Suspense } from "react";
import { SearchWorkspace } from "@/components/dashboard/SearchWorkspace";

export default function SearchPage() {
  return (
    <Suspense fallback={<h1 className="font-heading text-3xl font-semibold text-heading">Search files</h1>}>
      <SearchWorkspace />
    </Suspense>
  );
}
