import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

/* Full-width bands, each as tall as the screen below the menu. The photo fades into the band colour
   behind the text. `wide` (globals.css) puts them side by side; upright and squarish screens stack them. */
const BAND = "relative overflow-hidden h-[calc(100svh-3.5rem)] sm:h-[calc(100svh-4rem)] min-h-[520px]";
const INNER = "relative mx-auto flex h-full max-w-[1400px] px-5 pt-10 text-center wide:items-center wide:pt-0 wide:text-left lg:px-8";
const TITLE = "text-5xl font-black leading-none tracking-tight lg:text-6xl xl:text-7xl";
const PHOTO = "absolute inset-x-0 bottom-0 max-h-[62%] [mask-image:linear-gradient(to_bottom,transparent,#000_30%)] wide:inset-y-0 wide:max-h-none";

type HeroLink = { href: string; label: string };

function HeroLinks({ shop, more, dark = false }: { shop: HeroLink; more: HeroLink; dark?: boolean }) {
  return (
    <div className="mt-6 flex flex-col items-center gap-4 wide:items-start lg:mt-8 lg:wide:flex-row lg:wide:items-center lg:wide:gap-6">
      <Link
        href={shop.href}
        className={cn(
          "type-link inline-flex w-full max-w-sm items-center justify-center gap-2 rounded-full px-8 py-3.5 transition-colors active:scale-[0.97] wide:w-auto",
          dark ? "bg-white text-zinc-900 hover:bg-zinc-200" : "bg-zinc-900 text-white hover:bg-zinc-700",
        )}
      >
        {shop.label} <ArrowUpRight className="h-4 w-4" />
      </Link>
      <Link
        href={more.href}
        className={cn("type-link underline underline-offset-4", dark ? "text-zinc-200 hover:text-white" : "text-zinc-700 hover:text-zinc-950")}
      >
        {more.label}
      </Link>
    </div>
  );
}

function PhoneHero() {
  return (
    <section className={cn(BAND, "bg-[#050100] text-white")}>
      <div className={cn(PHOTO, "h-[62%] wide:h-full wide:right-[18%] 2xl:wide:right-[26%] wide:[mask-image:linear-gradient(to_left,transparent,#000_25%)]")}>
        <Image
          src="/home/hero/phones-wide.webp"
          alt="Orange iPhone Pro held in a hand"
          fill
          sizes="100vw"
          className="object-cover object-[50%_20%]"
          priority
        />
      </div>
      <div className={INNER}>
        <div className="w-full wide:ml-auto wide:w-[37%]">
          <h2 className={TITLE}>Phones</h2>
          <p className="mt-3 text-base text-zinc-300 lg:text-lg">Premium phones. Best prices in Sri Lanka</p>
          <HeroLinks
            dark
            shop={{ href: "/categories/phones", label: "Shop phones" }}
            more={{ href: "/iphone-price-sri-lanka", label: "See iPhone prices" }}
          />
        </div>
      </div>
    </section>
  );
}

function DroneHero() {
  return (
    <section className={cn(BAND, "bg-[#eeecee] text-zinc-900")}>
      <div className={cn(PHOTO, "w-full aspect-[6/5] bottom-[12%] [mask-image:linear-gradient(to_bottom,transparent,#000_30%,#000_75%,transparent)] wide:w-auto wide:aspect-auto wide:left-[32%] wide:right-[-12%] wide:h-[112%] wide:[mask-image:linear-gradient(to_right,transparent,#000_20%)]")}>
        <Image
          src="/home/hero/drones-wide.webp"
          alt="DJI drone in flight"
          fill
          sizes="100vw"
          className="object-cover object-[25%_60%] wide:object-[40%_30%]"
        />
      </div>
      <div className={INNER}>
        <div className="w-full wide:w-[37%]">
          <div className="flex items-center justify-center gap-3 wide:justify-start">
            <Image src="/home/hero/dji-logo.png" alt="DJI" width={112} height={44} className="h-8 w-16 object-contain lg:h-11 lg:w-24" />
            <h2 className={TITLE}>Drones</h2>
          </div>
          <p className="mt-3 text-base text-zinc-700 lg:text-lg">Capture Sri Lanka from the sky</p>
          <HeroLinks
            shop={{ href: "/categories/drones", label: "Shop drones" }}
            more={{ href: "/contact", label: "Contact us" }}
          />
        </div>
      </div>
    </section>
  );
}

/** The Phones and Drones headers on the home page, one screen each. */
export function HomeHero() {
  return (
    <>
      <PhoneHero />
      <DroneHero />
    </>
  );
}
