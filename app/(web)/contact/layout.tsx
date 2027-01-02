import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
export const metadata: Metadata = pageMetadata({
  title: "Contact Us",
  description: "Contact FoodGenie about Nigerian meal delivery in Toronto, the spring launch waitlist, subscriptions and delivery areas.",
  path: "/contact",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
