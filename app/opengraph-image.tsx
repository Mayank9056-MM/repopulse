import { ImageResponse } from "next/og";

export const alt = "RepoPulse — Is this repository still alive?";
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
          justifyContent: "space-between",
          padding: "72px",
          backgroundColor: "#090B0A",
          color: "#F3F4F6",
          fontFamily: "system-ui, sans-serif",
          borderTop: "6px solid #087F5B",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
          <svg width="48" height="48" viewBox="0 0 48 48">
            <path
              d="M12 40V9H25.5a10 10 0 0 1 0 20H12M23 29L32 36.5"
              fill="none"
              stroke="#F3F4F6"
              strokeWidth="6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="36" cy="39.5" r="5.5" fill="#10B981" />
          </svg>
          <span style={{ fontSize: 34, fontWeight: 600, letterSpacing: "-0.02em" }}>
            RepoPulse
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px", maxWidth: "900px" }}>
          <div style={{ fontSize: 72, fontWeight: 600, lineHeight: 1.05, letterSpacing: "-0.035em" }}>
            Is this repository still alive?
          </div>
          <div style={{ fontSize: 28, color: "#9CA3AF", lineHeight: 1.4 }}>
            Commit activity, active contributors, and a transparent Health Score powered by Databricks Bronze → Silver → Gold.
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "28px", fontSize: 20, color: "#10B981" }}>
          <span>90-day UTC observation</span>
          <span style={{ color: "#292F2B" }}>•</span>
          <span>No fabricated zeros</span>
          <span style={{ color: "#292F2B" }}>•</span>
          <span>Public GitHub analytics</span>
        </div>
      </div>
    ),
    { ...size },
  );
}
