/**
 * @jest-environment node
 */
import manifest from "@/app/manifest";
import { GET as favicon } from "@/app/favicon.ico/route";
import {
  FAVICON_ICO_BASE64,
  SPARKLE_O_PNG_BASE64,
  STACKED_WHITE_PNG_BASE64,
} from "@/lib/favicon-assets";

describe("favicon / app icons from designer logo pack", () => {
  it("embeds real PNG designer pixels", () => {
    for (const b64 of [SPARKLE_O_PNG_BASE64, STACKED_WHITE_PNG_BASE64]) {
      const bytes = Buffer.from(b64, "base64");
      // PNG magic number
      expect([...bytes.subarray(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47]);
    }
  });

  it("serves a multi-size ICO at /favicon.ico", async () => {
    const res = favicon();
    expect(res.headers.get("content-type")).toBe("image/x-icon");
    const bytes = Buffer.from(await res.arrayBuffer());
    // ICO header: reserved 0, type 1, image count 3 (16/32/48)
    expect(bytes.readUInt16LE(0)).toBe(0);
    expect(bytes.readUInt16LE(2)).toBe(1);
    expect(bytes.readUInt16LE(4)).toBe(3);
    expect(bytes.equals(Buffer.from(FAVICON_ICO_BASE64, "base64"))).toBe(true);
  });

  it("manifest points at 192/512 icons with brand theme", () => {
    const m = manifest();
    expect(m.name).toBe("FoodGenie");
    expect(m.theme_color).toBe("#FF7C36");
    const srcs = (m.icons ?? []).map((i) => `${i.src} ${i.sizes} ${i.purpose}`);
    expect(srcs).toContain("/icons/icon-192.png 192x192 any");
    expect(srcs).toContain("/icons/icon-512.png 512x512 maskable");
  });
});
