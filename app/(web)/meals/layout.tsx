import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
export const metadata: Metadata = pageMetadata({
  title: "Nigerian Meals Menu",
  description: "Browse FoodGenie"s Nigerian meals: party jollof rice, egusi soup with pounded yam, ewedu, okpa, beans and yam, bitterleaf soup and weekly specials, delivered in Toronto.",
  path: "/meals",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
