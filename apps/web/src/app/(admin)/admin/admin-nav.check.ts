// Self-check: npx tsx "apps/web/src/app/(admin)/admin/admin-nav.check.ts"
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PAGE_LABELS, searchAdmin, SETTINGS_TABS } from "./admin-nav";

const first = (text: string) => searchAdmin(text)[0]?.href;
assert.equal(first("bank account"), "/admin/settings?tab=bank");
assert.equal(first("FREE  shipping"), "/admin/settings?tab=shipping");
assert.equal(first("orders"), "/admin/orders"); // the name beats pages that only mention it
assert.equal(first("favicon"), "/admin/settings?tab=store");
assert.equal(first("pos"), "/admin/inventory/pos");
assert.deepEqual(searchAdmin("   "), []);
assert.deepEqual(searchAdmin("zzz"), []);
// Every searchable page exists, and every settings tab is shown by the settings page.
for (const href of PAGE_LABELS.keys()) assert.ok(existsSync(join(__dirname, href.replace(/^\/admin/, ""), "page.tsx")), href);
const settings = readFileSync(join(__dirname, "settings/page.tsx"), "utf8");
for (const t of SETTINGS_TABS) assert.ok(settings.includes(`active === "${t.key}"`), t.key);
console.log("admin-nav ok");
