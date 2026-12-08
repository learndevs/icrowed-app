"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";

const DISMISS_KEY = "wa-bubble-dismissed";

export function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={`fill-current ${className ?? ""}`} aria-hidden>
      <path d="M16.04 3C9.4 3 4 8.33 4 14.9c0 2.3.67 4.53 1.93 6.45L4 29l7.86-2.04a12.2 12.2 0 0 0 4.18.74h.01c6.63 0 12.03-5.33 12.03-11.9S22.68 3 16.04 3Zm0 21.68h-.01c-1.3 0-2.6-.26-3.8-.77l-.27-.12-4.67 1.21 1.25-4.5-.18-.29a9.74 9.74 0 0 1-1.5-5.21c0-5.45 4.5-9.88 10.03-9.88 5.52 0 10.02 4.43 10.02 9.88 0 5.46-4.5 9.68-10.03 9.68Zm5.5-7.4c-.3-.15-1.78-.87-2.05-.97-.28-.1-.48-.15-.68.15-.2.3-.78.97-.96 1.17-.17.2-.35.22-.65.07-.3-.15-1.27-.46-2.42-1.47a9.02 9.02 0 0 1-1.67-2.06c-.18-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.18.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.6-.92-2.2-.24-.57-.49-.5-.67-.5h-.58c-.2 0-.52.07-.8.37-.27.3-1.04 1.01-1.04 2.47 0 1.45 1.07 2.86 1.22 3.06.15.2 2.1 3.17 5.08 4.45.71.3 1.27.49 1.7.62.72.23 1.37.2 1.88.12.58-.08 1.78-.72 2.03-1.41.25-.7.25-1.3.18-1.42-.08-.12-.28-.2-.58-.35Z" />
    </svg>
  );
}

export default function WhatsAppButton({ number, storeName }: { number: string; storeName: string }) {
  const [bubble, setBubble] = useState(false);

  useEffect(() => {
    if (sessionStorage.getItem(DISMISS_KEY)) return;
    const t = setTimeout(() => setBubble(true), 6000);
    return () => clearTimeout(t);
  }, []);

  function dismiss() {
    sessionStorage.setItem(DISMISS_KEY, "1");
    setBubble(false);
  }

  // Prefill with the page they are looking at, so staff know which product it is about.
  function withPage(e: React.MouseEvent<HTMLAnchorElement>) {
    const text = `Hi ${storeName}! I'd like to know more about: ${window.location.href}`;
    e.currentTarget.href = `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
    dismiss();
  }

  return (
    <div className="fixed right-4 bottom-24 md:bottom-6 md:right-6 z-[90] flex flex-col items-end gap-3">
      {bubble && (
        <div className="wa-bubble relative max-w-[230px] rounded-2xl rounded-br-sm bg-white px-4 py-3 pr-8 text-sm text-gray-800 shadow-[0_12px_32px_rgba(15,23,42,0.18)] border border-gray-100">
          <p className="font-semibold text-gray-900">Hi there 👋</p>
          <p className="mt-0.5 text-gray-600">Need help picking a phone? Chat with us on WhatsApp.</p>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Close message"
            className="absolute right-2 top-2 rounded-full p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <a
        href={`https://wa.me/${number}`}
        onClick={withPage}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat with us on WhatsApp"
        className="group relative flex h-14 items-center rounded-full bg-gradient-to-br from-[#25d366] to-[#128c7e] text-white shadow-[0_10px_28px_rgba(18,140,126,0.45)] transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#25d366]/40"
      >
        <span className="wa-ring absolute inset-0 rounded-full" aria-hidden />
        <span className="relative flex h-14 w-14 shrink-0 items-center justify-center">
          <WhatsAppIcon className="h-7 w-7" />
        </span>
        <span className="relative max-w-0 overflow-hidden whitespace-nowrap pr-0 text-sm font-semibold transition-all duration-300 group-hover:max-w-[140px] group-hover:pr-5">
          Chat with us
        </span>
      </a>
    </div>
  );
}
