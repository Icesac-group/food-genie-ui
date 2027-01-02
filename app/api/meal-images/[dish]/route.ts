// Serves generated dish images (WebP) stored as base64 text modules in
// lib/meal-image-data, so they ship with the repo without a binary upload
// or external host. Replace with real kitchen photos / CDN URLs at launch.
const LOADERS: Record<string, () => Promise<{ data: string }>> = {
  "ewedu-soup": () => import("@/lib/meal-image-data/ewedu-soup"),
  okpa: () => import("@/lib/meal-image-data/okpa"),
  "beans-and-yam": () => import("@/lib/meal-image-data/beans-and-yam"),
  "bitterleaf-soup": () => import("@/lib/meal-image-data/bitterleaf-soup"),
  "jollof-rice": () => import("@/lib/meal-image-data/jollof-rice"),
  "egusi-soup": () => import("@/lib/meal-image-data/egusi-soup"),
  suya: () => import("@/lib/meal-image-data/suya"),
  "pepper-soup": () => import("@/lib/meal-image-data/pepper-soup"),
  "efo-riro": () => import("@/lib/meal-image-data/efo-riro"),
  ofada: () => import("@/lib/meal-image-data/ofada"),
  "moi-moi": () => import("@/lib/meal-image-data/moi-moi"),
  "afang-soup": () => import("@/lib/meal-image-data/afang-soup"),
};

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ dish: string }> }
) {
  const { dish } = await params;
  const slug = dish.replace(/\.webp$/, "");
  const load = LOADERS[slug];
  if (!load) return new Response("Not found", { status: 404 });
  const { data } = await load();
  return new Response(Buffer.from(data, "base64"), {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
