"use client";

import { useEffect, useRef, useState } from "react";

import { buttonPrimary, buttonSecondary, inputClass } from "@/components/ui";
import { fmt } from "@/i18n/format";
import { useI18n } from "@/i18n/provider";

import { doorCheckInAction, doorLookupAction, doorSearchAction, type DoorView } from "./actions";

type Guest = { code: string; name: string; group: string | null; expected: number };

const TONE: Record<string, string> = {
  ok: "border-green-300 bg-green-50 text-green-900",
  checked_in: "border-green-300 bg-green-50 text-green-900",
  duplicate: "border-amber-300 bg-amber-50 text-amber-900",
  revoked: "border-red-300 bg-red-50 text-red-900",
  wrong_event: "border-red-300 bg-red-50 text-red-900",
  invalid: "border-red-300 bg-red-50 text-red-900",
  link_invalid: "border-red-300 bg-red-50 text-red-900",
  rate_limited: "border-amber-300 bg-amber-50 text-amber-900",
};

/** Door mode: scan or type a code, or search by name; shows a clear result. */
export function DoorClient({ token, title }: { token: string; title: string }) {
  const { t, locale } = useI18n();
  const d = t.app.door;
  const [code, setCode] = useState("");
  const [result, setResult] = useState<DoorView | null>(null);
  const [arrived, setArrived] = useState(1);
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<Guest[]>([]);
  const [scanning, setScanning] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const canScan = typeof window !== "undefined" && "BarcodeDetector" in window;

  async function lookup(value: string) {
    const c = value.trim();
    if (!c) return;
    const r = await doorLookupAction(token, c);
    setResult(r);
    if (r.kind === "ok") setArrived(r.guest.expected);
    setCode("");
  }

  useEffect(() => {
    if (!scanning) return;
    let stop = false;
    (async () => {
      try {
        const media = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        stream.current = media;
        if (video.current) {
          video.current.srcObject = media;
          await video.current.play();
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const detector = new (window as any).BarcodeDetector({ formats: ["qr_code"] });
        while (!stop && video.current) {
          const found = await detector.detect(video.current).catch(() => []);
          if (found.length > 0) {
            setScanning(false);
            await lookup(String(found[0].rawValue));
            break;
          }
          await new Promise((r) => setTimeout(r, 300));
        }
      } catch {
        setScanning(false);
      }
    })();
    return () => {
      stop = true;
      stream.current?.getTracks().forEach((tr) => tr.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scanning]);

  const label: Record<string, string> = {
    ok: d.valid,
    checked_in: d.checkedIn,
    duplicate: d.duplicate,
    revoked: d.revoked,
    wrong_event: d.wrongEvent,
    invalid: d.invalid,
    link_invalid: d.linkInvalid,
    rate_limited: d.rateLimited,
  };

  return (
    <div className="space-y-4">
      <h1 className="font-display text-xl font-bold">{title}</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void lookup(code);
        }}
        className="flex gap-2"
      >
        <input
          aria-label={d.codeLabel}
          className={inputClass}
          dir="ltr"
          autoComplete="off"
          autoCapitalize="off"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder={d.codeLabel}
        />
        <button type="submit" className={buttonPrimary}>
          {d.lookup}
        </button>
      </form>
      {canScan && (
        <button type="button" className={buttonSecondary} onClick={() => setScanning((s) => !s)}>
          {scanning ? d.stopScan : d.scan}
        </button>
      )}
      {scanning && <video ref={video} playsInline muted className="w-full rounded-xl bg-black" />}
      <div>
        <input
          aria-label={d.searchLabel}
          className={inputClass}
          placeholder={d.searchLabel}
          value={query}
          onChange={async (e) => {
            setQuery(e.target.value);
            const r = await doorSearchAction(token, e.target.value);
            setMatches("guests" in r && r.guests ? r.guests : []);
          }}
        />
        <ul className="mt-2 space-y-1">
          {matches.map((g) => (
            <li key={g.code}>
              <button type="button" className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-start text-sm" onClick={() => void lookup(g.code)}>
                {g.name} {g.group ? <span className="text-stone-400">({g.group})</span> : null}
              </button>
            </li>
          ))}
        </ul>
      </div>
      {result && (
        <div role="status" className={`rounded-xl border p-4 ${TONE[result.kind]}`}>
          <p className="text-lg font-semibold">{label[result.kind]}</p>
          {"guest" in result && (
            <>
              <p className="mt-1 text-base">{result.guest.name}{result.guest.group ? ` (${result.guest.group})` : ""}</p>
              <p className="text-sm">{fmt(d.expected, { n: result.guest.expected })}</p>
            </>
          )}
          {(result.kind === "duplicate" || result.kind === "checked_in") && (
            <p className="text-sm">
              {fmt(d.arrivedAt, { n: result.arrived, time: new Date(result.at).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }) })}
            </p>
          )}
          {result.kind === "ok" && (
            <div className="mt-3 flex items-center gap-2">
              <label className="text-sm" htmlFor="arrived">{d.arrived}</label>
              <input
                id="arrived"
                type="number"
                min={1}
                max={100}
                className="w-20 rounded-lg border border-stone-300 px-2 py-1"
                value={arrived}
                onChange={(e) => setArrived(Number(e.target.value))}
              />
              <button
                type="button"
                className={buttonPrimary}
                onClick={async () => setResult(await doorCheckInAction(token, result.guest.code, arrived))}
              >
                {d.checkIn}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
