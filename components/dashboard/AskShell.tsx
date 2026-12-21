"use client";

import { createContext, useCallback, useContext, useState } from "react";
import { useRouter } from "next/navigation";
import { Sidebar } from "./Sidebar";
import { ChatHistoryPane } from "./ChatHistoryPane";
import { useLocalStorageState } from "@/lib/use-local-storage-state";
import { cn } from "@/lib/utils";
import type { BackendCollectionSummary, StorageUsage } from "@/lib/api";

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
  storage,
  children,
}: {
  user: { name: string; email: string };
  initialChats: ChatSummary[];
  initialCollections?: BackendCollectionSummary[];
  storage?: StorageUsage;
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

  const onNavigate = useCallback(
    (id: string) => {
      if (id === "ask") return; // already here
      // Route to the actual destination (was: always "/dashboard", which made
      // e.g. Recent take two clicks from Atlas).
      router.push(id === "home" ? "/dashboard" : `/dashboard/${id}`);
    },
    [router],
  );

  const collectionsTotal = initialCollections.length;

  return (
    <askMobileCtx.Provider value={{ openSidebar, openHistory }}>
      <div className="min-h-screen bg-bg">
        <Sidebar
          active="ask"
          storage={storage}
          onNavigate={onNavigate}
          onOpenPalette={() => router.push("/dashboard/search")}
          onOpenUpload={() => router.push("/dashboard?new=upload")}
          onCreateCollection={() => router.push("/dashboard?new=collection")}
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
          <main className="@container min-h-screen min-w-0 flex-1 bg-bg">
            {children}
          </main>
        </div>
      </div>
    </askMobileCtx.Provider>
  );
}
