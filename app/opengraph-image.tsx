import { ImageResponse } from "next/og";

export const alt = "OpenDoor — opportunities actually open to you";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        height: "100%",
        width: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: "#F4F0E8",
        color: "#131715",
        padding: "64px",
        fontFamily: "sans-serif",
        border: "24px solid #E9E2D2",
      }}
    >
      <div
        style={{
          display: "flex",
          fontSize: 28,
          letterSpacing: 6,
          textTransform: "uppercase",
          color: "#5C625D",
        }}
      >
        OpenDoor
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        <div
          style={{
            display: "flex",
            fontSize: 78,
            lineHeight: 1.02,
            fontWeight: 700,
            maxWidth: 980,
          }}
        >
          Find the doors that are actually open to you.
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 30,
            lineHeight: 1.4,
            color: "#5C625D",
            maxWidth: 900,
          }}
        >
          Evidence-backed eligibility. Real deadlines. Clear next steps.
        </div>
      </div>
      <div
        style={{
          display: "flex",
          gap: 16,
          fontSize: 24,
          color: "#C44B2B",
          fontWeight: 700,
        }}
      >
        <span>Scholarships</span>
        <span style={{ color: "#A39B8B" }}>·</span>
        <span>Fellowships</span>
        <span style={{ color: "#A39B8B" }}>·</span>
        <span>Grants</span>
        <span style={{ color: "#A39B8B" }}>·</span>
        <span>Internships</span>
      </div>
    </div>,
    size,
  );
}
