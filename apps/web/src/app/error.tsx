"use client";

import { useEffect } from "react";
import Link from "next/link";

/** Shown instead of a crash screen when a page fails (e.g. the database is briefly unreachable). */
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-[70vh] flex-col items-center justify-center px-6 text-center">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-sky-700">Something went wrong</p>
      <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-zinc-900 sm:text-4xl">We hit a small bump</h1>
      <p className="mt-3 max-w-md text-sm text-zinc-500">
        This page didn&rsquo;t load properly. It&rsquo;s usually temporary, so please try again in a moment.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={reset}
          className="rounded-full bg-[#0c4a6e] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#075985]"
        >
          Try again
        </button>
        <Link
          href="/"
          className="rounded-full border border-zinc-200 px-6 py-3 text-sm font-semibold text-zinc-800 transition-colors hover:bg-zinc-50"
        >
          Go to home page
        </Link>
      </div>
      {error.digest && <p className="mt-6 text-xs text-zinc-400">Reference: {error.digest}</p>}
    </main>
  );
}
