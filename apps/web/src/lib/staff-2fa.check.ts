// Self-check: npx tsx apps/web/src/lib/staff-2fa.check.ts
import assert from "node:assert/strict";
import { isStaffCodeSignIn, isStaffRole, staff2faRequired, staffSessionAllowed, staffSessionExpired } from "./staff-2fa";

assert.ok(staffSessionAllowed("/sign-in/email"));
assert.ok(staffSessionAllowed("/two-factor/verify-totp"));
assert.ok(staffSessionAllowed("/two-factor/verify-backup-code"));
// Ways round the code must be refused.
for (const p of ["/callback/:id", "/callback/google", "/verify-email", "/sign-in/social", "/two-factor/enable", "", null, undefined]) {
  assert.equal(staffSessionAllowed(p), false, String(p));
}
assert.ok(isStaffCodeSignIn("/two-factor/verify-totp"));
assert.equal(isStaffCodeSignIn("/sign-in/email"), false);
assert.ok(isStaffRole("admin") && isStaffRole("operator"));
assert.equal(isStaffRole("customer"), false);

assert.equal(staff2faRequired("development"), false);
for (const e of ["production", "test", ""]) assert.ok(staff2faRequired(e), e);

const now = new Date("2026-12-10T00:00:00Z");
assert.equal(staffSessionExpired(new Date("2026-12-09T13:00:00Z"), now), false); // 11h ago
assert.equal(staffSessionExpired(new Date("2026-12-09T11:59:00Z"), now), true); // 12h01 ago
console.log("staff-2fa ok");
