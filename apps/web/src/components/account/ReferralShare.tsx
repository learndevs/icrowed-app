"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { WhatsAppIcon } from "@/components/layout/WhatsAppButton";

export function ReferralShare({ link, message }: { link: string; message: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    await navigator.clipboard.writeText(link).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 rounded-2xl border border-sky-200/80 bg-white/80 p-1.5 pl-4">
        <span className="min-w-0 flex-1 truncate font-mono text-sm text-neutral-800" title={link}>
          {link}
        </span>
        <button
          type="button"
          onClick={copy}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#0c4a6e] px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[var(--brand-600)]"
        >
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <a
        href={`https://wa.me/?text=${encodeURIComponent(`${message}\n${link}`)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#25d366] px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-[#1ebe5b] sm:w-auto"
      >
        <WhatsAppIcon className="h-5 w-5" />
        Share on WhatsApp
      </a>
    </div>
  );
}
