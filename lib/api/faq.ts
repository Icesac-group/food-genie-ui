import { http, unwrap } from "./http";

export interface FaqItem {
  _id?: string;
  question: string;
  answer: string;
  order?: number;
  isActive?: boolean;
  category?: string;
}

/** FAQs grouped by category, in the order the backend returns them. */
export type FaqByCategory = Record<string, FaqItem[]>;

function isUsableFaq(item: any): item is FaqItem {
  return (
    item != null &&
    typeof item.question === "string" &&
    item.question.trim() !== "" &&
    typeof item.answer === "string" &&
    item.answer.trim() !== "" &&
    item.isActive !== false
  );
}

function sortByOrder(items: FaqItem[]): FaqItem[] {
  return [...items].sort(
    (a, b) => (a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER)
  );
}

/**
 * Normalise a GET /faq payload into FAQs grouped by category.
 * Accepts the grouped object ({ category: [...] }), a flat list of FAQs
 * carrying a `category` field, and either shape wrapped in { success, data }.
 */
export function normalizeFaqs(payload: any): FaqByCategory {
  const data = unwrap(payload);
  const grouped: FaqByCategory = {};

  const add = (category: string, items: any) => {
    if (!Array.isArray(items)) return;
    const usable = sortByOrder(items.filter(isUsableFaq));
    if (usable.length > 0) grouped[category] = usable;
  };

  if (Array.isArray(data)) {
    for (const item of data) {
      // Backend shape: [{ category, faqs: [...] }]
      if (item && typeof item.category === "string" && Array.isArray(item.faqs)) {
        add(item.category, item.faqs);
        continue;
      }
      if (!isUsableFaq(item)) continue;
      const category =
        typeof item.category === "string" && item.category.trim() !== ""
          ? item.category
          : "General Information";
      grouped[category] = [...(grouped[category] ?? []), item];
    }
    for (const category of Object.keys(grouped)) {
      grouped[category] = sortByOrder(grouped[category]);
    }
    return grouped;
  }

  if (data && typeof data === "object") {
    // Tolerate an extra nesting level, e.g. { faqs: { category: [...] } }.
    const source =
      data.faqs && typeof data.faqs === "object"
        ? data.faqs
        : data.categories && typeof data.categories === "object"
          ? data.categories
          : data;
    if (Array.isArray(source)) return normalizeFaqs(source);
    for (const [category, items] of Object.entries(source)) {
      add(category, items);
    }
  }

  return grouped;
}

// Real backend route: GET /api/faq (NEXT_PUBLIC_API_URL already ends in /api,
// and http() routes browser calls through /api/proxy).
export async function getFaqs(): Promise<FaqByCategory> {
  return normalizeFaqs(await http("/faq"));
}
