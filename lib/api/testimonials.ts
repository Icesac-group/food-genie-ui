import { http, unwrap } from "./http";

export interface Testimonial {
  _id?: string;
  name: string;
  role?: string;
  location?: string;
  content: string;
  rating?: number;
  order?: number;
  isActive?: boolean;
}

function isUsableTestimonial(item: any): item is Testimonial {
  return (
    item != null &&
    typeof item.name === "string" &&
    item.name.trim() !== "" &&
    typeof item.content === "string" &&
    item.content.trim() !== "" &&
    item.isActive !== false
  );
}

/**
 * Normalise a GET /testimonials payload into an ordered list.
 * Accepts a bare array and the same list wrapped in { success, data }
 * (or nested under a testimonials/items key).
 */
export function normalizeTestimonials(payload: any): Testimonial[] {
  const data = unwrap(payload);
  const list = Array.isArray(data)
    ? data
    : Array.isArray(data?.testimonials)
      ? data.testimonials
      : Array.isArray(data?.items)
        ? data.items
        : [];

  return list
    .filter(isUsableTestimonial)
    .sort(
      (a: Testimonial, b: Testimonial) =>
        (a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER)
    );
}

// Real backend route: GET /api/testimonials (NEXT_PUBLIC_API_URL already ends
// in /api, and http() routes browser calls through /api/proxy).
export async function getTestimonials(): Promise<Testimonial[]> {
  return normalizeTestimonials(await http("/testimonials"));
}
