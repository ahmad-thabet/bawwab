"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

import { authClient } from "@/lib/auth-client";
import { useI18n } from "@/i18n/provider";
import { buttonPrimary, inputClass, labelClass } from "@/components/ui";

export function LoginForm() {
  const { t } = useI18n();
  const a = t.app.auth;
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const [needCode, setNeedCode] = useState(false);
  const [useBackup, setUseBackup] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);
    const data = new FormData(event.currentTarget);
    if (needCode) {
      const code = String(data.get("code") ?? "").trim();
      const result = useBackup
        ? await authClient.twoFactor.verifyBackupCode({ code })
        : await authClient.twoFactor.verifyTotp({ code });
      if (result.error) {
        setPending(false);
        setError(a.invalidCode);
        return;
      }
      const role = (result.data?.user as { role?: string } | undefined)?.role;
      router.push(role === "admin" ? "/admin" : "/dashboard");
      return;
    }
    const { data: session, error: signInError } = await authClient.signIn.email({
      email: String(data.get("email")),
      password: String(data.get("password")),
    });
    if (signInError) {
      setPending(false);
      setError(a.invalidLogin);
      return;
    }
    if ((session as { twoFactorRedirect?: boolean } | null)?.twoFactorRedirect) {
      setPending(false);
      setNeedCode(true);
      return;
    }
    if (session?.user?.disabled) {
      await authClient.signOut();
      setPending(false);
      setError(a.invalidLogin);
      return;
    }
    router.push(session?.user?.role === "admin" ? "/admin" : "/dashboard");
  }

  return (
    <form onSubmit={onSubmit} className="mt-6 space-y-4">
      {error && <p className="text-sm text-red-600">{error}</p>}
      {needCode ? (
        <div>
          <label htmlFor="code" className={labelClass}>
            {useBackup ? a.backupCode : a.authCode}
          </label>
          <input
            id="code"
            name="code"
            required
            autoComplete="one-time-code"
            inputMode={useBackup ? "text" : "numeric"}
            className={inputClass}
          />
          <button
            type="button"
            onClick={() => setUseBackup(!useBackup)}
            className="mt-2 text-sm text-brand-700 underline"
          >
            {useBackup ? a.useAuthCode : a.useBackupCode}
          </button>
        </div>
      ) : (
      <>
      <div>
        <label htmlFor="email" className={labelClass}>
          {a.email}
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          className={inputClass}
        />
      </div>
      <div>
        <label htmlFor="password" className={labelClass}>
          {a.password}
        </label>
        <input
          id="password"
          name="password"
          type="password"
          required
          className={inputClass}
        />
      </div>
      </>
      )}
      <button
        type="submit"
        disabled={!ready || pending}
        className={`${buttonPrimary} w-full`}
      >
        {pending ? a.signingIn : a.signIn}
      </button>
    </form>
  );
}