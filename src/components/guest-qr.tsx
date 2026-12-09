import QRCode from "qrcode";

/** QR of the guest code only, drawn on the server: no third-party calls. */
export async function GuestQr({ code, caption }: { code: string; caption: string }) {
  const svg = await QRCode.toString(code, { type: "svg", margin: 1, width: 180, errorCorrectionLevel: "M" });
  return (
    <div className="mx-auto my-6 flex w-fit flex-col items-center gap-2 rounded-2xl bg-white p-4 shadow-sm">
      <div role="img" aria-label={caption} dangerouslySetInnerHTML={{ __html: svg }} />
      <p className="text-center text-xs text-stone-600">{caption}</p>
    </div>
  );
}
