import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-[70vh] flex-col items-center justify-center px-6 text-center">
      <p className="text-7xl font-extrabold tracking-tight text-zinc-200 sm:text-8xl">404</p>
      <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-zinc-900 sm:text-3xl">This page isn&rsquo;t here</h1>
      <p className="mt-3 max-w-md text-sm text-zinc-500">
        It may have moved, or the product is no longer available. Try browsing our latest products instead.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link
          href="/products"
          className="rounded-full bg-[#0c4a6e] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#075985]"
        >
          Browse products
        </Link>
        <Link
          href="/"
          className="rounded-full border border-zinc-200 px-6 py-3 text-sm font-semibold text-zinc-800 transition-colors hover:bg-zinc-50"
        >
          Go to home page
        </Link>
      </div>
    </main>
  );
}
