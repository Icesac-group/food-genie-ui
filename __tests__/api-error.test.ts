import { parseApiError } from "@/lib/api/http";
describe("parseApiError", () => {
  it("maps Square 503 to configuration message, no raw JSON/env names", () => {
    const m = parseApiError(503, JSON.stringify({ message: "Square payments are not configured yet. Add SQUARE_ACCESS_TOKEN and SQUARE_LOCATION_ID (sandbox) on the server.", statusCode: 503 }));
    expect(m).toMatch(/payment configuration issue/);
    expect(m).toMatch(/not charged/);
    expect(m).not.toMatch(/SQUARE_ACCESS_TOKEN|\\{/);
  });
  it("passes through short backend messages", () => {
    expect(parseApiError(400, JSON.stringify({ message: "Invalid postal code" }))).toBe("Invalid postal code");
  });
  it("generic 500 without body", () => {
    expect(parseApiError(500, "")).toMatch(/try again/);
  });
});
