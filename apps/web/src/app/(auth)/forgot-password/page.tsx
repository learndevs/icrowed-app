"use client";

import { useState } from "react";
import Link from "next/link";
import { AuthShell, authInputClass } from "@/components/auth/AuthShell";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/Button";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const { error } = await authClient.requestPasswordReset({
      email,
      redirectTo: "/reset-password",
    });
    setLoading(false);
    if (error) {
      setError(error.message ?? "Could not send the reset email.");
      return;
    }
    setSent(true);
  }

  return (
    <AuthShell>
      <div className="space-y-5">
          <div>
            <h1 className="text-3xl font-black tracking-tight text-zinc-900">Forgot password</h1>
            <p className="text-sm text-zinc-500 mt-2">
              {sent
                ? `If an account exists for ${email}, a reset link is on its way.`
                : "Enter your email and we'll send you a reset link."}
            </p>
          </div>

          {error && (
            <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          {!sent && (
            <form onSubmit={handleSubmit} className="space-y-4">
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className={authInputClass}
              />
              <Button type="submit" className="auth-btn w-full" size="lg" disabled={loading}>
                {loading ? "Sending…" : "Send reset link"}
              </Button>
            </form>
          )}

          <p className="text-center text-sm">
            <Link href="/login" className="text-[var(--color-primary)] font-medium hover:underline">
              Back to sign in
            </Link>
          </p>
        </div>
    </AuthShell>
  );
}
