# iCrowd server runbook

Commands to deploy and look after the production server (AlmaLinux VPS, app at `/var/www/icrowed-app`, run by PM2 behind nginx).

Connecting the POS, store counts and sync problems: [POS_INTEGRATION.md](POS_INTEGRATION.md).

Run everything as `root` over SSH unless noted. Commands assume you are in the repo folder:

```bash
ssh root@YOUR_SERVER_IP
cd /var/www/icrowed-app
```

---

## 1. Deploy a new version

Do these in order. **Run the migrations before the rebuild.** If the new code goes live first, any page that reads a missing column will error.

### 1.1 Check there is free disk space

```bash
df -h /
```

You need at least 3GB free for the backup and the build. If `Use%` is above 85%, do [section 4](#4-free-disk-space) first. A full disk crashed the site before.

### 1.2 Get the new code

```bash
git fetch origin
git checkout <branch>          # e.g. main
git pull origin <branch>
```

### 1.3 Back up the database

```bash
mkdir -p /root/backups
DATABASE_URL="$(grep -E '^DATABASE_URL=' apps/web/.env | cut -d= -f2- | tr -d "\"'")"
pg_dump "$DATABASE_URL" -Fc -f /root/backups/icrowd-$(date +%F-%H%M).dump
ls -lh /root/backups | tail -3
```

If `pg_dump` is not found, use `/usr/pgsql-17/bin/pg_dump`.

### 1.4 Run the database migrations

```bash
bash scripts/db-migrate.sh
```

- It reads `DATABASE_URL` from `apps/web/.env`.
- It runs every migration in the right order, and it is safe to run again. Steps that are already applied are skipped.
- It must end with `All migrations applied.` If it stops with an error, do **not** continue. Fix the error, or restore the backup ([section 3](#3-roll-back)).

### 1.5 Rebuild and restart the app

```bash
bash scripts/rebuild-and-restart.sh
```

This runs `npm ci`, builds Next.js with a 1GB memory cap, and restarts PM2. It takes a few minutes.

### 1.6 Check it works

```bash
pm2 status                          # app should be "online", restarts not climbing
curl -I http://127.0.0.1:3000       # expect HTTP 200
pm2 logs --lines 50 --nostream      # look for errors
```

Then open the site in a browser:

- The home page shows the new carousel.
- Admin → Marketing → **Home Carousel** lists the 3 test slides.
- Admin → Settings → Store info has the **Christmas snow effect** switch.
- `/account` loads (it uses the loyalty columns from migration 0012).

---

## 2. Migrations reference

`scripts/db-migrate.sh` runs these in this order. Run one by hand only if you need to:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f <file>
```

| Order | File (under `packages/database/`) | What it does |
|---|---|---|
| — | `drizzle/0000_tense_ikaris.sql` | Full initial schema. **Only for a brand-new empty database.** The script runs it only when `store_settings` does not exist. |
| 1 | `drizzle/0001_offer_instagram_url.sql` | Instagram link on offers |
| 2 | `drizzle/0002_seo_locations_brand_desc.sql` | Brand descriptions and store locations table |
| 3 | `sql/20260201_order_flow.sql` | Bank-transfer fields on orders and the shipping rates table |
| 4 | `sql/20260502_payment_methods.sql` | Adds the PayHere and cash-on-delivery payment methods |
| 5 | `migrations/0001_category_highlight.sql` | Category highlight flag |
| 6 | `migrations/0002_reviewer_name.sql` | Reviewer name on reviews |
| 7 | `migrations/0003_delivery_types.sql` | Delivery types table |
| 8 | `migrations/0004_bank_details.sql` | Bank details in store settings |
| 9 | `migrations/0005_contact_page.sql` | Contact page content in store settings |
| 10 | `migrations/0006_product_warranty.sql` | Product warranty field |
| 11 | `migrations/0007_site_reviews.sql` | Site reviews table |
| 12 | `migrations/0008_product_variant_sort_order.sql` | Variant sort order. **Run once only.** Running it again resets every product's variants to A–Z order, so the script skips it if the column exists. |
| 13 | `migrations/0009_notification_preferences.sql` | Notification preferences |
| 14 | `migrations/0010_blog_posts.sql` | Blog posts table |
| 15 | `migrations/0011_better_auth_and_loyalty.sql` | Login sessions and the loyalty tables |
| 16 | `migrations/0012_loyalty_fixed_points.sql` | Loyalty `earn_type` and `fixed_points`. Without it, the loyalty and account pages fail with `Failed query: select ... from "loyalty_settings"`. |
| 17 | `drizzle/0003_christmas_effect.sql` | Christmas snow switch in store settings |
| 18 | `drizzle/0004_hero_slides.sql` | Home carousel table and 3 test slides (phones, drones, earbuds). Slides are added only if the table is empty. |
| 19 | `drizzle/0005_hero_bg_color.sql` | Background colour of the band around the carousel (default white) |
| 20 | `drizzle/0006_hero_slide_colors.sql` | Optional tagline, title and button colours per slide. Empty means automatic. |
| 21 | `drizzle/0007_whatsapp_spin_game.sql` | WhatsApp button and Spin & Win switches, plus the `spin_plays` table (one spin per customer per month). Both features start off. |
| 22 | `drizzle/0008_spin_hide_after_play.sql` | Admin option to hide or keep the Spin & Win button after the customer's monthly spin (default: hide). |
| 23 | `drizzle/0009_store_gallery.sql` | Home page shop photo gallery: `gallery_images` table and its on/off switch (starts off). |
| 24 | `drizzle/0010_brand_marquee.sql` | On/off switch for the scrolling brand line on the home page (starts off). |
| 25 | `drizzle/0011_referrals.sql` | Referral programme: settings on `loyalty_settings`, plus `referral_codes` and `referrals` tables. Starts off. |
| 26 | `drizzle/0012_price_pages.sql` | Configurable "price in Sri Lanka" pages (`price_pages` table) with 16 starter pages. Re-running never overwrites admin edits. |
| 27 | `drizzle/0013_price_guides_home.sql` | Home page "Price guides" section: card image, "Show on home" per page, and the section on/off switch. |
| 28 | `drizzle/0014_spin_odds.sql` | Spin & Win odds (no win / 200 pts / free delivery / 500 pts) set in Admin → Settings. Default 60/20/10/10. |
| 29 | `drizzle/0015_two_factor.sql` | Two-step verification (authenticator app) for admin/operator accounts. **Deploy the new code in the same step:** without the column, every login fails. |
| 30 | `drizzle/0016_pos_sync.sql` | Stock goes back when an order is cancelled or refunded, and the POS connection (Admin → Inventory → POS connection, off by default). **Run it before restarting:** checkout needs these tables. |
| 31 | `drizzle/0017_store_counts.sql` | Store count page (Admin → Inventory → Store count): scan stock in a store, the POS collects the count. |
| 32 | `drizzle/0018_free_delivery_bank_payment.sql` | "Free when the customer pays by bank transfer" per delivery type (Admin → Settings → Shipping, off by default). **Run it before restarting:** checkout reads this column. |

To check that the newest migrations are in:

```bash
psql "$DATABASE_URL" -c "\d loyalty_settings" | grep -E "earn_type|fixed_points"
psql "$DATABASE_URL" -c "\d store_settings"   | grep christmas_effect
psql "$DATABASE_URL" -c "select title, is_active from hero_slides order by sort_order"
```

**Adding a new migration later:** put an idempotent SQL file in `packages/database/drizzle/` (use `IF NOT EXISTS` and `ON CONFLICT DO NOTHING`), then add a `run` line for it at the end of `scripts/db-migrate.sh`.

---

## 3. Roll back

If the site breaks after a deploy:

```bash
# 1. Go back to the previous code and rebuild
git log --oneline -5
git checkout <previous-commit>
bash scripts/rebuild-and-restart.sh

# 2. Only if the database itself is damaged: restore the backup from step 1.3
DATABASE_URL="$(grep -E '^DATABASE_URL=' apps/web/.env | cut -d= -f2- | tr -d "\"'")"
pm2 stop all
pg_restore --clean --if-exists -d "$DATABASE_URL" /root/backups/<file>.dump
pm2 start all
```

The new migrations only **add** columns and tables. Old code ignores them, so rolling back the code is usually enough. Restoring the database loses any orders placed since the backup, so only do it if the data is actually broken.

---

## 4. Free disk space

The disk filled to 100% on 18 Nov 2026, which broke VS Code Remote and the app. To check and clean:

```bash
df -h /
du -xh / --max-depth=2 2>/dev/null | sort -rh | head -20
```

These are safe to clear:

```bash
pkill -f vscode-server; rm -rf /root/.vscode-server   # old VS Code server versions (was 4.4GB)
rm -rf /root/.npm/_cacache                             # npm download cache (was 2.8GB)
journalctl --vacuum-size=100M                          # system logs
dnf clean all                                          # package cache
: > /var/log/btmp                                      # failed-login log (was 200MB from SSH attacks)
rm -f /var/log/btmp-2026* /var/log/secure-2026*        # old rotated login logs
```

To keep only the newest VS Code server version instead of deleting them all:

```bash
ls -t /root/.vscode-server/cli/servers | tail -n +2 | xargs -I{} rm -rf /root/.vscode-server/cli/servers/{}
```

**Never delete:**

- `/var/www/icrowed-app/apps/web/public/uploads`, which holds product, blog, offer and carousel images uploaded in admin
- `/var/lib/pgsql`, which holds the database
- `/var/www/icrowed-app/node_modules`, which the running app needs

To stop it filling up again, rotate PM2 logs:

```bash
pm2 install pm2-logrotate
```

---

## 5. Health checks and logs

```bash
free -h                                              # memory (server has 1.7GB RAM + 4GB swap)
df -h /                                              # disk
pm2 status                                           # app status and restart count
pm2 logs --lines 100 --nostream                      # app logs
pm2 logs --lines 200 --nostream | grep -iE "ENOSPC|no space|error"
dmesg -T | grep -iE "out of memory|killed process"   # was the app killed for memory?
systemctl status postgresql-17 nginx
curl -I http://127.0.0.1:3000
```

To restart services:

```bash
pm2 restart all
systemctl restart postgresql-17
systemctl reload nginx
```

---

## 6. Security (SSH)

The server gets constant password-guessing attacks on SSH: over 100,000 failed logins from about 10 IPs were seen in Nov 2026.

```bash
lastb | awk '{print $3}' | sort | uniq -c | sort -rn | head   # top attacking IPs
last -i | head -20                                           # successful logins: check every IP is yours
cat /root/.ssh/authorized_keys                               # check for keys you don't recognise
```

Hardening steps, in order. **Keep a second SSH session open while you do them, or a mistake can lock you out.**

1. Create a non-root user, `deploy`, and log in with an SSH key (`ssh-copy-id deploy@SERVER`).
2. In `/etc/ssh/sshd_config`, set `PermitRootLogin no` and `PasswordAuthentication no`, then run `sshd -t && systemctl restart sshd`.
3. Install fail2ban:
   ```bash
   dnf install -y epel-release fail2ban && systemctl enable --now fail2ban
   fail2ban-client status sshd
   ```
4. Turn on automatic security updates:
   ```bash
   dnf install -y dnf-automatic && systemctl enable --now dnf-automatic.timer
   ```
5. Check that only ports 22, 80 and 443 are public:
   ```bash
   ss -tlnp
   ```
   Postgres (5432) and the app (3000) should listen on `127.0.0.1` only.

If you see a login you don't recognise, rotate every secret in `apps/web/.env`:

- the database password
- `BETTER_AUTH_SECRET`
- the Stripe keys and webhook secret
- the Google OAuth secret
- the Resend key

## Admin two-step verification (authenticator app)

Every admin/operator account must set up an authenticator app (`/admin/two-factor-setup`) before the admin opens. Sign-in is password → 6-digit code; admin access lasts 12 hours, then both are needed again. Google sign-in is refused for staff accounts.

Local development (`npm run dev`) skips the code: the password is enough. Never run the dev server on the VPS.

**A staff member lost their phone and their backup codes.** Reset their 2FA on the server; at the next sign-in they set it up again:

```bash
psql "$DATABASE_URL" <<'SQL'
DELETE FROM auth_two_factors WHERE user_id = (SELECT id FROM profiles WHERE email = 'staff@example.com');
UPDATE profiles SET two_factor_enabled = false WHERE email = 'staff@example.com';
DELETE FROM auth_sessions WHERE user_id = (SELECT id FROM profiles WHERE email = 'staff@example.com');
SQL
```

Only do this after confirming who is asking (phone call / in person): it turns the account back into password-only until they set it up again.
