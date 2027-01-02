import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
export const metadata: Metadata = pageMetadata({
  title: "About Us, Our Story",
  description: "FoodGenie brings home-style Nigerian meals to busy professionals in Toronto. Convenience, community and culture, fresh twice weekly. Our story and promise.",
  path: "/about-us",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
