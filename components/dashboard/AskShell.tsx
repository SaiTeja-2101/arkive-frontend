"use client";

import { createContext, useCallback, useContext, useState } from "react";
import { useRouter } from "next/navigation";
import { Sidebar } from "./Sidebar";
import { ChatHistoryPane } from "./ChatHistoryPane";
import { useLocalStorageState } from "@/lib/use-local-storage-state";
import { cn } from "@/lib/utils";
import type { BackendCollectionSummary } from "@/lib/api";

/* -------------------------------------------------------------------------- */
/* Mobile drawer coordination — ChatThread / EmptyAsk read this context to    */
/* render hamburger + chats buttons in their title bars and to open the right */
/* drawer on tap. Only present inside AskShell.                               */
/* -------------------------------------------------------------------------- */
type AskMobileContext = {
  openSidebar: () => void;
  openHistory: () => void;
};
const askMobileCtx = createContext<AskMobileContext | null>(null);
export function useAskMobile(): AskMobileContext | null {
  return useContext(askMobileCtx);
}

export type ChatSummary = {
  id: string;
  title: string;
  createdAt: string;
  lastMessageAt: string;
  messageCount: number;
  preview?: string | null;
};

/* -------------------------------------------------------------------------- */
/* AskShell — outer chrome for /dashboard/ask/*                                */
/*                                                                             */
/* Three columns:                                                              */
/*   [ Sidebar 224 ]  [ ChatHistoryPane 300 ]  [ children — flex ]             */
/*                                                                             */
/* Sidebar's "+ New" + palette + non-ask nav clicks route back to /dashboard   */
/* so the experience stays consistent without duplicating upload state here.   */
/* -------------------------------------------------------------------------- */

export function AskShell({
  user,
  initialChats,
  initialCollections = [],
  children,
}: {
  user: { name: string; email: string };
  initialChats: ChatSummary[];
  initialCollections?: BackendCollectionSummary[];
  children: React.ReactNode;
}) {
  const router = useRouter();

  const [sidebarCollapsed, setSidebarCollapsed] = useLocalStorageState(
    "arkive.sidebar.collapsed",
    false,
  );
  const [historyCollapsed, setHistoryCollapsed] = useLocalStorageState(
    "arkive.history.collapsed",
    false,
  );

  const [sidebarMobileOpen, setSidebarMobileOpen] = useState(false);
  const [historyMobileOpen, setHistoryMobileOpen] = useState(false);

  // Only one drawer open at a time — opening one closes the other.
  const openSidebar = useCallback(() => {
    setHistoryMobileOpen(false);
    setSidebarMobileOpen(true);
  }, []);
  const openHistory = useCallback(() => {
    setSidebarMobileOpen(false);
    setHistoryMobileOpen(true);
  }, []);

  const goHome = useCallback(() => router.push("/dashboard"), [router]);

  // Sidebar's pick callbacks supply a File[]; we ignore them and just route
  // home — uploads from /ask aren't supported in this revision.
  const goHomeIgnoreFiles = useCallback(
    () => router.push("/dashboard"),
    [router],
  );

  const onNavigate = useCallback(
    (id: string) => {
      if (id === "ask") return; // already here
      // Route to the actual destination (was: always "/dashboard", which made
      // e.g. Recent take two clicks from Atlas).
      router.push(id === "home" ? "/dashboard" : `/dashboard/${id}`);
    },
    [router],
  );

  const collectionsTotal = initialCollections.reduce(
    (sum, c) => sum + (c.fileCount ?? 0),
    0,
  );

  return (
    <askMobileCtx.Provider value={{ openSidebar, openHistory }}>
      <div className="min-h-screen bg-bg">
        <Sidebar
          active="ask"
          onNavigate={onNavigate}
          onOpenPalette={() => router.push("/dashboard/search")}
          onPickFiles={goHomeIgnoreFiles}
          onPickFolder={goHomeIgnoreFiles}
          onCreateCollection={goHome}
          user={user}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
          mobileOpen={sidebarMobileOpen}
          onMobileClose={() => setSidebarMobileOpen(false)}
          collectionsBadge={collectionsTotal > 0 ? String(collectionsTotal) : undefined}
        />

        <div
          className={cn(
            "flex transition-[margin-left] duration-150 ease-out",
            sidebarCollapsed ? "md:ml-[64px]" : "md:ml-[224px]",
          )}
        >
          <ChatHistoryPane
            initialChats={initialChats}
            collapsed={historyCollapsed}
            onToggleCollapse={() => setHistoryCollapsed((v) => !v)}
            mobileOpen={historyMobileOpen}
            onMobileClose={() => setHistoryMobileOpen(false)}
          />
          <main className="@container min-h-screen min-w-0 flex-1 bg-bg md:border-l md:border-line/70">
            {children}
          </main>
        </div>
      </div>
    </askMobileCtx.Provider>
  );
}
