import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import Workspace from "@/components/counsellor/Workspace";
import { Loading, Shell } from "@/components/counsellor/parts";

export const metadata: Metadata = { title: "مساحة المرشد | وَسَط" };
export const viewport: Viewport = { themeColor: "#1c1442" };

export default function CounsellorPage() {
  return <Suspense fallback={<Shell><Loading /></Shell>}><Workspace /></Suspense>;
}
