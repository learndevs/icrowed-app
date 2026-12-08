import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { AuthPanel } from "./AuthPanel";

export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[1.05fr_1fr]">
      <AuthPanel />

      {/* Form side */}
      <main className="relative flex flex-col items-center justify-center px-5 py-10 sm:px-8">
        <Link href="/" className="auth-in mb-10 lg:hidden" aria-label="iCrowd home">
          <Image src="/icrowd-navbar-logo.png" alt="iCrowd" width={160} height={67} priority className="h-11 w-auto" />
        </Link>
        <div className="auth-form w-full max-w-sm">{children}</div>
        <p className="auth-in mt-10 text-center text-xs text-zinc-400" style={{ animationDelay: "0.6s" }}>
          Protected sign-in. We never share your details.
        </p>
      </main>
    </div>
  );
}

/** Shared input style for the auth pages. */
export const authInputClass =
  "w-full h-11 px-4 rounded-xl border border-zinc-200 bg-white text-sm text-zinc-900 placeholder:text-zinc-400 transition-shadow focus:outline-none focus:border-sky-500 focus:ring-4 focus:ring-sky-500/15";
