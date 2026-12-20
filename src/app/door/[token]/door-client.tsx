"use client";

import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";

import { buttonPrimary, buttonSecondary, inputClass } from "@/components/ui";
import { fmt } from "@/i18n/format";
import { useI18n } from "@/i18n/provider";

import {
  applySynced,
  checkInLocal,
  isExpired,
  lookupLocal,
  rejectSynced,
  recordOfflineSync,
  storageKey,
  type DoorCache,
  type LocalResult,
} from "@/lib/door-offline";

import {
  doorCheckInAction,
  doorLookupAction,
  doorOfflineListAction,
  doorSearchAction,
  type DoorView,
} from "./actions";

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
  offline: "border-amber-300 bg-amber-50 text-amber-900",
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
  const codeInput = useRef<HTMLInputElement>(null);
  const [cameraAvailable, setCameraAvailable] = useState<boolean | null>(null);
  const [cameraFailed, setCameraFailed] = useState(false);
  const [cache, setCache] = useState<DoorCache | null>(null);
  const [online, setOnline] = useState(true);
  const syncInProgress = useRef(false);
  const [syncStatus, setSyncStatus] = useState<"idle" | "sending" | "retry">("idle");
  const [lostCount, setLostCount] = useState(0);
  const cacheRef = useRef<DoorCache | null>(null);


  function saveCache(next: DoorCache | null) {
    cacheRef.current = next;
    setCache(next);
    if (next) localStorage.setItem(storageKey(token), JSON.stringify(next));
    else localStorage.removeItem(storageKey(token));
  }

  function showLocal(r: LocalResult) {
    if (r.kind === "invalid") setResult({ kind: "invalid" });
    else if (r.kind === "ok") {
      setResult({ kind: "ok", guest: r.guest });
      setArrived(r.guest.expected);
    } else setResult({ kind: r.kind, guest: r.guest, at: r.at, arrived: r.arrived });
  }

  function activeCache() {
    const saved = cacheRef.current;
    if (saved && isExpired(saved)) {
      setLostCount(saved.queue.length + (saved.reviewCount ?? 0));
      saveCache(null);
      return null;
    }
    return saved;
  }

  async function lookup(value: string) {
    const c = value.trim();
    if (!c) return;
    setCode("");
    try {
      if (!navigator.onLine) throw new Error("offline");
      const r = await doorLookupAction(token, c);
      setResult(r);
      if (r.kind === "ok") setArrived(r.guest.expected);
    } catch {
      const saved = activeCache();
      if (saved) showLocal(lookupLocal(saved, c));
      else setResult({ kind: "offline" });
    }
  }

  async function checkIn(guestCode: string, count: number) {
    try {
      if (!navigator.onLine) throw new Error("offline");
      const response = await doorCheckInAction(token, guestCode, count);
      setResult(response);
      const saved = activeCache();
      if (saved && (response.kind === "checked_in" || response.kind === "duplicate")) {
        saveCache(applySynced(saved, guestCode, response));
      }
    } catch {
      const saved = activeCache();
      if (!saved) {
        setResult({ kind: "offline" });
        return;
      }
      const done = checkInLocal(saved, guestCode, count, new Date().toISOString());
      saveCache(done.cache);
      showLocal(done.result);
    }
  }

  async function sync() {
    const saved = activeCache();
    if (syncInProgress.current || !navigator.onLine || !saved?.queue.length) return;
    syncInProgress.current = true;
    setSyncStatus("sending");
    let accepted = false;
    let rejected = false;
    let retry = false;
    try {
      for (const item of saved.queue) {
        if (!cacheRef.current?.queue.some((entry) => entry.code === item.code && entry.at === item.at)) continue;
        const r = await doorCheckInAction(token, item.code, item.arrived, item.at);
        const current = cacheRef.current;
        if (!current?.queue.some((entry) => entry.code === item.code && entry.at === item.at)) break;
        if (r.kind === "link_invalid") {
          setLostCount(current.queue.length + (current.reviewCount ?? 0));
          saveCache(null);
          setResult(r);
          break;
        }
        if (r.kind === "rate_limited") {
          retry = true;
          break;
        }
        if (r.kind === "checked_in" || r.kind === "duplicate") {
          accepted = true;
          saveCache(applySynced(current, item.code, r));
          if (r.kind === "duplicate") setResult(r);
        } else if (r.kind === "revoked" || r.kind === "invalid" || r.kind === "wrong_event") {
          rejected = true;
          saveCache(rejectSynced(current, item.code));
          setResult(r);
        } else {
          retry = true;
          break;
        }
      }
      const current = cacheRef.current;
      if (current) {
        const synced = recordOfflineSync(current, accepted && !rejected && !retry);
        if (synced !== current) saveCache(synced);
      }
    } catch {
      // Keep pending work for the next attempt.
      retry = true;
    } finally {
      syncInProgress.current = false;
      setSyncStatus(retry && cacheRef.current?.queue.length ? "retry" : "idle");
    }
  }

  async function saveForOffline() {
    const prior = cacheRef.current;
    try {
      const r = await doorOfflineListAction(token);
      if ("error" in r || !r.guests || (prior && !cacheRef.current)) return;
      const current = cacheRef.current;
      const pending = new Map(current?.queue.map((item) => [item.code, item]));
      const guests = r.guests.map((guest) => {
        const item = pending.get(guest.code);
        return item && !guest.checkedIn ? { ...guest, checkedIn: { at: item.at, arrived: item.arrived } } : guest;
      });
      saveCache({ guests, expiresAt: r.expiresAt, savedAt: new Date().toISOString(), queue: current?.queue ?? [], reviewCount: current?.reviewCount, lastSyncedAt: current?.lastSyncedAt });
    } catch {
      setResult({ kind: "offline" });
    }
  }

  function endSession() {
    setLostCount(0);
    setSyncStatus("idle");
    saveCache(null);
  }

  useEffect(() => {
    setOnline(navigator.onLine);
    setCameraAvailable(Boolean(navigator.mediaDevices?.getUserMedia));
    const raw = localStorage.getItem(storageKey(token));
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as DoorCache;
        if (isExpired(parsed)) localStorage.removeItem(storageKey(token));
        else {
          cacheRef.current = parsed;
          setCache(parsed);
        }
      } catch {
        localStorage.removeItem(storageKey(token));
      }
    }
    const up = () => {
      setOnline(true);
      void sync();
    };
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    const timer = setInterval(() => void sync(), 15000);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
      clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    if (!scanning) return;
    let stop = false;
    let media: MediaStream | undefined;
    const reportFailure = () => {
      if (stop) return;
      setCameraFailed(true);
      setScanning(false);
      codeInput.current?.focus();
    };
    (async () => {
      try {
        media = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } } });
        if (stop) {
          media.getTracks().forEach((track) => track.stop());
          return;
        }
        media.getVideoTracks().forEach((track) => track.addEventListener("ended", reportFailure, { once: true }));
        const frame = video.current;
        if (!frame) return;
        frame.srcObject = media;
        await frame.play();
        // Use a small local frame: scan remains available offline and on browsers
        // without BarcodeDetector. Frames never leave this device.
        const canvas = document.createElement("canvas");
        const pixels = canvas.getContext("2d", { willReadFrequently: true });
        if (!pixels) throw new Error("Camera frame unavailable");
        while (!stop) {
          if (frame.readyState >= 2 && frame.videoWidth && frame.videoHeight) {
            const scale = Math.min(1, 640 / Math.max(frame.videoWidth, frame.videoHeight));
            const width = Math.max(1, Math.round(frame.videoWidth * scale));
            const height = Math.max(1, Math.round(frame.videoHeight * scale));
            if (canvas.width !== width) canvas.width = width;
            if (canvas.height !== height) canvas.height = height;
            pixels.drawImage(frame, 0, 0, width, height);
            const image = pixels.getImageData(0, 0, width, height);
            const qr = jsQR(image.data, width, height);
            if (qr) {
              setScanning(false);
              await lookup(qr.data);
              break;
            }
          }
          await new Promise((resolve) => setTimeout(resolve, 250));
        }
      } catch {
        reportFailure();
      }
    })();
    return () => {
      stop = true;
      media?.getTracks().forEach((track) => track.stop());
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
    offline: d.offlineNoList,
  };

  return (
    <div className="space-y-4">
      <h1 className="font-display text-xl font-bold">{title}</h1>
      <div role="status" aria-atomic="true" className={`rounded-xl border p-3 text-sm ${online ? "border-stone-200 bg-white text-stone-800" : "border-amber-300 bg-amber-50 text-amber-900"}`}>
        <p className="font-semibold">{online ? d.onlineNow : d.offlineNow}</p>
        {cache && (
          <>
            <p className="mt-1">{fmt(d.pending, { n: cache.queue.length })}</p>
            <p>{d.lastSynced} {cache.lastSyncedAt ? <bdi className="whitespace-nowrap">{formatLocalDate(cache.lastSyncedAt, locale)}</bdi> : d.notSynced}</p>
            <p>{d.listSavedAt} <bdi className="whitespace-nowrap">{formatLocalDate(cache.savedAt, locale)}</bdi></p>
            {syncStatus === "sending" && <p>{d.sendingQueue}</p>}
            {syncStatus === "retry" && online && <p>{d.syncFailed}</p>}
          </>
        )}
      </div>
      {cache && <p className="text-sm text-stone-600">{d.cacheWarning}</p>}
      {(lostCount > 0 || Boolean(cache?.reviewCount)) && (
        <p role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          {fmt(d.hostReview, { n: lostCount + (cache?.reviewCount ?? 0) })}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={buttonSecondary} onClick={() => void saveForOffline()}>
          {cache ? d.refreshList : d.saveList}
        </button>
        {cache && (
          <>
            <button type="button" className={buttonSecondary} disabled={!online || !cache.queue.length || syncStatus === "sending"} onClick={() => void sync()}>
              {syncStatus === "retry" ? d.retrySync : d.syncNow}
            </button>
            <button type="button" className={buttonSecondary} onClick={endSession}>
              {d.endSession}
            </button>
          </>
        )}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void lookup(code);
        }}
        className="flex gap-2"
      >
        <input
          ref={codeInput}
          aria-label={d.codeLabel}
          className={`${inputClass} min-w-0`}
          dir="ltr"
          autoComplete="off"
          autoCapitalize="off"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder={d.codeLabel}
        />
        <button type="submit" className={`${buttonPrimary} shrink-0 whitespace-nowrap`}>
          {d.lookup}
        </button>
      </form>
      {cameraAvailable && (
        <button type="button" className={buttonSecondary} onClick={() => {
          setCameraFailed(false);
          setScanning((s) => !s);
        }}>
          {scanning ? d.stopScan : d.scan}
        </button>
      )}
      {(cameraFailed || cameraAvailable === false) && (
        <p role="status" className="text-sm">{cameraFailed ? d.cameraFailed : d.cameraUnavailable}</p>
      )}
      {scanning && <video ref={video} playsInline muted aria-label={d.scan} className="w-full rounded-xl bg-black" />}
      <div>
        <input
          aria-label={d.searchLabel}
          className={inputClass}
          placeholder={d.searchLabel}
          value={query}
          onChange={async (e) => {
            setQuery(e.target.value);
            try {
              const r = await doorSearchAction(token, e.target.value);
              setMatches("guests" in r && r.guests ? r.guests : []);
            } catch {
              setMatches([]);
            }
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
                onClick={() => void checkIn(result.guest.code, arrived)}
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

function formatLocalDate(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale, { dateStyle: "short", timeStyle: "short" }).format(new Date(value));
}
