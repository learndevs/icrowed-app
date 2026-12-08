// Self-check: npx tsx apps/web/src/lib/referrals.check.ts
import assert from "node:assert/strict";
import { REFERRAL_CODE_RE, friendLabel, parseReferralSettings } from "./referrals";

assert.equal(friendLabel("Kasun Perera", "k@x.com"), "Kasun P.");
assert.equal(friendLabel("  Nimal  ", "n@x.com"), "Nimal");
assert.equal(friendLabel(null, "kasun@gmail.com"), "ka•••@gmail.com");

assert.deepEqual(
  parseReferralSettings({ referralEnabled: 1, referralInviterPoints: "750", referralFriendPoints: 250, referralMinOrder: "10000" }),
  { referralEnabled: true, referralInviterPoints: 750, referralFriendPoints: 250, referralMinOrder: "10000" },
);
assert.throws(() => parseReferralSettings({ referralInviterPoints: -1, referralFriendPoints: 1, referralMinOrder: 0 }), /inviter/);
assert.throws(() => parseReferralSettings({ referralInviterPoints: 1, referralFriendPoints: 1.5, referralMinOrder: 0 }), /friend/);

assert.ok(REFERRAL_CODE_RE.test("SANDU7K2"));
assert.ok(!REFERRAL_CODE_RE.test("ab<script>"));

console.log("referrals ok");
