import { largeIconResponse } from "@/lib/favicon-render";

// Apple touch icon (180x180): full stacked designer logo, white on
// brand orange. Generated from the logo-pack pixels in
// lib/favicon-assets.ts; see docs/favicon.md.
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return largeIconResponse(180);
}
