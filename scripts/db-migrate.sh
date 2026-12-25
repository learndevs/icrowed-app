#!/usr/bin/env bash
# Apply every hand-written SQL migration in order. Safe to re-run: each file uses IF NOT EXISTS / ON CONFLICT.
# Usage (from repo root):  bash scripts/db-migrate.sh
# DATABASE_URL is read from the environment, else from apps/web/.env, else apps/web/.env.local.
set -euo pipefail
cd "$(dirname "$0")/.."

if [[ -z "${DATABASE_URL:-}" ]]; then
  for f in apps/web/.env apps/web/.env.local; do
    [[ -f "$f" ]] && DATABASE_URL="$(grep -E '^DATABASE_URL=' "$f" | tail -1 | cut -d= -f2- | tr -d "\"'")" && break
  done
fi
: "${DATABASE_URL:?DATABASE_URL not set and not found in apps/web/.env}"

export PGOPTIONS="-c client_min_messages=warning"  # hide "already exists, skipping" notices
PSQL="$(command -v psql || echo /usr/pgsql-17/bin/psql)"
q() { "$PSQL" "$DATABASE_URL" -v ON_ERROR_STOP=1 -Atqc "$1"; }
run() { echo "==> $1"; "$PSQL" "$DATABASE_URL" -v ON_ERROR_STOP=1 -q -f "$1"; }

DB=packages/database

# 0000 is the initial full schema: only for a brand-new empty database.
if [[ -z "$(q "select 1 from information_schema.tables where table_name='store_settings'")" ]]; then
  run "$DB/drizzle/0000_tense_ikaris.sql"
fi

run "$DB/drizzle/0001_offer_instagram_url.sql"
run "$DB/drizzle/0002_seo_locations_brand_desc.sql"
run "$DB/sql/20260201_order_flow.sql"
run "$DB/sql/20260502_payment_methods.sql"

for f in "$DB"/migrations/0*.sql; do
  # 0008 re-sorts every product's variants alphabetically; re-running it would wipe admin-set order.
  if [[ "$f" == *0008_product_variant_sort_order.sql ]] && \
     [[ -n "$(q "select 1 from information_schema.columns where table_name='product_variants' and column_name='sort_order'")" ]]; then
    echo "--- skip $f (already applied)"
    continue
  fi
  run "$f"
done

run "$DB/drizzle/0003_christmas_effect.sql"
run "$DB/drizzle/0004_hero_slides.sql"
run "$DB/drizzle/0005_hero_bg_color.sql"
run "$DB/drizzle/0006_hero_slide_colors.sql"
run "$DB/drizzle/0007_whatsapp_spin_game.sql"
run "$DB/drizzle/0008_spin_hide_after_play.sql"
run "$DB/drizzle/0009_store_gallery.sql"
run "$DB/drizzle/0010_brand_marquee.sql"
run "$DB/drizzle/0011_referrals.sql"
run "$DB/drizzle/0012_price_pages.sql"
run "$DB/drizzle/0013_price_guides_home.sql"
run "$DB/drizzle/0014_spin_odds.sql"
run "$DB/drizzle/0015_two_factor.sql"
run "$DB/drizzle/0016_pos_sync.sql"
run "$DB/drizzle/0017_store_counts.sql"
run "$DB/drizzle/0018_free_delivery_bank_payment.sql"

echo "All migrations applied."
