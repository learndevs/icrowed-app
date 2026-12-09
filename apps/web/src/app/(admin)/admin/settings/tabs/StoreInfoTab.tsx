"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Switch } from "@/components/ui/Switch";
import { FormField } from "@/components/ui/FormField";
import { SPIN_PRIZES, spinOddsOrDefault } from "@/lib/spin-game";

type Initial = {
  storeName: string;
  storeEmail: string | null;
  supportPhone: string | null;
  currency: string;
  addressLine1: string | null;
  addressLine2: string | null;
  city: string | null;
  country: string | null;
  logoUrl: string | null;
  faviconUrl: string | null;
  socialLinks: unknown;
  christmasEffect: boolean;
  whatsappEnabled: boolean;
  whatsappNumber: string | null;
  spinGameEnabled: boolean;
  brandMarqueeEnabled: boolean;
  spinHideAfterPlay: boolean;
  spinOdds?: unknown;
};

export function StoreInfoTab({ initial }: { initial: Initial }) {
  const [form, setForm] = useState({
    storeName: initial.storeName ?? "iCrowd",
    storeEmail: initial.storeEmail ?? "",
    supportPhone: initial.supportPhone ?? "",
    currency: initial.currency ?? "LKR",
    addressLine1: initial.addressLine1 ?? "",
    addressLine2: initial.addressLine2 ?? "",
    city: initial.city ?? "",
    country: initial.country ?? "Sri Lanka",
    logoUrl: initial.logoUrl ?? "",
    faviconUrl: initial.faviconUrl ?? "",
  });
  const social = (initial.socialLinks ?? {}) as Record<string, string>;
  const [socials, setSocials] = useState({
    facebook: social.facebook ?? "",
    instagram: social.instagram ?? "",
    twitter: social.twitter ?? "",
    tiktok: social.tiktok ?? "",
    youtube: social.youtube ?? "",
  });
  const [christmas, setChristmas] = useState(Boolean(initial.christmasEffect));
  const [waOn, setWaOn] = useState(Boolean(initial.whatsappEnabled));
  const [waNumber, setWaNumber] = useState(initial.whatsappNumber ?? "");
  const [spinOn, setSpinOn] = useState(Boolean(initial.spinGameEnabled));
  const [brandLine, setBrandLine] = useState(Boolean(initial.brandMarqueeEnabled));
  const [spinHide, setSpinHide] = useState(initial.spinHideAfterPlay ?? true);
  const [spinOdds, setSpinOdds] = useState(() => spinOddsOrDefault(initial.spinOdds));
  const oddsTotal = SPIN_PRIZES.reduce((s, p) => s + (Number(spinOdds[p.key]) || 0), 0);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  function update<K extends keyof typeof form>(k: K, v: (typeof form)[K]) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function save() {
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          socialLinks: socials,
          christmasEffect: christmas,
          whatsappEnabled: waOn,
          whatsappNumber: waNumber,
          spinGameEnabled: spinOn,
          brandMarqueeEnabled: brandLine,
          spinHideAfterPlay: spinHide,
          spinOdds,
        }),
      });
      if (!res.ok) throw new Error((await res.json())?.error ?? "Failed");
      setMsg("Saved.");
    } catch (e: unknown) {
      setMsg(e instanceof Error ? e.message : "Failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardContent className="space-y-4 pt-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField label="Store name" required>
            <Input
              value={form.storeName}
              onChange={(e) => update("storeName", e.target.value)}
            />
          </FormField>
          <FormField label="Currency">
            <Input
              value={form.currency}
              onChange={(e) => update("currency", e.target.value)}
              maxLength={8}
            />
          </FormField>
          <FormField label="Contact email">
            <Input
              type="email"
              value={form.storeEmail}
              onChange={(e) => update("storeEmail", e.target.value)}
            />
          </FormField>
          <FormField label="Support phone">
            <Input
              value={form.supportPhone}
              onChange={(e) => update("supportPhone", e.target.value)}
            />
          </FormField>
        </div>

        <div className="pt-4 border-t border-[var(--border)] space-y-3">
          <h3 className="font-semibold text-sm">Address</h3>
          <FormField label="Address line 1">
            <Input
              value={form.addressLine1}
              onChange={(e) => update("addressLine1", e.target.value)}
            />
          </FormField>
          <FormField label="Address line 2">
            <Input
              value={form.addressLine2}
              onChange={(e) => update("addressLine2", e.target.value)}
            />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="City">
              <Input
                value={form.city}
                onChange={(e) => update("city", e.target.value)}
              />
            </FormField>
            <FormField label="Country">
              <Input
                value={form.country}
                onChange={(e) => update("country", e.target.value)}
              />
            </FormField>
          </div>
        </div>

        <div className="pt-4 border-t border-[var(--border)] space-y-3">
          <h3 className="font-semibold text-sm">Branding</h3>
          <FormField label="Logo URL" hint="https://…">
            <Input
              value={form.logoUrl}
              onChange={(e) => update("logoUrl", e.target.value)}
            />
          </FormField>
          <FormField
            label="Favicon URL"
            hint="Browser / Search icon — default is /icrowd-favicon.png"
          >
            <Input
              value={form.faviconUrl}
              onChange={(e) => update("faviconUrl", e.target.value)}
              placeholder="/icrowd-favicon.png"
            />
          </FormField>
        </div>

        <div className="pt-4 border-t border-[var(--border)] space-y-3">
          <h3 className="font-semibold text-sm">Social links</h3>
          {(["facebook", "instagram", "twitter", "tiktok", "youtube"] as const).map(
            (k) => (
              <FormField key={k} label={k.charAt(0).toUpperCase() + k.slice(1)}>
                <Input
                  value={socials[k]}
                  onChange={(e) =>
                    setSocials((s) => ({ ...s, [k]: e.target.value }))
                  }
                />
              </FormField>
            )
          )}
        </div>

        <div className="pt-4 border-t border-[var(--border)]">
          <Switch
            checked={christmas}
            onChange={setChristmas}
            label="Christmas snow effect"
            description="Shows falling snow on the storefront. Changes appear within about a minute."
          />
        </div>

        <div className="pt-4 border-t border-[var(--border)] space-y-3">
          <Switch
            checked={waOn}
            onChange={setWaOn}
            label="WhatsApp chat button"
            description="Floating button on every store page. Opens WhatsApp with the page the customer is viewing."
          />
          <FormField label="WhatsApp number" hint="e.g. 077 123 4567 or +94 77 123 4567">
            <Input value={waNumber} onChange={(e) => setWaNumber(e.target.value)} placeholder="077 123 4567" />
          </FormField>
        </div>

        <div className="pt-4 border-t border-[var(--border)]">
          <Switch
            checked={spinOn}
            onChange={setSpinOn}
            label="Spin & Win game"
            description="Logged-in customers spin once a month for points, a free delivery coupon, or nothing. Set the chances below."
          />
          {spinOn && (
            <div className="mt-3 pl-4 border-l-2 border-[var(--border)]">
              <Switch
                checked={spinHide}
                onChange={setSpinHide}
                label="Hide the button after the customer has spun"
                description="Off: the button stays, and opening it shows their prize and coupon code again until next month."
              />
              <div className="mt-4">
                <p className="text-sm font-medium">Chance of each result</p>
                <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {SPIN_PRIZES.map((p) => (
                    <FormField key={p.key} label={p.label}>
                      <div className="relative">
                        <Input
                          type="number"
                          min={0}
                          max={100}
                          step={1}
                          value={spinOdds[p.key]}
                          onChange={(e) => setSpinOdds((o) => ({ ...o, [p.key]: e.target.value === "" ? 0 : Number(e.target.value) }))}
                          className="pr-8"
                        />
                        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-[var(--muted-foreground)]">%</span>
                      </div>
                    </FormField>
                  ))}
                </div>
                <p className={oddsTotal === 100 ? "mt-2 text-xs text-[var(--muted-foreground)]" : "mt-2 text-xs font-semibold text-red-600"}>
                  Total: {oddsTotal}% {oddsTotal === 100 ? "✓" : "(must be exactly 100%)"}
                  {spinOdds.p500 > 0 && ` · 500 points ≈ 1 in ${Math.round(100 / spinOdds.p500)} spins`}
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="pt-4 border-t border-[var(--border)]">
          <Switch
            checked={brandLine}
            onChange={setBrandLine}
            label="Brand line on the home page"
            description="A scrolling line of your active brand names under the hero. Each name opens that brand's products."
          />
        </div>

        <div className="flex items-center gap-3 pt-4 border-t border-[var(--border)]">
          <Button onClick={save} loading={saving}>
            Save store info
          </Button>
          {msg && <span className="text-xs text-[var(--muted)]">{msg}</span>}
        </div>
      </CardContent>
    </Card>
  );
}
