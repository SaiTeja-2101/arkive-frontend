import { Inter } from "next/font/google";
import type { ReactNode } from "react";
import "./workspace.css";

const inter = Inter({ subsets: ["latin"], display: "swap", variable: "--font-workspace-inter" });

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return <div className={`arkive-workspace ${inter.variable}`}>{children}</div>;
}
