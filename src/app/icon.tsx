import { ImageResponse } from "next/og";
import { UT_MARK_SVG } from "@/components/brand/ut-mark-svg";

export const size = { width: 128, height: 128 };
export const contentType = "image/png";

export default function Icon() {
  const src = `data:image/svg+xml;base64,${Buffer.from(UT_MARK_SVG).toString("base64")}`;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex" }}>
        <img src={src} width={128} height={128} alt="" />
      </div>
    ),
    { ...size }
  );
}
