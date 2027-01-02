import { ImageResponse } from "next/og";
import {
  BRAND_CREAM,
  BRAND_ORANGE,
  smallIconDataUri,
  stackedWhiteDataUri,
} from "@/lib/favicon-assets";

/** Small tab icon: designer sparkle-o on cream (readable at 16px). */
export function smallIconResponse(size: number) {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: BRAND_CREAM,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={smallIconDataUri}
          alt=""
          width={size}
          height={size}
        />
      </div>
    ),
    { width: size, height: size },
  );
}

/**
 * Large app icon: full stacked white logo on brand orange.
 * Logo sits inside the maskable safe zone (about 76% of the canvas).
 */
export function largeIconResponse(size: number) {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: BRAND_ORANGE,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={stackedWhiteDataUri}
          alt=""
          width={Math.round(size * 0.76)}
          height={Math.round(size * 0.72)}
        />
      </div>
    ),
    { width: size, height: size },
  );
}
