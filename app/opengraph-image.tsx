import { ImageResponse } from "next/og";

export const alt = "FoodGenie, Nigerian meals delivered weekly in Toronto";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "72px",
          background: "#171310",
          color: "#fff7ed",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ fontSize: 92, fontWeight: 800, color: "#ff7c36" }}>FoodGenie</div>
        <div style={{ fontSize: 48, marginTop: 24, lineHeight: 1.25 }}>
          Home-style Nigerian meals, delivered weekly in Toronto
        </div>
        <div style={{ fontSize: 34, marginTop: 32, color: "#f5c9a8" }}>
          Launching this spring. Join the waitlist.
        </div>
      </div>
    ),
    size,
  );
}
