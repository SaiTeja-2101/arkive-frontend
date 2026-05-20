/* -------------------------------------------------------------------------- */
/* Tiny pub/sub for "refresh the chat-history list" signals.                   */
/*                                                                             */
/* ChatThread fires it when a stream completes (so the auto-generated title    */
/* appears) or when a chat is renamed. ChatHistoryPane subscribes and reloads. */
/* -------------------------------------------------------------------------- */

type Listener = () => void;
const listeners = new Set<Listener>();

export function subscribeChatListRefresh(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function triggerChatListRefresh(): void {
  for (const fn of listeners) fn();
}
