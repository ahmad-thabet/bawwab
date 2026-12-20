"use client";

import { useEffect, useRef, useState } from "react";

import { buttonPrimary, buttonSecondary, inputClass } from "@/components/ui";
import { fmt } from "@/i18n/format";
import { useI18n } from "@/i18n/provider";

import {
  applySynced,
  checkInLocal,
  isExpired,
  lookupLocal,
  rejectSynced,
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
  const stream = useRef<MediaStream | null>(null);
  const [cache, setCache] = useState<DoorCache | null>(null);
  const [online, setOnline] = useState(true);
  const syncInProgress = useRef(false);
  const [lostCount, setLostCount] = useState(0);
  const cacheRef = useRef<DoorCache | null>(null);
  const canScan = typeof window !== "undefined" && "BarcodeDetector" in window;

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
        if (r.kind === "rate_limited") break;
        if (r.kind === "checked_in" || r.kind === "duplicate") {
          saveCache(applySynced(current, item.code, r));
          if (r.kind === "duplicate") setResult(r);
        } else if (r.kind === "revoked" || r.kind === "invalid" || r.kind === "wrong_event") {
          saveCache(rejectSynced(current, item.code));
          setResult(r);
        }
      }
    } catch {
      // Keep pending work for the next attempt.
    } finally {
      syncInProgress.current = false;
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
      saveCache({ guests, expiresAt: r.expiresAt, savedAt: new Date().toISOString(), queue: current?.queue ?? [], reviewCount: current?.reviewCount });
    } catch {
      setResult({ kind: "offline" });
    }
  }

  function endSession() {
    setLostCount(0);
    saveCache(null);
  }

  useEffect(() => {
    setOnline(navigator.onLine);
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
    offline: d.offlineNoList,
  };

  return (
    <div className="space-y-4">
      <h1 className="font-display text-xl font-bold">{title}</h1>
      {(!online || cache) && (
        <div role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          {!online && <p className="font-semibold">{d.offlineNow}</p>}
          {cache && (
            <>
              <p>{d.cacheWarning}</p>
              <p>{fmt(d.listSavedAt, { time: new Date(cache.savedAt).toLocaleString(locale) })}</p>
              <p className="mt-1">{fmt(d.pending, { n: cache.queue.length })}</p>
            </>
          )}
        </div>
      )}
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
            <button type="button" className={buttonSecondary} onClick={() => void sync()}>
              {d.syncNow}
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
