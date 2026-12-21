"use client";

import { Fragment, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { SourceRef } from "@/lib/chat-stream";

/* -------------------------------------------------------------------------- */
/* Minimal markdown renderer for Gemini answers.                              */
/*                                                                             */
/* Supports the subset of markdown the model actually emits — bold, italic,   */
/* inline code, fenced code blocks, headings (## / ###), ordered + unordered  */
/* lists, paragraphs — and threads the existing [N] / [2,3] citation chips    */
/* through inline content so they keep their click-to-scroll behaviour.       */
/*                                                                             */
/* Why hand-rolled instead of react-markdown:                                  */
/*   - zero extra dependencies                                                 */
/*   - we know the exact dialect (the system prompt constrains output style)   */
/*   - cleaner integration with the citation regex                             */
/* -------------------------------------------------------------------------- */

const CITATION_RE = /\[(\d+(?:\s*,\s*\d+)*)\]/g;
const INLINE_RE =
  /(\*\*([^*]+)\*\*)|(\*([^*\n]+)\*)|(`([^`\n]+)`)|(\[(\d+(?:\s*,\s*\d+)*)\])/g;

type RenderCtx = {
  sources: SourceRef[];
  onJumpToSource: (id: number) => void;
};

/* ------------------------------- Citation chip ---------------------------- */

function CitationChips({
  ids,
  ctx,
}: {
  ids: number[];
  ctx: RenderCtx;
}) {
  return (
    <>
      {ids.map((id, i) => {
        const src = ctx.sources.find((s) => s.id === id);
        return (
          <button
            key={`c-${id}-${i}`}
            type="button"
            disabled={!src}
            title={src ? src.name + (src.pageNumber ? " · Page " + src.pageNumber : "") : "Source unavailable"}
            onClick={() => ctx.onJumpToSource(id)}
            className={cn(
              "mx-[2px] inline-flex h-[22px] min-w-[22px] items-center justify-center rounded-[4px] px-[3px] align-baseline",
              "border border-accent-border bg-accent-subtle text-xs font-semibold workspace-link",
              "transition-colors duration-150 hover:bg-card hover:underline",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40",
              !src && "cursor-default opacity-50",
            )}
            aria-label={src ? `Source ${id}: ${src.name}` : `Source ${id}`}
          >
            {id}
            {i < ids.length - 1 ? "," : ""}
          </button>
        );
      })}
    </>
  );
}

/* --------------------------- Inline tokeniser ----------------------------- */

function renderInline(text: string, ctx: RenderCtx): ReactNode[] {
  const out: ReactNode[] = [];
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  INLINE_RE.lastIndex = 0;
  while ((match = INLINE_RE.exec(text)) !== null) {
    const m = match;
    if (m.index > lastIdx) out.push(text.slice(lastIdx, m.index));

    if (m[1]) {
      // **bold**
      out.push(
        <strong
          key={`b-${m.index}`}
          className="font-medium text-heading"
        >
          {m[2]}
        </strong>,
      );
    } else if (m[3]) {
      // *italic*
      out.push(
        <em
          key={`i-${m.index}`}
          className="italic text-heading/95"
        >
          {m[4]}
        </em>,
      );
    } else if (m[5]) {
      // `code`
      out.push(
        <code
          key={`c-${m.index}`}
          className={cn(
            "rounded-[4px] border border-line/60 bg-card/70 px-[5px] py-[1px]",
            "font-mono text-[12.5px] text-heading",
          )}
        >
          {m[6]}
        </code>,
      );
    } else if (m[7]) {
      // [N] or [N,M] citation
      const ids = m[8].split(",").map((s) => Number(s.trim()));
      out.push(<CitationChips key={`x-${m.index}`} ids={ids} ctx={ctx} />);
    }

    lastIdx = m.index + m[0].length;
  }
  if (lastIdx < text.length) out.push(text.slice(lastIdx));
  return out;
}

/* --------------------------- Block tokeniser ------------------------------ */

type Block =
  | { kind: "heading"; level: 1 | 2 | 3; text: string }
  | { kind: "paragraph"; lines: string[] }
  | { kind: "list"; ordered: boolean; items: string[] }
  | { kind: "code"; lang: string | null; content: string };

function blockify(raw: string): Block[] {
  const blocks: Block[] = [];
  const lines = raw.replace(/\r\n/g, "\n").split("\n");

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];

    // Skip blank lines between blocks
    if (line.trim() === "") {
      i++;
      continue;
    }

    // Fenced code block
    if (/^```/.test(line)) {
      const lang = line.replace(/^```\s*/, "").trim() || null;
      const buf: string[] = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) {
        buf.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++; // consume closing ```
      blocks.push({ kind: "code", lang, content: buf.join("\n") });
      continue;
    }

    // Heading
    const h = /^(#{1,3})\s+(.*)$/.exec(line);
    if (h) {
      blocks.push({
        kind: "heading",
        level: h[1].length as 1 | 2 | 3,
        text: h[2],
      });
      i++;
      continue;
    }

    // List (consume contiguous list lines)
    const listMatch = /^\s*([-*]|\d+\.)\s+(.*)$/.exec(line);
    if (listMatch) {
      const ordered = /\d+\./.test(listMatch[1]);
      const items: string[] = [listMatch[2]];
      i++;
      while (i < lines.length) {
        const next = lines[i];
        if (next.trim() === "") break;
        const nm = /^\s*([-*]|\d+\.)\s+(.*)$/.exec(next);
        if (!nm) {
          // continuation line of the previous item
          items[items.length - 1] += " " + next.trim();
          i++;
          continue;
        }
        items.push(nm[2]);
        i++;
      }
      blocks.push({ kind: "list", ordered, items });
      continue;
    }

    // Paragraph (consume contiguous non-empty, non-special lines)
    const buf: string[] = [line];
    i++;
    while (i < lines.length) {
      const next = lines[i];
      if (next.trim() === "") break;
      if (/^```/.test(next)) break;
      if (/^#{1,3}\s/.test(next)) break;
      if (/^\s*([-*]|\d+\.)\s+/.test(next)) break;
      buf.push(next);
      i++;
    }
    blocks.push({ kind: "paragraph", lines: buf });
  }
  return blocks;
}

/* --------------------------- Block renderer ------------------------------- */

function renderBlock(block: Block, ctx: RenderCtx, key: number): ReactNode {
  switch (block.kind) {
    case "heading": {
      const cls =
        block.level === 1
          ? "text-[20px] font-semibold tracking-[-0.018em]"
          : block.level === 2
            ? "text-[17px] font-semibold tracking-[-0.012em]"
            : "text-[15px] font-semibold tracking-[-0.008em]";
      const inner = renderInline(block.text, ctx);
      const Tag = (`h${block.level}` as unknown) as "h1" | "h2" | "h3";
      return (
        <Tag
          key={key}
          className={cn("mt-2 font-heading text-heading", cls)}
        >
          {inner}
        </Tag>
      );
    }
    case "paragraph": {
      const text = block.lines.join(" ");
      return (
        <p
          key={key}
          className="font-body text-[15px] leading-[1.65] text-fg"
        >
          {renderInline(text, ctx)}
        </p>
      );
    }
    case "list": {
      const Tag = block.ordered ? "ol" : "ul";
      return (
        <Tag
          key={key}
          className={cn(
            "flex flex-col gap-1.5 pl-5 font-body text-[15px] leading-[1.6] text-fg",
            block.ordered ? "list-decimal" : "list-disc",
            "marker:text-muted",
          )}
        >
          {block.items.map((item, i) => (
            <li key={i} className="pl-1">
              {renderInline(item, ctx)}
            </li>
          ))}
        </Tag>
      );
    }
    case "code": {
      return (
        <pre
          key={key}
          className={cn(
            "overflow-x-auto rounded-lg border border-line/70 bg-card/60 px-3.5 py-3",
            "font-mono text-[12.5px] leading-[1.55] text-heading",
          )}
        >
          <code>{block.content}</code>
        </pre>
      );
    }
  }
}

/* ---------------------------- Public component ---------------------------- */

export function MarkdownAnswer({
  text,
  sources,
  onJumpToSource,
  streaming,
}: {
  text: string;
  sources: SourceRef[];
  onJumpToSource: (id: number) => void;
  streaming?: boolean;
}) {
  const ctx: RenderCtx = { sources, onJumpToSource };
  const blocks = blockify(text);

  return (
    <div className="flex flex-col gap-4">
      {blocks.map((b, i) => (
        <Fragment key={i}>{renderBlock(b, ctx, i)}</Fragment>
      ))}
      {streaming && (
        <span
          aria-hidden
          className="ml-[2px] -mt-2 inline-block h-[14px] w-[2px] translate-y-[2px] animate-pulse bg-accent/80 [animation-duration:1.1s]"
        />
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Back-compat re-export: old code paths import renderAnswerWithCitations.    */
/* New surfaces should use <MarkdownAnswer />.                                */
/* -------------------------------------------------------------------------- */

export function renderAnswerWithCitations(
  text: string,
  sources: SourceRef[],
  onJumpToSource: (id: number) => void,
): ReactNode {
  // Simple flow-text version (no block parsing) for callers that only want
  // inline citation chips threaded through plain text.
  CITATION_RE.lastIndex = 0;
  return renderInline(text, { sources, onJumpToSource });
}
