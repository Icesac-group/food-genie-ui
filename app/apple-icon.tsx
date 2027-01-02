import { ImageResponse } from "next/og";

// Apple touch icon (180x180), generated so the smile/sparkle-o mark
// stays crisp without a binary asset. Mirrors app/icon.svg.
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#FFF8EF",
        }}
      >
        <svg width="150" height="150" viewBox="0 0 64 64">
          <circle cx="32" cy="22" r="13" fill="#FF7C36" />
          <path
            d="M32 13c.7 5.1 3.2 7.6 9 9-5.8 1.4-8.3 3.9-9 9-.7-5.1-3.2-7.6-9-9 5.8-1.4 8.3-3.9 9-9Z"
            fill="#FFF8EF"
          />
          <g fill="none" stroke="#FF7C36" strokeWidth="4" strokeLinecap="round">
            <path d="M10 42 Q32 60 54 42" />
            <path d="M7 48 L13 39" />
            <path d="M57 48 L51 39" />
            <path d="M36 53 Q38 62 45 61 Q51 60 49 50" />
          </g>
        </svg>
      </div>
    ),
    size,
  );
}
