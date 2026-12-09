"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { X, Copy, Check } from "lucide-react";
import { SPIN_SEGMENTS } from "@/lib/spin-game";
import { LOYALTY_POINTS } from "@/lib/loyalty-brand";

type Play = { segment: number; prize: string; points: number; couponCode: string | null };
type Status = { enabled: boolean; loggedIn?: boolean; play?: Play | null };

const SLICE = 360 / SPIN_SEGMENTS.length;
const SPIN_MS = 5200;
const MINI_WHEEL = `conic-gradient(${SPIN_SEGMENTS.map((s, i) => `${s.color} ${i * SLICE}deg ${(i + 1) * SLICE}deg`).join(", ")})`;

function point(deg: number, r: number) {
  const a = (deg * Math.PI) / 180;
  return `${(r * Math.sin(a)).toFixed(2)} ${(-r * Math.cos(a)).toFixed(2)}`;
}

/** Total rotation that brings `segment` under the top pointer, after `turns` full turns. */
function landOn(segment: number, current: number, turns: number) {
  const jitter = (Math.random() - 0.5) * SLICE * 0.6;
  return current - (current % 360) + 360 * turns + (360 - (segment * SLICE + SLICE / 2)) + jitter;
}

function nextMonthLabel() {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth() + 1, 1).toLocaleDateString("en-GB", { day: "numeric", month: "long" });
}

export default function SpinGame({ hideAfterPlay = true }: { hideAfterPlay?: boolean }) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<Status | null>(null);
  const [rotation, setRotation] = useState(0);
  const [phase, setPhase] = useState<"idle" | "spinning" | "done">("idle");
  const [play, setPlay] = useState<Play | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch("/api/spin", { cache: "no-store" });
      const s: Status = await res.json();
      setStatus(s);
      if (s.play) {
        setPlay(s.play);
        setRotation(landOn(s.play.segment, 0, 0));
        setPhase("done");
      }
    } catch {
      setError("Could not load the game. Please try again.");
    }
  }, []);

  // Loaded up front so the button can hide once this month's spin is used (when hideAfterPlay).
  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && phase !== "spinning" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, phase]);

  async function spin() {
    setError(null);
    setPhase("spinning");
    // Start turning straight away; the server's answer decides where it stops.
    setRotation((r) => r + 720);
    try {
      const res = await fetch("/api/spin", { method: "POST" });
      const data = await res.json();
      if (!data.play) throw new Error(data.error ?? "Spin failed");
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      setRotation((r) => landOn(data.play.segment, r, reduced ? 1 : 6));
      setPlay(data.play);
      setTimeout(() => setPhase("done"), reduced ? 400 : SPIN_MS);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Spin failed");
      setPhase("idle");
    }
  }

  async function copy(code: string) {
    await navigator.clipboard.writeText(code).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  const seg = play ? SPIN_SEGMENTS[play.segment] : null;
  const canSpin = status?.loggedIn && !play && phase === "idle";

  return (
    <>
      {status?.enabled && !(hideAfterPlay && play) && !open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Spin and win your free monthly gift"
          className="spin-pop group fixed left-4 bottom-24 md:bottom-6 md:left-6 z-[90] flex items-center gap-3 rounded-full border border-white bg-white/90 p-1.5 sm:pr-5 shadow-[0_12px_32px_rgba(12,74,110,0.22)] ring-1 ring-slate-900/5 backdrop-blur-md transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-200"
        >
          <span className="relative h-11 w-11 shrink-0" aria-hidden>
            <span className="spin-fab-wheel absolute inset-0 rounded-full ring-2 ring-white" style={{ background: MINI_WHEEL }} />
            <span className="absolute inset-[36%] rounded-full bg-white shadow-sm" />
            <span className="absolute left-1/2 -top-1 h-0 w-0 -translate-x-1/2 border-x-[5px] border-t-[8px] border-x-transparent border-t-slate-900" />
            <span className="absolute -right-0.5 -top-0.5 flex h-3 w-3">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-pink-400 opacity-75 motion-reduce:animate-none" />
              <span className="relative inline-flex h-3 w-3 rounded-full border-2 border-white bg-pink-500" />
            </span>
          </span>
          <span className="hidden flex-col items-start text-left leading-tight sm:flex">
            <span className="text-[13px] font-extrabold text-[#0c4a6e]">Spin &amp; Win</span>
            <span className="text-[11px] font-medium text-slate-500">Your free monthly gift</span>
          </span>
        </button>
      )}

      {open && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
          onClick={() => phase !== "spinning" && setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="spin-title"
            onClick={(e) => e.stopPropagation()}
            className="spin-pop relative w-full max-w-sm overflow-hidden rounded-3xl bg-gradient-to-b from-white to-sky-50 p-6 text-center shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setOpen(false)}
              disabled={phase === "spinning"}
              aria-label="Close"
              className="absolute right-3 top-3 rounded-full p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700 disabled:opacity-30"
            >
              <X className="h-5 w-5" />
            </button>

            <p className="text-xs font-bold uppercase tracking-[0.2em] text-pink-600">Monthly prize</p>
            <h2 id="spin-title" className="mt-1 text-2xl font-extrabold text-[#0c4a6e]">Spin &amp; Win</h2>
            <p className="mt-1 text-sm text-gray-500">Every spin wins. One spin per month.</p>

            {/* Wheel */}
            <div className="relative mx-auto mt-5 aspect-square w-full max-w-[280px]">
              <div className="absolute left-1/2 -top-1 z-10 -translate-x-1/2" aria-hidden>
                <div className="h-0 w-0 border-x-[14px] border-t-[24px] border-x-transparent border-t-[#0f172a] drop-shadow" />
              </div>
              <div
                className="h-full w-full"
                style={{
                  transform: `rotate(${rotation}deg)`,
                  transition: phase === "spinning" ? `transform ${SPIN_MS}ms cubic-bezier(0.12, 0.7, 0.08, 1)` : "none",
                }}
              >
                <svg viewBox="-100 -100 200 200" className="h-full w-full drop-shadow-xl" aria-hidden>
                  <circle r="99" fill="#0f172a" />
                  {SPIN_SEGMENTS.map((s, i) => {
                    const a0 = i * SLICE;
                    const a1 = a0 + SLICE;
                    const [dx, dy] = point(a0, 96).split(" ");
                    return (
                      <g key={i}>
                        <path d={`M0 0 L${point(a0, 92)} A92 92 0 0 1 ${point(a1, 92)} Z`} fill={s.color} stroke="#fff" strokeWidth="1.5" />
                        <circle cx={dx} cy={dy} r="2.2" fill="#fde68a" />
                        <g transform={`rotate(${a0 + SLICE / 2})`} fill={s.color === "#f59e0b" || s.prize === "none" ? "#0f172a" : "#fff"} textAnchor="middle">
                          <text y="-62" fontSize="13" fontWeight="800">{s.label}</text>
                          <text y="-48" fontSize="7" fontWeight="700" letterSpacing="1">{s.sub}</text>
                        </g>
                      </g>
                    );
                  })}
                  <circle r="22" fill="#fff" stroke="#0f172a" strokeWidth="3" />
                </svg>
              </div>
              <button
                type="button"
                onClick={spin}
                disabled={!canSpin}
                className="absolute left-1/2 top-1/2 h-[18%] w-[18%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-br from-pink-500 to-[#0c4a6e] text-[11px] font-extrabold text-white shadow-lg transition-transform enabled:hover:scale-110 disabled:opacity-60"
              >
                SPIN
              </button>
            </div>

            {/* Result / call to action */}
            <div className="mt-5 min-h-[96px]" aria-live="polite">
              {error && <p className="text-sm text-red-600">{error}</p>}

              {!status && !error && <p className="text-sm text-gray-400">Loading…</p>}

              {status && !status.loggedIn && (
                <Link
                  href={`/login?next=${encodeURIComponent(typeof window !== "undefined" ? window.location.pathname : "/")}`}
                  className="inline-flex rounded-full bg-[#0c4a6e] px-6 py-3 text-sm font-bold text-white hover:bg-[var(--brand-600)]"
                >
                  Log in to spin
                </Link>
              )}

              {canSpin && <p className="text-sm font-semibold text-gray-700">Tap SPIN and good luck! 🍀</p>}
              {phase === "spinning" && <p className="text-sm font-semibold text-gray-500">Spinning…</p>}

              {phase === "done" && seg && play && play.prize === "none" && (
                <div className="spin-pop">
                  <p className="text-lg font-extrabold text-[#0c4a6e]">😅 So close! No prize this time.</p>
                  <p className="mt-1 text-sm text-gray-500">Better luck next month.</p>
                  <p className="mt-3 text-xs text-gray-400">Next spin unlocks on {nextMonthLabel()}.</p>
                </div>
              )}

              {phase === "done" && seg && play && play.prize !== "none" && (
                <div className="spin-pop">
                  {Array.from({ length: 28 }, (_, i) => (
                    <span
                      key={i}
                      className="spin-confetti"
                      aria-hidden
                      style={{
                        left: `${(i * 37) % 100}%`,
                        background: ["#f59e0b", "#db2777", "#0369a1", "#22c55e"][i % 4],
                        animationDelay: `${(i % 7) * 0.06}s`,
                        ["--dx" as string]: `${((i * 53) % 120) - 60}px`,
                        ["--rot" as string]: `${(i * 97) % 720}deg`,
                      }}
                    />
                  ))}
                  {play.prize === "points" ? (
                    <>
                      <p className="text-lg font-extrabold text-[#0c4a6e]">🎉 You won {play.points} {LOYALTY_POINTS}!</p>
                      <p className="mt-1 text-sm text-gray-500">They’re in your account now.</p>
                      <Link href="/account" className="mt-2 inline-block text-sm font-semibold text-pink-600 hover:underline">
                        See my points →
                      </Link>
                    </>
                  ) : (
                    <>
                      <p className="text-lg font-extrabold text-[#0c4a6e]">🚚 You won FREE delivery!</p>
                      <p className="mt-1 text-sm text-gray-500">Use this code at checkout within 30 days:</p>
                      {play.couponCode && (
                        <button
                          type="button"
                          onClick={() => copy(play.couponCode!)}
                          className="mt-2 inline-flex items-center gap-2 rounded-xl border-2 border-dashed border-pink-400 bg-pink-50 px-4 py-2 font-mono text-base font-bold tracking-wider text-pink-700"
                        >
                          {play.couponCode}
                          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                        </button>
                      )}
                    </>
                  )}
                  <p className="mt-3 text-xs text-gray-400">Next spin unlocks on {nextMonthLabel()}.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
