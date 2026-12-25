"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, ChevronRight, LogOut, Menu } from "lucide-react";
import { PAGE_LABELS } from "./admin-nav";

/** An order or product id in the address says nothing to a person. */
const isId = (seg: string) => /^\d+$|^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(seg);

function useBreadcrumbs() {
  const pathname = usePathname();
  const segments = pathname.split("/").filter(Boolean);

  const crumbs: { label: string; href: string }[] = [];
  let path = "";
  for (const seg of segments) {
    path += `/${seg}`;
    const label = PAGE_LABELS.get(path) ?? (isId(seg) ? "Details" : undefined);
    if (label) crumbs.push({ label, href: path });
    else if (!seg.startsWith("[")) {
      const formatted = seg.charAt(0).toUpperCase() + seg.slice(1).replace(/[-_]/g, " ");
      crumbs.push({ label: formatted, href: path });
    }
  }
  return crumbs;
}

type Props = {
  fullName: string | null;
  email: string;
  initials: string;
};

export function AdminHeader({ fullName, email, initials }: Props) {
  const crumbs = useBreadcrumbs();
  const router = useRouter();

  async function handleSignOut() {
    await fetch("/api/admin/auth/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  }

  return (
    <header className="h-16 bg-white border-b border-gray-100 px-4 sm:px-6 flex items-center justify-between shrink-0 shadow-sm">
      {/* Left: breadcrumb */}
      <div className="flex items-center gap-1.5 min-w-0">
        <button
          type="button"
          popoverTarget="admin-nav"
          aria-label="Open menu"
          className="lg:hidden w-9 h-9 -ml-2 rounded-lg flex items-center justify-center text-gray-500 hover:bg-gray-100"
        >
          <Menu className="w-5 h-5" />
        </button>
        <Link href="/admin" aria-label="iCrowd admin dashboard" className="lg:hidden shrink-0">
          <Image src="/icrowd-navbar-logo.png" alt="" width={160} height={67} className="h-9 w-auto" />
        </Link>
        {crumbs.map((crumb, i) => (
          <div key={crumb.href} className="flex items-center gap-1.5 min-w-0">
            {i > 0 && <ChevronRight className="w-3.5 h-3.5 text-gray-300 shrink-0 hidden sm:block" />}
            <span
              className={
                i === crumbs.length - 1
                  ? "text-sm font-semibold text-gray-900 truncate"
                  : "text-sm text-gray-400 truncate hidden sm:block"
              }
            >
              {crumb.label}
            </span>
          </div>
        ))}
      </div>

      {/* Right: actions + user */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          popoverTarget="admin-account"
          aria-label="Your account"
          className="flex items-center gap-2.5 rounded-lg p-1 hover:bg-gray-50"
        >
          <span className="text-right hidden sm:block">
            <span className="block text-sm font-medium text-gray-800 leading-none">{fullName ?? "Admin"}</span>
            <span className="block text-xs text-gray-400 mt-0.5">{email}</span>
          </span>
          <span className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center text-xs font-bold text-white shadow-sm">
            {initials}
          </span>
        </button>

        <div
          id="admin-account"
          popover="auto"
          className="fixed inset-auto top-15 right-4 sm:right-6 m-0 w-60 max-w-[calc(100vw-2rem)] rounded-xl border border-gray-200 bg-white p-1.5 shadow-lg"
        >
          <div className="border-b border-gray-100 px-3 pt-1.5 pb-2.5 mb-1.5">
            <p className="text-sm font-medium text-gray-900 truncate">{fullName ?? "Admin"}</p>
            <p className="text-xs text-gray-500 truncate">{email}</p>
          </div>
          <Link href="/" className="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm text-gray-700 hover:bg-gray-50">
            <ArrowLeft className="w-4 h-4" />
            Back to Store
          </Link>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm text-gray-700 hover:text-red-600 hover:bg-red-50"
          >
            <LogOut className="w-4 h-4" />
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
}
