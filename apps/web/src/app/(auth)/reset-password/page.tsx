"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { AuthShell, authInputClass } from "@/components/auth/AuthShell";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/Button";

function ResetForm() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("token");
  const invalid = params.get("error") === "INVALID_TOKEN" || !token;

  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setLoading(true);
    setError(null);
    const { error } = await authClient.resetPassword({ newPassword: password, token: token! });
    if (error) {
      setError(error.message ?? "Could not reset your password.");
      setLoading(false);
      return;
    }
    router.push("/login");
  }

  return (
    <div className="space-y-5">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-zinc-900">Set a new password</h1>
          {invalid && (
            <p className="text-sm text-red-600 mt-2">
              This reset link is invalid or has expired.{" "}
              <Link href="/forgot-password" className="underline">Request a new one</Link>.
            </p>
          )}
        </div>

        {error && (
          <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        {!invalid && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <input
              type="password"
              required
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min. 8 characters"
              className={authInputClass}
            />
            <Button type="submit" className="auth-btn w-full" size="lg" disabled={loading}>
              {loading ? "Saving…" : "Save password"}
            </Button>
          </form>
        )}
      </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthShell>
      <Suspense>
        <ResetForm />
      </Suspense>
    </AuthShell>
  );
}
