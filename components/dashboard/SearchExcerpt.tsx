import { Fragment } from "react";

export function SearchExcerpt({ snippet }: { snippet: string }) {
  // ts_headline uses paired markers. Render intervening file text as React
  // text nodes, including anything that happens to look like HTML.
  return snippet.split(/\[\[h]]([\s\S]*?)\[\[\/h]]/g).map((part, index) =>
    index % 2 ? (
      <mark key={index} className="workspace-match px-0.5 font-medium">
        {part}
      </mark>
    ) : <Fragment key={index}>{part}</Fragment>,
  );
}
