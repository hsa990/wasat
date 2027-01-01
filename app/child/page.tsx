import type { Metadata } from "next";
import Journey from "@/components/child/Journey";

/** Neutral until the client knows the hide screen is not active, so a reload never shows the app's name. */
export const metadata: Metadata = { title: "نجوم" };

export default function ChildPage() {
  return <Journey />;
}