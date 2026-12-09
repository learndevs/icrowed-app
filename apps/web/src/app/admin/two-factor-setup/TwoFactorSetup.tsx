"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Check, Copy, Download, Eye, EyeOff, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { authInputClass } from "@/components/auth/AuthShell";
import { authClient } from "@/lib/auth-client";

type Enrolment = { totpURI: string; backupCodes: string[] };

export function TwoFactorSetup({ email }: { email: string }) {
  const [step, setStep] = useState<"password" | "scan" | "confirm">("password");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [data, setData] = useState<Enrolment | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const secret = data ? new URL(data.totpURI).searchParams.get("secret") ?? "" : "";

  useEffect(() => {
    if (data) QRCode.toDataURL(data.totpURI, { width: 220, margin: 1 }).then(setQr).catch(() => setQr(null));
  }, [data]);

  async function start(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await authClient.twoFactor.enable({ password });
    setLoading(false);
    if (res.error || !res.data || !("totpURI" in res.data)) {
      return setError(res.error?.status === 400 ? "That password is not right." : "Could not start set-up. Try again.");
    }
    setPassword("");
    setData({ totpURI: res.data.totpURI as string, backupCodes: res.data.backupCodes as string[] });
    setStep("scan");
  }

  async function confirm(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const { error } = await authClient.twoFactor.verifyTotp({ code: code.replace(/\s/g, "") });
    if (error) {
      setLoading(false);
      setCode("");
      return setError("That code is not right. Wait for a fresh code in the app and try again.");
    }
    window.location.href = "/admin";
  }

  function downloadCodes() {
    if (!data) return;
    const text = `iCrowd Admin backup codes for ${email}\nEach code works once. Keep them somewhere safe.\n\n${data.backupCodes.join("\n")}\n`;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    a.download = "icrowd-admin-backup-codes.txt";
    a.click();
    URL.revokeObjectURL(a.href);
    setSaved(true);
  }

  const heading = (title: string, sub: string, n: number) => (
    <div>
      <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-700">
        <ShieldCheck className="h-3.5 w-3.5" />
        Two-step verification · {n} of 3
      </span>
      <h1 className="mt-4 text-2xl font-black tracking-tight text-zinc-900 sm:text-3xl">{title}</h1>
      <p className="mt-2 text-sm text-zinc-500">{sub}</p>
    </div>
  );

  const errorBox = error && (
    <p role="alert" className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
      {error}
    </p>
  );

  if (step === "password") {
    return (
      <div className="space-y-5">
        {heading(
          "Protect your admin account",
          "Admin accounts need a code from an authenticator app (Google Authenticator, Microsoft Authenticator or 1Password) as well as the password. Confirm your password to start.",
          1,
        )}
        {errorBox}
        <form onSubmit={start} className="space-y-4">
          <div>
            <label htmlFor="setup-password" className="block text-sm font-medium text-zinc-700 mb-1.5">Password</label>
            <div className="relative">
              <input
                id="setup-password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`${authInputClass} pr-11`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-[var(--foreground)]"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <Button type="submit" className="auth-btn w-full" size="lg" disabled={loading}>
            {loading ? "Starting…" : "Continue"}
          </Button>
        </form>
        <SignOutLink />
      </div>
    );
  }

  if (step === "scan" && data) {
    return (
      <div className="space-y-5">
        {heading("Scan this QR code", "In your authenticator app tap + (Add account), then scan the code.", 2)}
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-zinc-200 bg-zinc-50 p-4">
          {qr ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qr} alt="QR code to add iCrowd Admin to your authenticator app" width={180} height={180} className="rounded-lg bg-white" />
          ) : (
            <div className="h-[180px] w-[180px] animate-pulse rounded-lg bg-zinc-200" />
          )}
          <details className="w-full text-center text-xs text-zinc-500">
            <summary className="cursor-pointer">Can&apos;t scan? Enter this key instead</summary>
            <code className="mt-2 block break-all rounded-lg bg-white px-3 py-2 font-mono text-sm text-zinc-800">{secret}</code>
          </details>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <p className="text-sm font-semibold text-amber-900">Save your backup codes</p>
          <p className="mt-1 text-xs text-amber-800">
            If you lose your phone, each code lets you sign in once. They are shown only now.
          </p>
          <ul className="mt-3 grid grid-cols-2 gap-1.5 font-mono text-sm text-zinc-800">
            {data.backupCodes.map((c) => (
              <li key={c} className="rounded-md bg-white px-2 py-1 text-center">{c}</li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={downloadCodes}>
              <Download className="mr-1 h-3.5 w-3.5" /> Download
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={async () => {
                await navigator.clipboard.writeText(data.backupCodes.join("\n")).catch(() => {});
                setCopied(true);
                setSaved(true);
              }}
            >
              {copied ? <Check className="mr-1 h-3.5 w-3.5" /> : <Copy className="mr-1 h-3.5 w-3.5" />} {copied ? "Copied" : "Copy"}
            </Button>
          </div>
          <label className="mt-3 flex items-center gap-2 text-sm text-amber-900">
            <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} className="h-4 w-4 accent-sky-600" />
            I have saved my backup codes
          </label>
        </div>

        <Button type="button" className="auth-btn w-full" size="lg" disabled={!saved} onClick={() => setStep("confirm")}>
          Next
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {heading("Enter the code from the app", "Type the 6-digit code your app now shows for iCrowd Admin.", 3)}
      {errorBox}
      <form onSubmit={confirm} className="space-y-4">
        <input
          aria-label="6-digit code"
          required
          autoFocus
          autoComplete="one-time-code"
          inputMode="numeric"
          pattern="[0-9 ]{6,7}"
          maxLength={7}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="123 456"
          className={`${authInputClass} text-center text-xl font-bold tracking-[0.4em]`}
        />
        <Button type="submit" className="auth-btn w-full" size="lg" disabled={loading}>
          {loading ? "Checking…" : "Turn on two-step verification"}
        </Button>
      </form>
      <button type="button" onClick={() => setStep("scan")} className="block w-full text-center text-sm text-zinc-500 hover:text-zinc-800">
        Back to the QR code
      </button>
    </div>
  );
}

function SignOutLink() {
  return (
    <button
      type="button"
      onClick={async () => {
        await authClient.signOut();
        window.location.href = "/admin/login";
      }}
      className="block w-full text-center text-sm text-zinc-500 hover:text-zinc-800"
    >
      Sign out
    </button>
  );
}
