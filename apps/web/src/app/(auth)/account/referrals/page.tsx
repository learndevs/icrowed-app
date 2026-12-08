import { redirect } from "next/navigation";
import { Gift, Link2, ShoppingBag, Truck, UserPlus } from "lucide-react";
import { getReferralSummary } from "@icrowd/database/queries";
import { getSessionUser } from "@/lib/session";
import { AccountPageHeader } from "@/components/account/AccountPageHeader";
import { ReferralShare } from "@/components/account/ReferralShare";
import { LOYALTY_POINTS } from "@/lib/loyalty-brand";
import { absoluteUrl } from "@/lib/seo";
import { friendLabel } from "@/lib/referrals";
import { formatPrice } from "@/lib/utils";

export const dynamic = "force-dynamic";

const STATUS: Record<string, { label: string; chip: string }> = {
  pending: { label: "Waiting for first order", chip: "acct-chip-neutral" },
  rewarded: { label: "Rewarded", chip: "acct-chip-blue" },
  not_qualified: { label: "First order didn't qualify", chip: "acct-chip-outline" },
  reversed: { label: "Order refunded", chip: "acct-chip-outline" },
};

export default async function AccountReferralsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/account/referrals");

  const { settings, code, friends } = await getReferralSummary(user.id);
  const inviter = settings.referralInviterPoints;
  const friend = settings.referralFriendPoints;
  const minOrder = formatPrice(Number(settings.referralMinOrder));
  const link = absoluteUrl(`/?ref=${code}`);
  const earned = friends.filter((f) => f.status === "rewarded").reduce((s, f) => s + f.inviterPoints, 0);

  if (!settings.referralEnabled) {
    return (
      <div>
        <AccountPageHeader eyebrow="Referrals" title="Invite friends" icon={Gift} />
        <div className="acct-glass p-8 text-center text-sm text-neutral-500">
          The referral programme isn&apos;t running right now. Check back soon.
        </div>
      </div>
    );
  }

  const steps = [
    { icon: Link2, title: "Share your link", text: "Copy your personal link or send it straight to a friend on WhatsApp." },
    { icon: UserPlus, title: "Your friend signs up", text: "They open your link and create a new account, with email or Google." },
    { icon: ShoppingBag, title: "They place their first order", text: `Their first order must be ${minOrder} or more (items total, before delivery).` },
    { icon: Truck, title: "You both get points", text: `When that order is delivered, your friend gets ${friend} and you get ${inviter} ${LOYALTY_POINTS}.` },
  ];

  return (
    <div className="space-y-6">
      <AccountPageHeader
        eyebrow="Referrals"
        title={`Give ${friend}, get ${inviter}`}
        subtitle={`Invite friends to iCrowd and you both earn ${LOYALTY_POINTS}.`}
        icon={Gift}
      />

      {/* Link */}
      <section className="acct-glass acct-glass-pearl relative overflow-hidden p-6 sm:p-8 acct-rise">
        <div className="relative z-10 grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--brand-600)]">Your invite link</p>
            <p className="mt-1 text-sm text-neutral-600">
              Your code: <span className="font-mono font-bold text-neutral-900">{code}</span>
            </p>
            <div className="mt-4 max-w-xl">
              <ReferralShare
                link={link}
                message={`Join me on iCrowd! Sign up with my link and get ${friend} ${LOYALTY_POINTS} on your first order.`}
              />
            </div>
          </div>
          <dl className="grid grid-cols-3 gap-3 lg:w-[340px]">
            {[
              ["Joined", friends.length],
              ["Rewarded", friends.filter((f) => f.status === "rewarded").length],
              ["Points earned", earned.toLocaleString()],
            ].map(([label, value]) => (
              <div key={label} className="rounded-2xl bg-white/70 p-3 text-center">
                <dt className="text-[11px] font-semibold text-neutral-500">{label}</dt>
                <dd className="mt-1 text-xl font-black text-neutral-900">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Steps */}
      <section className="acct-glass p-6 sm:p-8 acct-rise" style={{ animationDelay: "80ms" }}>
        <h2 className="text-lg font-black text-neutral-900">How it works</h2>
        <ol className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {steps.map(({ icon: Icon, title, text }, i) => (
            <li key={title} className="relative rounded-2xl border border-sky-100 bg-white/70 p-5">
              <span className="absolute right-4 top-4 text-3xl font-black text-sky-100">{i + 1}</span>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0c4a6e]">
                <Icon className="h-5 w-5 text-sky-200" />
              </span>
              <p className="mt-4 font-bold text-neutral-900">{title}</p>
              <p className="mt-1 text-sm text-neutral-500">{text}</p>
            </li>
          ))}
        </ol>
        <ul className="mt-6 space-y-1.5 border-t border-sky-100 pt-5 text-xs text-neutral-500">
          <li>• Only your friend&apos;s <strong>first order after signing up</strong> counts. Later orders don&apos;t.</li>
          <li>• Your friend must be a new customer, with no orders before using your link.</li>
          <li>• Points are added when the order is <strong>delivered</strong>, and removed again if it is refunded or cancelled.</li>
          <li>• You can&apos;t use your own link. Use your points at checkout like any other {LOYALTY_POINTS}.</li>
        </ul>
      </section>

      {/* Friends */}
      <section className="acct-glass p-6 sm:p-8 acct-rise" style={{ animationDelay: "160ms" }}>
        <h2 className="text-lg font-black text-neutral-900">Your friends</h2>
        {friends.length === 0 ? (
          <p className="py-8 text-center text-sm text-neutral-500">
            No friends have joined yet. Share your link to get started.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-black/5">
            {friends.map((f) => {
              const s = STATUS[f.status] ?? STATUS.pending;
              return (
                <li key={f.id} className="flex items-center gap-3 py-3 text-sm">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sky-50 font-bold text-[var(--brand-600)]">
                    {friendLabel(f.name, f.email).charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-neutral-900">{friendLabel(f.name, f.email)}</p>
                    <p className="text-[11px] text-neutral-400">
                      Joined {new Date(f.createdAt).toLocaleDateString("en-LK", { day: "numeric", month: "short", year: "numeric" })}
                    </p>
                  </div>
                  <span className={`acct-chip ${s.chip}`}>{s.label}</span>
                  {f.status === "rewarded" && <span className="w-16 text-right font-black text-neutral-900">+{f.inviterPoints}</span>}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
