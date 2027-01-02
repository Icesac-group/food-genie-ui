import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
export const metadata: Metadata = pageMetadata({
  title: "How It Works",
  description: "Pick your plan, choose meals from the weekly menu before Thursday cutoff, and FoodGenie cooks fresh and delivers Monday and Thursday across Toronto. Skip, pause or cancel anytime.",
  path: "/how-it-works",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
