"use client";

import { useParams } from "next/navigation";
import { CollectionDetailView } from "@/components/dashboard/DashboardViews";

export default function CollectionDetailPage() {
  const params = useParams<{ id: string }>();
  return <CollectionDetailView collectionId={params.id} />;
}
