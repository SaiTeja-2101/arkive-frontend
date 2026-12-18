import { unzipSync } from "fflate";
import { read, utils } from "xlsx";
import { decodePreviewText, TABLE_COLUMNS, TABLE_ROWS, WORKBOOK_SHEETS, type PreviewData } from "@/lib/preview-formats";

self.onmessage = ({ data }: MessageEvent<{ buffer: ArrayBuffer; delimiter: string | null }>) => {
  try {
    const bytes = new Uint8Array(data.buffer);
    if (!data.delimiter && bytes[0] === 0x50 && bytes[1] === 0x4b) {
      let total = 0;
      let entries = 0;
      unzipSync(bytes, { filter(entry) {
        total += entry.originalSize;
        entries += 1;
        if (total > 48 * 1024 * 1024 || entries > 2000) throw new Error("Workbook exceeds preview limits.");
        return false;
      } });
    }
    const options = { sheetRows: TABLE_ROWS + 1, cellFormula: false, cellHTML: false };
    const workbook = data.delimiter
      ? read(decodePreviewText(bytes), { ...options, type: "string", raw: true, FS: data.delimiter })
      : read(bytes, options);
    const sheets = workbook.SheetNames.slice(0, WORKBOOK_SHEETS).map((name) => {
      const sheet = workbook.Sheets[name];
      const empty = { name, startColumn: 0, startRow: 0, rows: [], limited: false };
      const reference = sheet["!ref"];
      if (!reference) return empty;
      const range = utils.decode_range(reference);
      const fullRange = utils.decode_range(sheet["!fullref"] ?? reference);
      const rowCount = Math.min(range.e.r - range.s.r + 1, TABLE_ROWS);
      const columnCount = Math.min(range.e.c - range.s.c + 1, TABLE_COLUMNS);
      const rows = Array.from({ length: rowCount }, (_, row) =>
        Array.from({ length: columnCount }, (_, column) => {
          const cell = sheet[utils.encode_cell({ r: range.s.r + row, c: range.s.c + column })];
          return cell ? (cell.w ?? String(cell.v ?? "")).slice(0, 500) : "";
        }),
      );
      return {
        name, rows, startColumn: range.s.c, startRow: range.s.r,
        limited: fullRange.e.r >= range.s.r + TABLE_ROWS || fullRange.e.c >= range.s.c + TABLE_COLUMNS,
      };
    });
    const workbookPreview: PreviewData = { kind: "workbook", sheets, limited: workbook.SheetNames.length > WORKBOOK_SHEETS };
    self.postMessage(workbookPreview);
  } catch {
    self.postMessage(null);
  }
};
