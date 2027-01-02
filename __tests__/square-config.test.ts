import { cleanEnvValue, resolveSquareConfig } from "@/lib/square-config";

describe("cleanEnvValue", () => {
  it("trims whitespace and surrounding quotes", () => {
    expect(cleanEnvValue('  "sandbox-sq0idb-abc123"  ')).toBe("sandbox-sq0idb-abc123");
    expect(cleanEnvValue(" 'L1234567890' ")).toBe("L1234567890");
    expect(cleanEnvValue(undefined)).toBe("");
  });
});

describe("resolveSquareConfig", () => {
  it("accepts sandbox-format IDs, even with pasted quotes/whitespace", () => {
    const c = resolveSquareConfig({
      NEXT_PUBLIC_SQUARE_APPLICATION_ID: ' "sandbox-sq0idb-AbC_123-xyz" ',
      NEXT_PUBLIC_SQUARE_LOCATION_ID: " LABCDEFGHIJK ",
      NEXT_PUBLIC_SQUARE_ENVIRONMENT: "sandbox",
    });
    expect(c.configured).toBe(true);
    expect(c.appId).toBe("sandbox-sq0idb-AbC_123-xyz");
    expect(c.problems).toEqual([]);
  });

  it("rejects malformed application ID with guidance naming the env var", () => {
    const c = resolveSquareConfig({
      NEXT_PUBLIC_SQUARE_APPLICATION_ID: "not-a-square-id",
      NEXT_PUBLIC_SQUARE_LOCATION_ID: "LABCDEFGHIJK",
      NEXT_PUBLIC_SQUARE_ENVIRONMENT: "sandbox",
    });
    expect(c.configured).toBe(false);
    expect(c.problems.join(" ")).toContain("NEXT_PUBLIC_SQUARE_APPLICATION_ID");
    expect(c.problems.join(" ")).not.toContain("not-a-square-id");
  });

  it("flags sandbox/production mismatch", () => {
    const c = resolveSquareConfig({
      NEXT_PUBLIC_SQUARE_APPLICATION_ID: "sandbox-sq0idb-AbC123",
      NEXT_PUBLIC_SQUARE_LOCATION_ID: "LABCDEFGHIJK",
      NEXT_PUBLIC_SQUARE_ENVIRONMENT: "production",
    });
    expect(c.configured).toBe(false);
    expect(c.problems.join(" ")).toMatch(/sandbox ID.*production/);
  });

  it("flags missing values", () => {
    const c = resolveSquareConfig({});
    expect(c.configured).toBe(false);
    expect(c.problems).toHaveLength(2);
  });
});

import { squarePostalHint } from "@/lib/square-config";
describe("squarePostalHint", () => {
  it("sandbox explains US ZIP test value", () => {
    expect(squarePostalHint(false)).toMatch(/94103/);
    expect(squarePostalHint(false)).toMatch(/Canadian postal code/);
  });
  it("production explains Canadian postal code", () => {
    expect(squarePostalHint(true)).toMatch(/Canadian cards accept a Canadian postal code/);
  });
});
