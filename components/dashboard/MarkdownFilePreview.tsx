"use client";

import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";

export default function MarkdownFilePreview({ text }: { text: string }) {
  return (
    <article className="mx-auto w-full max-w-[76ch] break-words px-5 py-8 font-body text-[15px] leading-7 text-fg sm:px-9 sm:py-11
      [&_a]:text-accent [&_a]:underline [&_blockquote]:border-l-2 [&_blockquote]:border-accent [&_blockquote]:pl-4
      [&_code]:rounded [&_code]:bg-card [&_code]:px-1 [&_code]:font-mono [&_code]:text-[0.9em]
      [&_h1]:mb-5 [&_h1]:text-3xl [&_h2]:mb-4 [&_h2]:mt-8 [&_h2]:text-xl [&_h3]:mb-3 [&_h3]:mt-6 [&_h3]:text-lg
      [&_:is(h1,h2,h3,h4)]:font-heading [&_:is(h1,h2,h3,h4)]:font-semibold [&_:is(h1,h2,h3,h4)]:text-heading
      [&_hr]:my-6 [&_hr]:border-line [&_li]:my-1 [&_ol]:my-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:my-4
      [&_pre]:my-5 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-card [&_pre]:p-4
      [&_strong]:font-semibold [&_strong]:text-heading [&_table]:my-4 [&_td]:border [&_td]:border-line [&_td]:px-3
      [&_th]:border [&_th]:border-line [&_th]:bg-card [&_th]:px-3 [&_ul]:my-4 [&_ul]:list-disc [&_ul]:pl-6">
      <Markdown
        skipHtml
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ children, href }) => /^https?:\/\//i.test(href ?? "")
            ? <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>
            : <span>{children}</span>,
          img: ({ alt }) => alt ? <span className="text-muted">[{alt}]</span> : null,
          table: ({ children }) => <div className="overflow-x-auto"><table>{children}</table></div>,
        }}
      >
        {text}
      </Markdown>
    </article>
  );
}
