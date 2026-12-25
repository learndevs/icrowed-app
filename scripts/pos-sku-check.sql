-- Before connecting the POS (docs/POS_INTEGRATION.md): which items still need a SKU, and today's web prices as a file.
-- Changes nothing. Run: psql "$DATABASE_URL" -f scripts/pos-sku-check.sql
CREATE TEMP VIEW sellable AS
SELECT p.name || coalesce(' / ' || v.name, '') AS item,
       upper(trim(CASE WHEN v.id IS NULL THEN p.sku ELSE v.sku END)) AS code,
       coalesce(v.price, p.price) AS price, p.compare_price AS old_price
FROM products p LEFT JOIN product_variants v ON v.product_id = p.id AND v.is_active
WHERE p.is_active;

-- 1. No SKU, or one the POS cannot use
SELECT item, code FROM sellable WHERE code IS NULL OR code !~ '^[A-Z0-9][A-Z0-9._/-]{0,29}$' ORDER BY item;
-- 2. The same SKU twice
SELECT code, string_agg(item, ', ') FROM sellable WHERE code <> '' GROUP BY code HAVING count(*) > 1;
-- 3. Today's web prices, for the POS import
\copy (SELECT code, price, CASE WHEN old_price > price THEN old_price END AS old_price FROM sellable WHERE code ~ '^[A-Z0-9][A-Z0-9._/-]{0,29}$' ORDER BY code) TO 'web-prices.csv' CSV HEADER
