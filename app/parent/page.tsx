import type { Metadata } from "next";
import ParentApp from "@/components/parent/ParentApp";

export const metadata: Metadata = { title: "وَسَط | رسائل الوالدين" };

export default async function ParentPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await searchParams;
  return <ParentApp />;
}
