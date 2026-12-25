"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronRight, Search, X } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { searchAdmin, SECTIONS } from "./admin-nav";

export function AdminSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [text, setText] = useState("");
  const results = searchAdmin(text);

  /** On phones the menu lies over the page, so opening a page closes it. */
  function leaveMenu() {
    setText("");
    const nav = document.getElementById("admin-nav");
    if (nav?.matches(":popover-open")) nav.hidePopover();
  }

  return (
    // Small screens: a full-screen sheet of boxes opened by the header's menu button. Large screens: a list, always there.
    <aside
      id="admin-nav"
      popover="auto"
      className="hidden open:flex lg:flex fixed lg:static inset-0 h-dvh lg:h-auto w-full lg:w-64 max-w-none max-h-none shrink-0 flex-col bg-white lg:border-r border-gray-100 overflow-hidden"
    >
      {/* Logo and menu scroll together */}
      <div className="flex-1 min-h-0 overflow-y-auto">
        <div className="h-16 px-4 lg:px-5 flex items-center justify-between">
          <Link href="/admin" aria-label="iCrowd admin dashboard" onClick={leaveMenu}>
            <Image src="/icrowd-navbar-logo.png" alt="" width={160} height={67} priority className="h-12 w-auto" />
          </Link>
          <button
            type="button"
            popoverTarget="admin-nav"
            popoverTargetAction="hide"
            aria-label="Close menu"
            className="lg:hidden w-10 h-10 rounded-lg flex items-center justify-center text-gray-500 hover:bg-gray-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          role="search"
          className="relative px-4 lg:px-3 pt-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!results[0]) return;
            router.push(results[0].href);
            leaveMenu();
          }}
        >
          <Search className="pointer-events-none absolute left-7 lg:left-6 top-1/2 mt-1 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="search"
            value={text}
            onChange={(e) => setText(e.target.value)}
            aria-label="Search pages and settings"
            placeholder="Search settings..."
            className="h-10 w-full rounded-lg border border-gray-200 bg-gray-50 pl-9 pr-3 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400"
          />
        </form>

        {text.trim() ? (
          <div className="py-3 px-4 lg:px-3" aria-live="polite">
            {results.length === 0 && <p className="px-3 py-2 text-sm text-gray-500">Nothing found.</p>}
            {results.map((r) => (
              <Link key={r.href} href={r.href} onClick={leaveMenu} className="block rounded-lg px-3 py-2 hover:bg-gray-50">
                <span className="block text-sm font-medium text-gray-900">{r.label}</span>
                <span className="block text-xs text-gray-500">{r.group}</span>
              </Link>
            ))}
          </div>
        ) : (
          <nav className="py-4 px-4 lg:px-3 space-y-5">
            {SECTIONS.map((section) => (
              <div key={section.title}>
                <p className="lg:px-3 mb-1.5 text-xs lg:text-[10px] font-semibold uppercase tracking-widest text-gray-500 lg:text-gray-400">
                  {section.title}
                </p>
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:block lg:space-y-0.5">
                  {section.items.map(({ href, label, icon: Icon, exact }) => {
                    const active = exact
                      ? pathname === href
                      : pathname === href || pathname.startsWith(`${href}/`);
                    return (
                      <Link
                        key={href}
                        href={href}
                        onClick={leaveMenu}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "group relative flex min-w-0 transition-all duration-150",
                          "flex-col items-center justify-center gap-1.5 rounded-xl border px-1 py-2.5 min-h-20 text-center text-[11px] leading-tight",
                          "lg:flex-row lg:justify-start lg:gap-3 lg:rounded-lg lg:border-0 lg:px-3 lg:py-2 lg:min-h-0 lg:text-left lg:text-sm lg:leading-normal",
                          active
                            ? "border-indigo-600 bg-indigo-50 text-indigo-700 font-medium"
                            : "border-gray-200 text-gray-700 lg:text-gray-500 hover:text-gray-900 hover:bg-gray-50"
                        )}
                      >
                        {active && (
                          <span className="hidden lg:block absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 bg-[var(--admin-yellow)] rounded-r-full" />
                        )}
                        <Icon
                          className={cn(
                            "w-5 h-5 lg:w-4 lg:h-4 shrink-0 transition-colors",
                            active
                              ? "text-indigo-600"
                              : "text-indigo-600 lg:text-gray-400 lg:group-hover:text-gray-600"
                          )}
                        />
                        <span className="lg:flex-1">{label}</span>
                        {active && <ChevronRight className="hidden lg:block w-3 h-3 text-indigo-400" />}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        )}
      </div>
    </aside>
  );
}
