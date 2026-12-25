import { getLoyaltySettings, listReferralsForAdmin } from "@icrowd/database/queries";
import { ReferralSettingsForm } from "./ReferralSettingsForm";

export const dynamic = "force-dynamic";

const STATUS: Record<string, { label: string; cls: string }> = {
  pending: { label: "Waiting for first order", cls: "bg-gray-100 text-gray-700" },
  rewarded: { label: "Rewarded", cls: "bg-emerald-50 text-emerald-700" },
  not_qualified: { label: "Didn't qualify", cls: "bg-amber-50 text-amber-700" },
  reversed: { label: "Reversed (refund)", cls: "bg-rose-50 text-rose-700" },
};

export default async function AdminReferralsPage() {
  const [settings, rows] = await Promise.all([getLoyaltySettings(), listReferralsForAdmin()]);
  const rewarded = rows.filter((r) => r.status === "rewarded");
  const pointsPaid = rewarded.reduce((s, r) => s + r.inviterPoints + r.friendPoints, 0);

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Referrals</h1>
        <p className="text-sm text-gray-500 mt-1">
          Customers share a personal link. When the invited friend&apos;s first order after signing up is delivered,
          both get Crowd points. Refunding that order takes the points back.
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          ["Friends joined", rows.length],
          ["Waiting for first order", rows.filter((r) => r.status === "pending").length],
          ["Rewarded", rewarded.length],
          ["Points paid out", pointsPaid.toLocaleString()],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border border-gray-200 bg-white p-4">
            <p className="text-xs text-gray-500">{label}</p>
            <p className="mt-1 text-2xl font-bold text-gray-900">{value}</p>
          </div>
        ))}
      </div>

      <ReferralSettingsForm
        initial={{
          referralEnabled: settings.referralEnabled,
          referralInviterPoints: settings.referralInviterPoints,
          referralFriendPoints: settings.referralFriendPoints,
          referralMinOrder: Number(settings.referralMinOrder),
        }}
      />

      <div className="rounded-xl border border-gray-200 bg-white">
        <div className="border-b border-gray-100 px-5 py-4">
          <h2 className="font-semibold text-gray-900">Recent referrals</h2>
        </div>
        {rows.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-gray-500">No referrals yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="card-table w-full text-sm">
              <thead className="bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Inviter</th>
                  <th className="px-5 py-3 font-medium">Friend</th>
                  <th className="px-5 py-3 font-medium">Joined</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium text-right">Points (inviter / friend)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {rows.map((r) => {
                  const s = STATUS[r.status] ?? STATUS.pending;
                  return (
                    <tr key={r.id}>
                      <td className="px-5 py-3">
                        <p className="font-medium text-gray-900">{r.inviterName || "—"}</p>
                        <p className="text-xs text-gray-500">{r.inviterEmail}</p>
                      </td>
                      <td data-label="Friend" className="px-5 py-3">
                        <p className="font-medium text-gray-900">{r.friendName || "—"}</p>
                        <p className="text-xs text-gray-500">{r.friendEmail}</p>
                      </td>
                      <td data-label="Joined" className="px-5 py-3 text-gray-600">
                        {new Date(r.createdAt).toLocaleDateString("en-LK", { day: "numeric", month: "short", year: "numeric" })}
                      </td>
                      <td data-label="Status" className="px-5 py-3">
                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${s.cls}`}>{s.label}</span>
                      </td>
                      <td data-label="Points (inviter / friend)" className="px-5 py-3 text-right font-medium text-gray-900">
                        {r.status === "rewarded" || r.status === "reversed" ? `${r.inviterPoints} / ${r.friendPoints}` : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
