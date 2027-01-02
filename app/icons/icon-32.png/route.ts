import { smallIconResponse } from "@/lib/favicon-render";

export function GET() {
  return smallIconResponse(32);
}
