/* -------------------------------------------------------------------------- */
/* NDJSON event stream consumer for /api/chats/:id/messages                    */
/* -------------------------------------------------------------------------- */

export type SourceRef = {
  id: number;
  fileId: string;
  name: string;
  snippets: string[];
  pageNumber?: number;
  /** File type + size for the source card (absent on older persisted messages). */
  mime?: string;
  size?: number;
};

export type ChatStreamEvent =
  | { type: "sources"; sources: SourceRef[] }
  | { type: "delta"; text: string }
  | { type: "done" }
  | { type: "error"; message: string };

export async function* consumeChatStream(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<ChatStreamEvent, void, unknown> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let nl = buffer.indexOf("\n");
    while (nl !== -1) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      nl = buffer.indexOf("\n");
      if (!line) continue;
      try {
        yield JSON.parse(line) as ChatStreamEvent;
      } catch {
        // Skip malformed lines defensively.
      }
    }
  }
  if (buffer.trim()) {
    try {
      yield JSON.parse(buffer) as ChatStreamEvent;
    } catch {
      /* trailing junk — ignore */
    }
  }
}
