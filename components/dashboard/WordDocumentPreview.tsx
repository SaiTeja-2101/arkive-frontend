"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import type { WordBlock, WordImage, WordPreviewData } from "./word-preview";

export function WordDocumentPreview({ data }: { data: WordPreviewData }) {
  if (!data.pages.length) {
    return <p className="mx-auto my-8 max-w-md px-5 text-sm text-fg">There’s no readable content in this Word preview. You can download the original.</p>;
  }
  return (
    <div className="mx-auto flex w-full max-w-[84ch] flex-col gap-4 px-2 py-4 sm:gap-6 sm:px-5 sm:py-6">
      {data.limited && (
        <p className="rounded-lg border border-line bg-surface px-4 py-2.5 text-xs leading-relaxed text-fg" role="status">
          Partial Word preview. Download the original to see all content.
        </p>
      )}
      {data.pages.map((blocks, index) => (
        <section key={index} aria-label={data.pages.length > 1 ? "Word page " + (index + 1) : "Word document"}
          className="min-w-0 rounded-lg border border-line bg-surface px-4 py-5 text-[15px] leading-relaxed text-heading shadow-sm sm:px-8 sm:py-8">
          {data.pages.length > 1 && (
            <p className="mb-5 border-b border-line pb-2 font-mono text-[11px] tabular-nums text-fg/70">
              Page {index + 1} of {data.pages.length}
            </p>
          )}
          {blocks.map((block, blockIndex) => block.kind === "paragraph"
            ? <WordParagraph key={blockIndex} block={block} images={data.images} />
            : <div key={blockIndex} className="my-4 overflow-x-auto">
                <table className="w-full border-collapse border border-line-strong text-sm">
                  <tbody>
                    {block.rows.map((row, rowIndex) => (
                      <tr key={rowIndex}>
                        {row.map((cell, cellIndex) => (
                          <td key={cellIndex} colSpan={cell.span} className="border border-line-strong px-2.5 py-2 align-top">
                            {cell.paragraphs.map((entry, entryIndex) => <WordParagraph key={entryIndex} block={entry} images={data.images} />)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>)}
        </section>
      ))}
    </div>
  );
}

function WordParagraph({ block, images }: {
  block: Extract<WordBlock, { kind: "paragraph" }>;
  images: Map<string, WordImage>;
}) {
  const Tag = block.heading ? "h3" : "p";
  return (
    <Tag className={cn("mb-2.5 whitespace-pre-wrap break-words last:mb-0", block.heading && "mt-3 font-heading text-lg font-semibold")}
      style={{ textAlign: block.align }}>
      {block.runs.map((run, index) => {
        if (run.kind === "image") {
          const image = images.get(run.id);
          return image ? <WordPicture key={index} image={image} alt={run.alt} width={run.width} height={run.height} />
            : <span key={index} className="text-xs text-fg/70">[Image unavailable in preview]</span>;
        }
        return <span key={index} className={cn(run.bold && "font-semibold", run.italic && "italic", run.underline && "underline")}>{run.value}</span>;
      })}
    </Tag>
  );
}

function WordPicture({ image, alt, width, height }: { image: WordImage; alt: string; width?: number; height?: number }) {
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const url = URL.createObjectURL(new Blob([new Uint8Array(image.bytes)], { type: image.mime }));
    element.src = url;
    return () => {
      element.removeAttribute("src");
      URL.revokeObjectURL(url);
    };
  }, [image]);
  // The image is a local blob created from a validated raster entry in the Word file.
  // eslint-disable-next-line @next/next/no-img-element
  return <img ref={ref} alt={alt} width={width}
    style={{ aspectRatio: width && height ? width + " / " + height : undefined }}
    className="my-2 block h-auto max-h-[68dvh] max-w-full rounded-sm object-contain" />;
}
