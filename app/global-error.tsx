"use client";

import { useEffect } from "react";

/** Standalone root fallback used only if the root layout itself fails to render. */
export default function GlobalError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error("[root] fatal layout error", error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px",
          backgroundColor: "#090B0A",
          color: "#F3F4F6",
          fontFamily: "ui-sans-serif, system-ui, -apple-system, sans-serif",
        }}
      >
        <main style={{ maxWidth: "440px", textAlign: "center" }}>
          <h1 style={{ fontSize: "24px", fontWeight: 600, marginBottom: "12px" }}>
            RepoPulse hit an unexpected error
          </h1>
          <p style={{ fontSize: "14px", color: "#9CA3AF", lineHeight: 1.6, marginBottom: "24px" }}>
            Please try again. If the issue persists, return to the home page in a moment.
          </p>
          <div style={{ display: "flex", gap: "12px", justifyContent: "center", flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={() => retry()}
              style={{
                height: "40px",
                padding: "0 16px",
                borderRadius: "6px",
                border: "none",
                backgroundColor: "#087F5B",
                color: "#F3F4F6",
                fontSize: "14px",
                fontWeight: 500,
                cursor: "pointer",
              }}
            >
              Try again
            </button>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/"
              style={{
                display: "inline-flex",
                alignItems: "center",
                height: "40px",
                padding: "0 16px",
                borderRadius: "6px",
                border: "1px solid #5F6B63",
                backgroundColor: "#1C211E",
                color: "#F3F4F6",
                fontSize: "14px",
                fontWeight: 500,
                textDecoration: "none",
              }}
            >
              Return home
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
