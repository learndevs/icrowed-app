"use client";

import { useEffect } from "react";
import { REFERRAL_CODE_RE, REFERRAL_STORAGE_KEY, REFERRAL_TTL_MS } from "@/lib/referrals";

/**
 * Remembers ?ref=CODE from an invite link, then links the account once the visitor is logged in.
 * Works for email and Google sign-up alike because it runs after login, not inside the sign-up form.
 */
export function ReferralCapture() {
  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get("ref")?.trim().toUpperCase();
    if (fromUrl && REFERRAL_CODE_RE.test(fromUrl)) {
      localStorage.setItem(REFERRAL_STORAGE_KEY, JSON.stringify({ code: fromUrl, at: Date.now() }));
    }

    let saved: { code?: string; at?: number } | null = null;
    try {
      saved = JSON.parse(localStorage.getItem(REFERRAL_STORAGE_KEY) ?? "null");
    } catch {}
    if (!saved?.code) return;
    if (!saved.at || Date.now() - saved.at > REFERRAL_TTL_MS) {
      localStorage.removeItem(REFERRAL_STORAGE_KEY);
      return;
    }

    fetch("/api/referrals/claim", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: saved.code }),
    })
      .then((res) => {
        // 401 = not logged in yet: keep the code for after sign-up. Anything else is final.
        if (res.status !== 401 && res.status < 500) localStorage.removeItem(REFERRAL_STORAGE_KEY);
      })
      .catch(() => {});
  }, []);

  return null;
}
