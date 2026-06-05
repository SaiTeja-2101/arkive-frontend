import type { Metadata } from "next";
import { SharePageClient } from "./SharePageClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Shared file · Arkive",
  robots: { index: false, follow: false },
};

export default async function SharePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <SharePageClient token={token} />;
}
