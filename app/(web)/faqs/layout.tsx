import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { faqJsonLd } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "FAQs",
  description: "FoodGenie FAQs: launch timing, weekly meal plans, Thursday cutoff, Monday and Thursday delivery in Toronto, skip, pause and cancel, allergens and reheating.",
  path: "/faqs",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd()) }} />
      {children}
    </>
  );
}
