/* -------------------------------------------------------------------------- */
/* Date grouping for the chat history pane.                                    */
/*                                                                             */
/* Buckets, in fixed order:                                                    */
/*   today      — same calendar day in the user's local timezone               */
/*   yesterday  — the calendar day before today                                */
/*   last7      — within the past 7 days, excluding today + yesterday          */
/*   last30     — within the past 30 days, excluding the above                 */
/*   older      — anything earlier                                             */
/* -------------------------------------------------------------------------- */

export type DateBucket = "today" | "yesterday" | "last7" | "last30" | "older";

export type GroupedChats<T extends { lastMessageAt: string }> = {
  today: T[];
  yesterday: T[];
  last7: T[];
  last30: T[];
  older: T[];
};

function startOfDay(d: Date): Date {
  const out = new Date(d);
  out.setHours(0, 0, 0, 0);
  return out;
}

export function bucketFor(when: Date, now = new Date()): DateBucket {
  const today = startOfDay(now);
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const sevenDaysAgo = new Date(today);
  sevenDaysAgo.setDate(today.getDate() - 7);
  const thirtyDaysAgo = new Date(today);
  thirtyDaysAgo.setDate(today.getDate() - 30);

  if (when >= today) return "today";
  if (when >= yesterday) return "yesterday";
  if (when >= sevenDaysAgo) return "last7";
  if (when >= thirtyDaysAgo) return "last30";
  return "older";
}

export function groupByDate<T extends { lastMessageAt: string }>(
  chats: T[],
  now = new Date(),
): GroupedChats<T> {
  const out: GroupedChats<T> = {
    today: [],
    yesterday: [],
    last7: [],
    last30: [],
    older: [],
  };
  for (const c of chats) {
    out[bucketFor(new Date(c.lastMessageAt), now)].push(c);
  }
  return out;
}

export const BUCKET_LABELS: Record<DateBucket, string> = {
  today: "Today",
  yesterday: "Yesterday",
  last7: "Last 7 days",
  last30: "Last 30 days",
  older: "Older",
};
