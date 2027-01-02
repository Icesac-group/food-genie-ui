import { FAVICON_ICO_BASE64 } from "@/lib/favicon-assets";

// Multi-size .ico (16/32/48) of the designer sparkle-o mark, served
// from embedded bytes because binary files cannot be pushed through
// the GitHub connector used for these PRs. See docs/favicon.md.
export function GET() {
  return new Response(Buffer.from(FAVICON_ICO_BASE64, "base64"), {
    headers: {
      "Content-Type": "image/x-icon",
      "Cache-Control": "public, max-age=86400",
    },
  });
}
