# Website and POS: shared stock

One stock figure for the website and the shops. The POS admin owns stock and web prices. The website shows them, and
reports its sales and store counts back every minute.

**Off until you switch it on.** Until then the website manages its own stock, as before.

| I want to... | Go to |
|---|---|
| Understand what happens where | [1. How it works](#1-how-it-works) |
| Connect the POS for the first time | [2. Set up](#2-set-up) |
| Count a store, change a price, cancel an order | [3. Daily use](#3-daily-use) |
| Fix a problem | [4. Problems](#4-problems) |
| Change the code | [5. For developers](#5-for-developers) |

---

## 1. How it works

| Store | Stock changes through | On the website |
|---|---|---|
| Kandy | Deliveries, web orders, till sales, transfers, counts | Yes: the website sells Kandy stock |
| Kottawa, Matara | Deliveries, transfers and a regular store count (no till) | No |

Every minute the POS admin:

1. collects new web orders, cancellations, returns and store counts from the website;
2. books them in its stock history;
3. sends back Kandy stock, web prices and barcodes.

The website lowers its own stock as soon as an order is placed. It does not wait for the POS.

**Where to edit what, once the POS is on**

| POS admin | Website admin |
|---|---|
| Stock, deliveries, transfers | Web name, description, specifications |
| Web price and old price (crossed out) | Images, categories, brand, SEO |
| Shop price, cost | Offers, coupons, price pages |
| Product ID and barcodes | Orders, customers, refunds |

**The SKU is the only link.** The website SKU must equal the POS Product ID. Each colour or size needs its own SKU and its
own POS product. A website item whose SKU is not in the POS keeps the stock and price typed on the website.

---

## 2. Set up

Pick a quiet time for steps 5 to 7: web orders placed between the count and the switch are not sent to the POS.

### Step 1. Deploy the website

Follow [SERVER_RUNBOOK.md](SERVER_RUNBOOK.md) section 1. Run the migrations **before** the restart: checkout needs the new tables.

### Step 2. Put the POS admin online

Use the POS guide `docs/deploy-vps.md`. Two things matter here:

- Set `ADMIN_CURRENCY=LKR`. The default is USD, and the POS refuses a website with another currency.
- Use a separate server. The website server has 1.7 GB of memory, which is too little for both.

### Step 3. Match the products

On the website server, in the repo folder:

```bash
DATABASE_URL="$(grep -E '^DATABASE_URL=' apps/web/.env | cut -d= -f2- | tr -d "\"'")"
psql "$DATABASE_URL" -f scripts/pos-sku-check.sql
```

It changes nothing. It lists the items with no usable SKU and any SKU used twice, and saves `web-prices.csv` for step 5.

1. Give every item a SKU in **Admin → Products → Edit**. Allowed: letters, digits and `. _ / -`, at most 30 characters, no spaces.
2. Create the same items in the POS admin (**Catalog → Products**) with the SKU as **Product ID**.
3. In the POS, tick **Track stock** on each one. Without it the website keeps its own stock figure for that item.
4. Run the check again. The web prices file only holds items that have a SKU.

### Step 4. Connect

1. POS admin → **Stock → Stock locations**: have one location each for Kandy, Kottawa and Matara.
2. POS admin → **Stock → Sales channels → New channel**. Address: `https://icrowd.lk/api/pos-sync`. **Sells from**: Kandy. Save.
3. Press **Create token** and copy it. It is shown once.
4. Website → **Admin → Inventory → POS connection**: paste the token, press **Save token**.
5. POS admin: press **Test connection**. It should answer that the website still manages its own stock.
6. POS admin, tab **Stock**: under **The website may count**, tick the stores that use the count page. Save.

### Step 5. Import the web prices

POS admin → **Sales channels → Prices**: choose `web-prices.csv`. If one line is wrong, nothing is imported and the message
names the line. Items without a web price in the POS keep their website price.

### Step 6. Do the opening count

POS admin → **Stock → Stock entry → Count**, once per store, reason "Opening stock".

**In Kandy, leave out items already sold in open web orders.** The website took them off its stock when they were ordered.

> A tracked item you do not count is 0 in the POS, so it will show as out of stock on the website.

### Step 7. Switch on

1. Website → **Admin → Inventory → POS connection → Switch to POS**, and confirm.
2. POS admin → **Sales channels → Setup**: turn **On**, press **Save**, then **Sync now**.
3. Website → **POS connection** should show **Working**. Look at the two lists there:
   - **Not on website**: in the POS, but no website item has this SKU. Fine for shop-only items.
   - **Not in POS**: on the website only. Fix the SKU, or leave it if the POS should not manage it.
4. Compare the stock of five items on the website with the shelf. Look at the status again the next day.

### Going back

**POS connection → Switch to website.** The last figures stay and you edit stock on the website again. The POS waits.
Before you switch to the POS again, do a new count: sales made in between were not sent.

---

## 3. Daily use

### Count a store

Website → **Admin → Inventory → Store count**. Works on a phone or laptop, with any Bluetooth or USB scanner that types the
code and presses Enter. You need an admin account.

1. Choose the store. If a count is already open there you join it, so two people can count together.
2. Scan each item, or type its barcode or SKU. A pack barcode adds the whole pack. For many of the same item, change
   **Quantity** first.
3. A low beep and red text mean the code was not added. Put the item aside and check its code in the POS.
4. Correct a line by typing over its quantity. The bin icon removes the line.
5. Tick **This is a full count of the store** only if you counted everything. **Every item not on the list is set to 0 there.**
6. Press **Submit count** and confirm. A submitted count can't be changed: fix a mistake with another count.

- **Waiting for POS** becomes **Collected by POS** within about a minute. Then the differences are in the POS stock history.
- If the connection drops, keep the page open. Scans wait on the phone and are sent by themselves, each one once.
- In Kandy, leave out items set aside for web orders.

### Change a web price

POS admin → **Catalog → Products → Edit → Price & tax → Web prices**. It is on the website within about a minute. The old
price is optional and must be higher than the web price. The shop price and the web price are separate.

### Cancel or refund an order

Do it on the website as usual. **Put the items back in stock** is already ticked if the order has not been sent. Untick it
if the item is damaged or missing. For an order already sent, tick it only once the item is back on the shelf.

An order's items go back once at most. An order whose items went back can't be reopened: place a new one.

### Add a product

1. Create it in the POS with its Product ID, barcode and web price, tick **Track stock**, and receive or count its stock.
2. Create it on the website with the same SKU, plus the description and images. Stock and price come from the POS.

---

## 4. Problems

| What you see | What to do |
|---|---|
| **No sync in 10 minutes** (website), or a warning on the POS dashboard | Open POS admin → **Sales channels**. The reason is shown there. If the POS admin itself is down, the website keeps selling and nothing is lost |
| **Token refused** | Create a new token in the POS, save it on the website, press **Sync now** |
| "The website uses LKR, the POS uses USD" | Set `ADMIN_CURRENCY=LKR` on the POS admin and restart it |
| A number on the **Problems** tab | Order lines with a code the POS does not know. Type the right Product ID and press **Post**, or **Ignore** it |
| "This website may not count location ..." | Tick the store on the channel's **Stock** tab, save, then **Post** the line |
| Products below 0 in Kandy | Sold online without stock in Kandy. Transfer or count them. The website shows 0 |
| Item shows as out of stock but is on the shelf | Check it was counted in Kandy in the POS, and that the SKU and Product ID are the same |
| Stock or price is greyed out on the website | Normal: the POS manages it. Change it in the POS |
| **The website started a new event list**, or it "went back in time" | The website database was restored. Count Kandy first, then choose **Continue from now** |
| Store count page says the POS has not sent any stores | Do step 4, point 6, then **Sync now** |

**Known limits**

- A Kandy till and the website can both sell the last item within the same minute. Cancel the web order. **Safety stock**
  on the channel keeps a few pieces back and makes this rarer.
- Count Kandy while its tills are online. A sale made before the count but uploaded after it is taken off twice.
- An unpaid or abandoned card order keeps its stock until someone cancels it.
- Online sales are not in the POS sales reports. The POS only gets the stock movement, never customer details.

---

## 5. For developers

The contract (endpoints, rules, status codes) is in the POS repo: `docs/website-sync-api.md`. The POS module is described
in its `docs/features/sales-channels.md`. This section covers the website side only.

| Part | Where |
|---|---|
| Tables | `packages/database/drizzle/0016_pos_sync.sql`, `0017_store_counts.sql` |
| Sync rules, order events, applying stock | `packages/database/src/queries/posSync.ts` |
| Store counts | `packages/database/src/queries/storeCounts.ts` |
| Endpoints for the POS | `apps/web/src/app/api/pos-sync/{info,events,stock}` |
| Request checks, token | `apps/web/src/lib/pos-sync.ts`, `pos-sync-route.ts` |
| Admin screens | `apps/web/src/app/(admin)/admin/inventory/{pos,count}` |

**Rules to keep when you change orders or stock**

1. Any transaction that changes stock or adds an event calls `lockInventory(tx)` **first**. Otherwise the POS can miss an
   event, or two transactions can deadlock.
2. After that, use only `tx` until the commit, and make no email or payment calls. The pool has 5 connections; a second one
   inside the lock can hang checkout.
3. Write the event in the same transaction as the stock change: `recordOrderSale` for a sale, `returnOrderStock` to undo it.
4. Never change or delete a row in `pos_events`. A correction is a new event.
5. After saving a product, call `reapplyPosStock(productId)`, so an edit can't override the POS figures.
6. If you restore the database, do the "restored" row in [Problems](#4-problems).

Stock shown = `max(0, floor(POS quantity − own sales the POS has not collected))`.

**Checks**

```bash
cd apps/web && npx tsx src/lib/pos-sync.check.ts && cd ../..

createdb icrowd_test                     # throwaway: the name must end in _test
export DATABASE_URL="postgresql://localhost/icrowd_test?sslmode=disable"
bash scripts/db-migrate.sh
npx tsx packages/database/scripts/pos-sync.check.ts
unset DATABASE_URL && dropdb icrowd_test
```
