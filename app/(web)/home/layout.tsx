import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
export const metadata: Metadata = pageMetadata({
  title: "Nigerian Meals Delivered Weekly in Toronto",
  description: "Home-style Nigerian meals delivered weekly in Toronto: jollof rice, egusi soup, ewedu, okpa and more, cooked fresh twice a week. Launching this spring, join the waitlist.",
  path: "/home",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
