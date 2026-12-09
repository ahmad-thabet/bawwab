"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { buttonPrimary, inputClass, labelClass } from "@/components/ui";
import { useI18n } from "@/i18n/provider";
import { authClient } from "@/lib/auth-client";

import { qrForUriAction, setRequire2faAction } from "./actions";

export function SecurityPanel({ enabled, required }: { enabled: boolean; required: boolean }) {
  const { t } = useI18n();
  const s = t.app.sec;
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [uri, setUri] = useState<string | null>(null);
  const [qr, setQr] = useState("");
  const [codes, setCodes] = useState<string[]>([]);
  const [code, setCode] = useState("");
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);

  const secret = uri ? (new URL(uri).searchParams.get("secret") ?? "") : "";

  async function start() {
    setBusy(true);
    setError(false);
    const r = await authClient.twoFactor.enable({ password });
    setBusy(false);
    if (r.error || !r.data || r.data.method !== "totp") return setError(true);
    setUri(r.data.totpURI);
    setCodes(r.data.backupCodes ?? []);
    setQr(await qrForUriAction(r.data.totpURI));
  }
  async function confirm() {
    setBusy(true);
    setError(false);
    const r = await authClient.twoFactor.verifyTotp({ code: code.trim() });
    setBusy(false);
    if (r.error) return setError(true);
    setUri(null);
    router.refresh();
  }
  async function turnOff() {
    setBusy(true);
    setError(false);
    const r = await authClient.twoFactor.disable({ password });
    setBusy(false);
    if (r.error) return setError(true);
    await setRequire2faAction(false);
    setCodes([]);
    router.refresh();
  }
  async function newCodes() {
    setError(false);
    const r = await authClient.twoFactor.generateBackupCodes({ password });
    if (r.error || !r.data) return setError(true);
    setCodes(r.data.backupCodes);
  }

  return (
    <div className="mt-6 space-y-6">
      <p className="text-sm font-medium">{enabled ? s.statusOn : s.statusOff}</p>
      {error && <p role="alert" className="text-sm text-red-600">{s.error}</p>}

      {!uri && (
        <div className="max-w-sm">
          <label htmlFor="pw" className={labelClass}>{s.password}</label>
          <input id="pw" type="password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
          <div className="mt-3 flex flex-wrap gap-2">
            {!enabled ? (
              <button type="button" disabled={busy || !password} onClick={start} className={buttonPrimary}>{s.turnOn}</button>
            ) : (
              <>
                <button type="button" disabled={busy || !password} onClick={newCodes} className={buttonPrimary}>{s.newBackup}</button>
                <button type="button" disabled={busy || !password} onClick={turnOff} className="rounded-md border border-stone-300 px-3 py-2 text-sm">{s.turnOff}</button>
              </>
            )}
          </div>
        </div>
      )}

      {uri && (
        <div className="max-w-sm space-y-3">
          <p className="text-sm text-stone-600">{s.scanHint}</p>
          {qr && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qr} alt="" width={220} height={220} />
          )}
          <p className="text-sm">{s.key}: <code dir="ltr" className="break-all">{secret}</code></p>
          <label htmlFor="code" className={labelClass}>{s.code}</label>
          <input id="code" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} className={inputClass} />
          <button type="button" disabled={busy || code.trim().length < 6} onClick={confirm} className={buttonPrimary}>{s.confirm}</button>
        </div>
      )}

      {codes.length > 0 && (
        <section aria-labelledby="bk">
          <h2 id="bk" className="font-semibold">{s.backupTitle}</h2>
          <p className="text-sm text-stone-600">{s.backupHint}</p>
          <ul dir="ltr" className="mt-2 grid max-w-xs grid-cols-2 gap-1 font-mono text-sm">
            {codes.map((c) => <li key={c}>{c}</li>)}
          </ul>
        </section>
      )}

      {enabled && (
        <section className="max-w-md border-t border-stone-200 pt-4">
          <label className="flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={required}
              onChange={async (e) => {
                await setRequire2faAction(e.target.checked);
                router.refresh();
              }}
            />
            {s.require}
          </label>
          <p className="mt-1 text-xs text-stone-500">{s.requireHint}</p>
        </section>
      )}
    </div>
  );
}
