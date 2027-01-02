import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
export const metadata: Metadata = pageMetadata({
  title: "This Week's Nigerian Menu",
  description: "This week's FoodGenie menu and weekly specials. Choose 3, 5 or 8 home-style Nigerian meals before the Thursday cutoff for Monday and Thursday delivery in Toronto.",
  path: "/weekly-menu",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
