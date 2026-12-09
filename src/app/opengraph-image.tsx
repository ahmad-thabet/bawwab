import { ImageResponse } from "next/og";

export const alt = "Bawwab digital invitations";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Share card drawn here: brand green, system font, no external assets. */
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "#22583e",
          color: "#faf9f5",
        }}
      >
        <div style={{ fontSize: 120, fontWeight: 700 }}>Bawwab</div>
        <div style={{ fontSize: 40, marginTop: 16, color: "#bbdfc9" }}>Digital invitations · RSVP · English and Arabic</div>
      </div>
    ),
    size,
  );
}
