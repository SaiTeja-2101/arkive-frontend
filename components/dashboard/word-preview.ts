import { decodePreviewText } from "@/lib/preview-formats";

const WORD_NAMESPACES = [
  "http://schemas.openxmlformats.org/wordprocessingml/2006/main",
  "http://purl.oclc.org/ooxml/wordprocessingml/main",
];
const DOCUMENT_REL = [
  "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
  "http://purl.oclc.org/ooxml/officeDocument/relationships",
];
const PACKAGE_REL = "http://schemas.openxmlformats.org/package/2006/relationships";
const MAX_XML = 8 * 1024 * 1024;
const MAX_IMAGE = 4 * 1024 * 1024;
const MAX_IMAGES = 16 * 1024 * 1024;
const MAX_ENTRIES = 4_000;
const MAX_BLOCKS = 4_000;
const MAX_TEXT = 750_000;
const MAX_INLINE = 50_000;

type WordText = { kind: "text"; value: string; bold: boolean; italic: boolean; underline: boolean };
type WordPicture = { kind: "image"; id: string; alt: string; width?: number; height?: number };
type WordBreak = { kind: "page" };
type Inline = WordText | WordPicture;
type Token = Inline | WordBreak;
type Paragraph = { kind: "paragraph"; runs: Inline[]; heading: boolean; align?: "left" | "center" | "right" | "justify" };
type Cell = { paragraphs: Paragraph[]; span: number };
type Table = { kind: "table"; rows: Cell[][] };
export type WordBlock = Paragraph | Table;
export type WordImage = { mime: string; bytes: Uint8Array };
export type WordPreviewData = {
  kind: "word";
  pages: WordBlock[][];
  images: Map<string, WordImage>;
  limited: boolean;
};

function parseXml(bytes: Uint8Array) {
  const source = decodePreviewText(bytes);
  if (/<!DOCTYPE/i.test(source)) throw new Error("Couldn’t read this Word document.");
  const doc = new DOMParser().parseFromString(source, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) throw new Error("Couldn’t read this Word document.");
  return doc;
}

function isWord(node: Element, name: string) {
  return node.localName === name && WORD_NAMESPACES.includes(node.namespaceURI ?? "");
}

function child(node: Element | undefined, name: string) {
  return node && Array.from(node.children).find((part) => isWord(part, name));
}

function enabled(node: Element | undefined) {
  return !!node && !["0", "false", "off", "none"].includes(node.getAttributeNS(node.namespaceURI, "val") ?? "");
}

function imageMime(bytes: Uint8Array): string | undefined {
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) return "image/gif";
  if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
      bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return "image/webp";
}

function imageSize(extent: Element | undefined, axis: string): number | undefined {
  const pixels = Number(extent?.getAttribute(axis)) / 9525;
  return Number.isFinite(pixels) && pixels >= 1 && pixels <= 3000 ? Math.round(pixels) : undefined;
}

export async function readWordPreview(bytes: Uint8Array, signal: AbortSignal): Promise<WordPreviewData> {
  const { unzipSync } = await import("fflate");
  signal.throwIfAborted();
  let entries = 0;
  const parts = unzipSync(bytes, {
    filter(entry) {
      entries++;
      if (entries > MAX_ENTRIES) throw new Error("Couldn’t read this Word document within the preview limits.");
      if (entry.name === "word/_rels/document.xml.rels") return entry.originalSize <= 512 * 1024;
      return entry.name === "word/document.xml" && entry.originalSize <= MAX_XML;
    },
  });
  if (!parts["word/document.xml"]) throw new Error("Couldn’t read this Word document within the preview limits.");
  const doc = parseXml(parts["word/document.xml"]);
  const body = child(doc.documentElement, "body");
  if (!body) throw new Error("Couldn’t read the Word document body.");

  let limited = false;
  let textCount = 0;
  let blockCount = 0;
  let inlineCount = 0;
  const usedImages = new Set<string>();
  const pages: WordBlock[][] = [];
  let page: WordBlock[] = [];
  const pushPage = () => {
    if (!page.length) return;
    pages.push(page);
    page = [];
  };

  function paragraph(node: Element): Paragraph {
    const props = child(node, "pPr");
    const style = child(props, "pStyle");
    const align = child(props, "jc");
    const value = align?.getAttributeNS(align.namespaceURI, "val");
    return {
      kind: "paragraph",
      runs: [],
      heading: /^heading[1-9]$/i.test(style?.getAttributeNS(style.namespaceURI, "val") ?? ""),
      align: value === "both" ? "justify" : value === "center" || value === "right" || value === "left" ? value : undefined,
    };
  }

  function tokens(node: Element): Token[] {
    const result: Token[] = [];
    let style = { bold: false, italic: false, underline: false };
    function addText(value: string) {
      if (!value) return;
      const carved = value.slice(0, MAX_TEXT - textCount).replace(/[\uD800-\uDBFF]$/, "");
      if (carved.length < value.length) limited = true;
      if (carved) {
        result.push({ kind: "text", value: carved, ...style });
        textCount += carved.length;
      }
    }
    function visit(item: Element, depth: number) {
      if (++inlineCount > MAX_INLINE || depth > 48) { limited = true; return; }
      const name = item.localName;
      const word = WORD_NAMESPACES.includes(item.namespaceURI ?? "");
      if (word && ["pPr", "rPr", "del", "moveFrom", "instrText"].includes(name)) return;
      if (word && name === "t") { addText(item.textContent ?? ""); return; }
      if (word && (name === "lastRenderedPageBreak" || (name === "br" && item.getAttributeNS(item.namespaceURI, "type") === "page"))) {
        result.push({ kind: "page" });
        return;
      }
      if (word && (name === "br" || name === "cr")) { addText("\n"); return; }
      if (word && (name === "tab" || name === "ptab")) { addText("\t"); return; }
      if (name === "drawing" || name === "pict") {
        const embedded = Array.from(item.getElementsByTagNameNS("*", "*")).find((part) =>
          part.localName === "blip" || part.localName === "imagedata");
        const id = embedded && DOCUMENT_REL.map((ns) =>
          embedded.getAttributeNS(ns, embedded.localName === "blip" ? "embed" : "id")).find(Boolean);
        if (id) {
          const properties = item.getElementsByTagNameNS("*", "docPr")[0];
          const extent = item.getElementsByTagNameNS("*", "extent")[0];
          const alt = properties?.getAttribute("descr") || properties?.getAttribute("title") || "Image in Word document";
          usedImages.add(id);
          result.push({ kind: "image", id, alt, width: imageSize(extent, "cx"), height: imageSize(extent, "cy") });
        }
      }
      if (name === "AlternateContent") {
        const alternate = Array.from(item.children).find((part) => part.localName === "Choice")
          ?? Array.from(item.children).find((part) => part.localName === "Fallback");
        if (alternate) visit(alternate, depth + 1);
        return;
      }
      const previous = style;
      if (word && name === "r") {
        const props = child(item, "rPr");
        style = { bold: enabled(child(props, "b")), italic: enabled(child(props, "i")), underline: enabled(child(props, "u")) };
      }
      for (const nested of item.children) {
        if (inlineCount >= MAX_INLINE) { limited = true; break; }
        visit(nested, depth + 1);
      }
      style = previous;
    }
    visit(node, 0);
    return result;
  }

  function hasContent(runs: Inline[]) {
    return runs.some((run) => run.kind === "image" || run.value.trim());
  }

  function appendParagraph(node: Element) {
    const props = child(node, "pPr");
    if (enabled(child(props, "pageBreakBefore"))) pushPage();
    let line = paragraph(node);
    for (const token of tokens(node)) {
      if (token.kind === "page") {
        if (hasContent(line.runs)) page.push(line);
        pushPage();
        line = paragraph(node);
      } else {
        line.runs.push(token);
      }
    }
    if (hasContent(line.runs)) page.push(line);
    const section = child(props, "sectPr");
    const type = child(section, "type");
    if (section && !["continuous", "nextColumn"].includes(type?.getAttributeNS(type.namespaceURI, "val") ?? "")) pushPage();
  }

  function appendTable(node: Element) {
    const rows: Cell[][] = [];
    for (const item of node.children) {
      if (blockCount >= MAX_BLOCKS) { limited = true; break; }
      if (!isWord(item, "tr")) continue;
      const cells: Cell[] = [];
      for (const cell of item.children) {
        if (blockCount >= MAX_BLOCKS) { limited = true; break; }
        if (!isWord(cell, "tc")) continue;
        blockCount++;
        const gridSpan = child(child(cell, "tcPr"), "gridSpan");
        const span = Number(gridSpan?.getAttributeNS(gridSpan.namespaceURI, "val")) || 1;
        const paragraphs: Paragraph[] = [];
        for (const part of cell.children) {
          if (blockCount >= MAX_BLOCKS) { limited = true; break; }
          if (!isWord(part, "p")) continue;
          blockCount++;
          const block = paragraph(part);
          block.runs = tokens(part).filter((item): item is Inline => item.kind !== "page");
          paragraphs.push(block);
        }
        cells.push({ paragraphs, span: Math.max(1, Math.min(30, Math.trunc(span))) });
      }
      if (cells.length) rows.push(cells);
    }
    if (rows.length) page.push({ kind: "table", rows });
  }

  function walk(container: Element, depth = 0) {
    if (depth > 32) { limited = true; return; }
    for (const node of container.children) {
      if (++blockCount > MAX_BLOCKS) { limited = true; break; }
      if (isWord(node, "p")) appendParagraph(node);
      else if (isWord(node, "tbl")) appendTable(node);
      else if (["sdt", "sdtContent", "customXml", "ins", "moveTo"].some((name) => isWord(node, name))) walk(node, depth + 1);
    }
  }
  walk(body);
  pushPage();

  const images = new Map<string, WordImage>();
  const relationships = parts["word/_rels/document.xml.rels"];
  if (usedImages.size && relationships) {
    const paths = new Map<string, string[]>();
    let rels: Element[] = [];
    try {
      rels = Array.from(parseXml(relationships).getElementsByTagNameNS(PACKAGE_REL, "Relationship"));
    } catch {
      limited = true;
    }
    for (const rel of rels) {
      const id = rel.getAttribute("Id");
      const target = rel.getAttribute("Target")?.replace(/^\/word\//, "");
      if (!id || !usedImages.has(id) || rel.getAttribute("TargetMode")?.toLowerCase() === "external" ||
          !rel.getAttribute("Type")?.endsWith("/image") || !target ||
          !/^media\/[\w .-]+\.(png|jpe?g|gif|webp)$/i.test(target)) continue;
      const path = "word/" + target;
      const ids = paths.get(path) ?? [];
      ids.push(id);
      paths.set(path, ids);
    }
    let size = 0;
    const pictureParts = unzipSync(bytes, {
      filter(entry) {
        if (!paths.has(entry.name)) return false;
        if (entry.originalSize > MAX_IMAGE || size + entry.originalSize > MAX_IMAGES) { limited = true; return false; }
        size += entry.originalSize;
        return true;
      },
    });
    for (const [path, source] of Object.entries(pictureParts)) {
      const mime = imageMime(source);
      if (mime) for (const id of paths.get(path) ?? []) images.set(id, { mime, bytes: source });
    }
  }
  signal.throwIfAborted();
  return { kind: "word", pages, limited: limited || images.size < usedImages.size, images };
}
