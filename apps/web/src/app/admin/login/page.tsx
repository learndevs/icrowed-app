"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { AuthShell, authInputClass } from "@/components/auth/AuthShell";
import { ArrowLeft, Eye, EyeOff, KeyRound, ShieldCheck, Smartphone } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { publicAdminLoginError } from "@/lib/admin-login-errors";

function AdminLoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") ?? "/admin";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // "code" after a correct password (or when another sign-in page sent a staff member here).
  const [step, setStep] = useState<"password" | "code">(params.get("step") === "code" ? "code" : "password");

  function goNext(role?: string) {
    // Full load so the new session cookie is used by the server layout straight away.
    window.location.href = role === "operator" && next.startsWith("/admin/admins") ? "/admin" : next;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const res = await fetch("/api/admin/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });

    const data = (await res.json()) as { error?: string; role?: string; twoFactor?: boolean };

    if (!res.ok) {
      setError(publicAdminLoginError(res.status, data.error));
      setLoading(false);
      return;
    }

    if (data.twoFactor) {
      setStep("code");
      setLoading(false);
      return;
    }
    goNext(data.role);
  }

  if (step === "code") {
    return (
      <CodeStep
        onDone={() => goNext()}
        onRestart={(msg) => {
          setStep("password");
          setPassword("");
          setError(msg);
          router.replace("/admin/login");
        }}
      />
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-700">
          <ShieldCheck className="h-3.5 w-3.5" />
          Staff only
        </span>
        <h1 className="mt-4 text-3xl font-black tracking-tight text-zinc-900">Admin sign in</h1>
        <p className="mt-2 text-sm text-zinc-500">Manage orders, products and the store.</p>
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {error}
        </p>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="admin-email" className="block text-sm font-medium text-zinc-700 mb-1.5">Email</label>
          <input
            id="admin-email"
            type="email"
            required
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@icrowd.lk"
            className={authInputClass}
          />
        </div>

        <div>
          <label htmlFor="admin-password" className="block text-sm font-medium text-zinc-700 mb-1.5">Password</label>
          <div className="relative">
            <input
              id="admin-password"
              type={showPassword ? "text" : "password"}
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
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
          {loading ? "Signing in…" : "Sign in to Admin"}
        </Button>
      </form>

      <p className="text-center text-sm">
        <Link href="/" className="inline-flex items-center gap-1 font-medium text-zinc-500 hover:text-[var(--color-primary)]">
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to store
        </Link>
      </p>
    </div>
  );
}

/** Second step: 6-digit code from the authenticator app, or one of the backup codes. */
function CodeStep({ onDone, onRestart }: { onDone: () => void; onRestart: (message: string | null) => void }) {
  const [useBackup, setUseBackup] = useState(false);
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const { error } = useBackup
      ? await authClient.twoFactor.verifyBackupCode({ code: code.trim() })
      : await authClient.twoFactor.verifyTotp({ code: code.replace(/\s/g, "") });
    if (!error) return onDone();
    setLoading(false);
    setCode("");
    // The code step lives 10 minutes and allows 5 tries; after that the password is needed again.
    if (error.code === "INVALID_TWO_FACTOR_COOKIE" || error.code === "TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE") {
      return onRestart("Sign-in timed out or had too many wrong codes. Enter your password again.");
    }
    if (error.status === 429) return setError("Too many wrong codes. Wait a few minutes and try again.");
    setError(useBackup ? "That backup code is not valid or was already used." : "That code is not right. Check the app and try again.");
  }

  return (
    <div className="space-y-5">
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-700">
          <ShieldCheck className="h-3.5 w-3.5" />
          Step 2 of 2
        </span>
        <h1 className="mt-4 text-3xl font-black tracking-tight text-zinc-900">
          {useBackup ? "Enter a backup code" : "Enter your code"}
        </h1>
        <p className="mt-2 text-sm text-zinc-500">
          {useBackup
            ? "Use one of the backup codes you saved when you set up two-step verification. Each works once."
            : "Open your authenticator app and type the 6-digit code for iCrowd Admin."}
        </p>
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {error}
        </p>
      )}

      <form onSubmit={submit} className="space-y-4">
        <div>
          <label htmlFor="admin-code" className="block text-sm font-medium text-zinc-700 mb-1.5">
            {useBackup ? "Backup code" : "6-digit code"}
          </label>
          <input
            id="admin-code"
            required
            autoFocus
            autoComplete="one-time-code"
            inputMode={useBackup ? "text" : "numeric"}
            pattern={useBackup ? undefined : "[0-9 ]{6,7}"}
            maxLength={useBackup ? 32 : 7}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder={useBackup ? "xxxxx-xxxxx" : "123 456"}
            className={`${authInputClass} ${useBackup ? "" : "text-center text-xl font-bold tracking-[0.4em]"}`}
          />
        </div>
        <Button type="submit" className="auth-btn w-full" size="lg" disabled={loading}>
          {loading ? "Checking…" : "Verify and sign in"}
        </Button>
      </form>

      <div className="flex flex-col items-center gap-2 text-sm">
        <button
          type="button"
          onClick={() => {
            setUseBackup((v) => !v);
            setCode("");
            setError(null);
          }}
          className="inline-flex items-center gap-1.5 font-medium text-[var(--color-primary)] hover:underline"
        >
          {useBackup ? <Smartphone className="h-3.5 w-3.5" /> : <KeyRound className="h-3.5 w-3.5" />}
          {useBackup ? "Use the authenticator app instead" : "Lost your phone? Use a backup code"}
        </button>
        <button type="button" onClick={() => onRestart(null)} className="text-zinc-500 hover:text-zinc-800">
          Start over
        </button>
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <AuthShell>
      <Suspense>
        <AdminLoginForm />
      </Suspense>
    </AuthShell>
  );
}
