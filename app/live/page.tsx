import type { Metadata } from "next";
import Live from "@/components/live/Live";

export const metadata: Metadata = { title: "وَسَط | الشاشات الثلاث" };

export default function LivePage() {
  return <Live />;
}
