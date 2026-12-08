"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Switch } from "@/components/ui/Switch";
import { FormField } from "@/components/ui/FormField";

type Settings = {
  referralEnabled: boolean;
  referralInviterPoints: number;
  referralFriendPoints: number;
  referralMinOrder: number;
};

export function ReferralSettingsForm({ initial }: { initial: Settings }) {
  const [s, setS] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setS((p) => ({ ...p, [k]: v }));
  const num = (v: string) => (v === "" ? 0 : Number(v));

  async function save() {
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/referrals", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(s),
      });
      if (!res.ok) throw new Error((await res.json())?.error ?? "Failed to save");
      setMsg("Saved.");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardContent className="space-y-5 pt-6">
        <h2 className="font-semibold text-gray-900">Configuration</h2>
        <Switch
          checked={s.referralEnabled}
          onChange={(v) => set("referralEnabled", v)}
          label="Referral programme"
          description="On: customers see a Referrals tab in their account with their invite link."
        />
        <div className="grid gap-4 sm:grid-cols-3">
          <FormField label="Points for the inviter" hint="Customer who shared the link.">
            <Input type="number" min={0} step={1} value={s.referralInviterPoints}
              onChange={(e) => set("referralInviterPoints", num(e.target.value))} />
          </FormField>
          <FormField label="Points for the friend" hint="New customer who signed up.">
            <Input type="number" min={0} step={1} value={s.referralFriendPoints}
              onChange={(e) => set("referralFriendPoints", num(e.target.value))} />
          </FormField>
          <FormField label="Minimum first order (LKR)" hint="Items total, before delivery.">
            <Input type="number" min={0} step={1} value={s.referralMinOrder}
              onChange={(e) => set("referralMinOrder", num(e.target.value))} />
          </FormField>
        </div>
        <p className="text-xs text-gray-500">
          Points are paid when the friend&apos;s <strong>first order after signing up</strong> is marked delivered and its
          items total is at least LKR {s.referralMinOrder.toLocaleString()}. Later orders never count. Changes apply to
          orders delivered from now on.
        </p>
        <div className="flex items-center gap-3 border-t border-gray-100 pt-4">
          <Button onClick={save} loading={saving}>Save referral settings</Button>
          {msg && <span className="text-xs text-gray-500">{msg}</span>}
        </div>
      </CardContent>
    </Card>
  );
}
