import Link from "next/link";
import { BadgeCheck, Gem, Truck } from "lucide-react";

/** White iCrowd mark for dark backgrounds: crops the padding out of /icrowd-logo.png and inverts it. */
function LogoOnDark({ width = 168 }: { width?: number }) {
  // Visible artwork in the 374×374 source: x 20–355, y 120–225.
  const scale = width / 335;
  return (
    <span className="relative block overflow-hidden" style={{ width, height: Math.round(105 * scale) }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/icrowd-logo.png"
        alt="iCrowd"
        className="absolute max-w-none brightness-0 invert"
        style={{ width: 374 * scale, left: -20 * scale, top: -120 * scale }}
      />
    </span>
  );
}

const WORDS = ["phones.", "drones.", "earbuds.", "genuine tech."];

const PERKS = [
  { icon: BadgeCheck, text: "Genuine, with warranty" },
  { icon: Truck, text: "Island-wide delivery" },
  { icon: Gem, text: "Earn Crowd points" },
];

/** Brand panel: breathing AI orb, cycling headline word and a light that travels round the edge. Pure CSS. */
export function AuthPanel() {
  return (
    <aside className="auth-panel relative hidden flex-col justify-between overflow-hidden p-12 text-white lg:flex xl:p-16">
      <span className="auth-edge" aria-hidden />
      <span className="auth-edge auth-edge-blur" aria-hidden />

      <Link href="/" className="auth-in relative z-10 w-fit" aria-label="iCrowd home">
        <LogoOnDark />
      </Link>

      {/* Orb */}
      <div className="auth-in relative z-10 mx-auto my-6 flex h-[min(38vh,340px)] w-[min(38vh,340px)] items-center justify-center" style={{ animationDelay: "0.15s" }} aria-hidden>
        <span className="auth-ripple" />
        <span className="auth-ripple" style={{ animationDelay: "1.3s" }} />
        <span className="auth-ripple" style={{ animationDelay: "2.6s" }} />
        <div className="auth-orb-breathe relative h-[62%] w-[62%]">
          <span className="auth-orb-glow" />
          <span className="auth-orb-ring" />
          <span className="auth-orb-core" />
        </div>
      </div>

      <div className="relative z-10">
        <h2 className="auth-in text-5xl font-black leading-[1.08] tracking-tight xl:text-6xl" style={{ animationDelay: "0.25s" }}>
          Sri Lanka&apos;s home for
          <br />
          <span className="auth-words" aria-label={WORDS.join(" ")}>
            {WORDS.map((w, i) => (
              <span key={w} className="auth-word" style={{ animationDelay: `${i * 2.5}s` }} aria-hidden>
                {w}
              </span>
            ))}
          </span>
        </h2>
        <ul className="mt-8 flex flex-wrap gap-2.5">
          {PERKS.map(({ icon: Icon, text }, i) => (
            <li
              key={text}
              className="auth-in flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.06] px-4 py-2 text-xs font-semibold text-white/85"
              style={{ animationDelay: `${0.4 + i * 0.08}s` }}
            >
              <Icon className="h-4 w-4 text-sky-300" />
              {text}
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
