import { ImageResponse } from "next/og";

/** Default 1200×630 social share card, used when a page has no image of its own. */
export function GET() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "80px",
          background: "#0a0a0a",
          color: "#ffffff",
        }}
      >
        <div style={{ fontSize: 120, fontWeight: 900, letterSpacing: "-4px" }}>iCrowd</div>
        <div style={{ marginTop: 24, fontSize: 48, color: "#d4d4d4" }}>
          iPhone Price in Sri Lanka
        </div>
        <div style={{ marginTop: 16, fontSize: 32, color: "#a3a3a3" }}>
          Genuine Apple, Anker, UGREEN &amp; DJI · Kandy shop · Island-wide delivery
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
