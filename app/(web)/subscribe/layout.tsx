import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
export const metadata: Metadata = pageMetadata({
  title: "Subscribe, Weekly Nigerian Meal Plans",
  description: "Subscribe to weekly Nigerian meal plans in Toronto: 3, 5 or 8 meals per week, fresh Monday and Thursday delivery, skip or pause anytime before Thursday cutoff.",
  path: "/subscribe",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
