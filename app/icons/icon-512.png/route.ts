import { largeIconResponse } from "@/lib/favicon-render";

export function GET() {
  return largeIconResponse(512);
}
