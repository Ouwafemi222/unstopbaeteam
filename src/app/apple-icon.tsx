import { ImageResponse } from "next/og";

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
          background: "#5c1228",
          borderRadius: 36,
          border: "8px solid #e4c48a",
        }}
      >
        <div
          style={{
            color: "#f6e8ec",
            fontSize: 78,
            fontWeight: 700,
            letterSpacing: 2,
            fontFamily: "Georgia, Times New Roman, serif",
          }}
        >
          UT
        </div>
      </div>
    ),
    { ...size }
  );
}
