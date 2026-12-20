import { ImageResponse } from "next/og";

export const size = { width: 64, height: 64 };
export const contentType = "image/png";

export default function Icon() {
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
          borderRadius: 14,
          border: "3px solid #e4c48a",
        }}
      >
        <div
          style={{
            color: "#f6e8ec",
            fontSize: 28,
            fontWeight: 700,
            letterSpacing: 1,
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
