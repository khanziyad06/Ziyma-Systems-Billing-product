# Wholesale Billing & Udhaar App — Build Plan

## 1. Backend (Lovable Cloud / Supabase)

Enable Cloud, then create migration with 6 tables scoped by `shopkeeper_id`:
`shopkeepers`, `particulars`, `customers`, `bills`, `bill_items`, `payments`.

- Email/password auth (no profile table needed — shopkeeper row IS the profile, keyed on `auth.uid()`).
- Trigger: on new `auth.users` insert, create a matching `shopkeepers` row with placeholder branding + seed 9 default particulars (`3V, 2V, XL V, L V, 9XL R, 2XL R, XL R, L R, Delhi`).
- Trigger: auto-increment `bill_number` per shopkeeper on `bills` insert.
- Trigger: on `bills` insert → update `customers.balance_due = new_balance`. On `payments` insert → decrement `customers.balance_due`.
- RLS: every table gated by `shopkeeper_id = auth.uid()` (or via join for `bill_items`). Full isolation between shopkeepers.
- Grants: `authenticated` gets CRUD on all tables; no `anon` access.

## 2. App shell & theme

- Warm amber/cream palette (cream `#fffbeb` bg, amber `#b45309` primary, deep stone text, emerald for "paid").
- Mobile-first, large tap targets, bottom tab nav on mobile (Home / Bills / Customers / Reports / Settings).
- PWA manifest + apple-touch-icon so iPhone users can "Add to Home Screen".
- Serif display font (Playfair) for bill header only; Inter for app UI.

## 3. Routes (TanStack, all under `_authenticated/` except `/auth`)

| Route | Purpose |
|---|---|
| `/auth` | Email/password sign in + sign up |
| `/` | Dashboard: today's sales, bills-today count, total outstanding udhaar, big "+ New Bill" |
| `/bills/new` | Bill builder (customer picker, line items, live totals) |
| `/bills/$id` | Bill preview — matches A.Z. layout, Send-WhatsApp + Download-Image + Download-PDF |
| `/customers` | Searchable customer list with color-coded balance |
| `/customers/$id` | Customer detail: bills, running balance, "Record payment" |
| `/reports` | Daily/weekly/monthly sales + top particulars |
| `/settings` | Edit shop branding + manage particulars list |

## 4. Bill builder UX

- Customer: combobox — search existing or type new name+phone (inline create).
- Line item row: particular combobox (search existing, "+ add new" inline adds to particulars table), qty (decimal keypad), rate (decimal keypad), amount auto-calcs read-only.
- "+ Add row" button, swipe-to-delete row on mobile.
- Sticky bottom bar: live Subtotal, Advance input, Previous Balance (auto from customer, read-only), computed New Balance, "Save & Preview" CTA.
- On save: insert `bills` + `bill_items` in a single RPC → navigate to `/bills/$id`.

## 5. Bill preview / export (matches A.Z. Garments layout)

Rendered as a fixed-width printable card:

```
┌──────────────────────────────────────────┐
│ [◆logo]  A.Z. GARMENTS                    │
│          Manufacture & Wholesaler Of:     │
│          Tripur & Ladies Tops             │
│  📞 phone1    Cash Memo    📞 phone2      │
│  Shop No: 17   Opp. Railway Stn, ...      │
├──────────────────────────────────────────┤
│ Bill No: 1805              Date: 25/4/26  │
│ M/s: Kasim Bhai Dukan                     │
├────┬──────────────┬─────┬──────┬─────────┤
│Sr. │ Particulars  │ Qty │ Rate │ Amount  │
├────┼──────────────┼─────┼──────┼─────────┤
│ 1  │ 3V           │ 650 │ 150  │  97,500 │
│ …  │              │     │      │         │
├────┴──────────────┴─────┴──────┼─────────┤
│                       Subtotal │ 510,745 │
│                      − Advance │ 146,290 │
│              + Previous Balance │       0 │
│                    Balance Due │ 364,455 │
├────────────────────────────────┴─────────┤
│ Goods once sold... │ E.&O.E. │           │
│ Subject to Mumbai jurisdiction.           │
│ Thank You!            For: A.Z. Garments  │
└──────────────────────────────────────────┘
```

- Red diamond logo (SVG, generated in-app from shop name initials — no image dependency).
- All shop text pulled from `shopkeepers` row for the logged-in user.
- Export: `html2canvas` → PNG blob (`Download image`), `jsPDF` embeds the same canvas → PDF (`Download PDF`).
- `Send on WhatsApp` → opens `https://wa.me/{phone}` in new tab; shows tooltip explaining they'll attach the just-downloaded image manually (WhatsApp platform limitation).

## 6. Customers / Payments

- Balance color: red if `> 0`, emerald if `0`, gray if unknown.
- CSV import: paste or upload with `name,phone` columns, bulk insert.
- Record payment modal: amount + optional note → inserts `payments` row → trigger updates balance.

## 7. Reports

- Simple aggregated queries against `bills`/`bill_items` for the logged-in shopkeeper.
- Cards: Today, This Week, This Month totals + bill count.
- Table: top 10 particulars by total quantity sold.

## 8. Non-functional

- All money math in JS with rounding to 2 decimals; store as numeric in Postgres.
- Empty states with friendly copy for every list.
- Loading skeletons on data-heavy pages.
- All 8 pages responsive; primary target iPhone Safari.

## Technical notes

- Stack is TanStack Start + Tailwind v4 + Supabase (no changes; existing template).
- Data access: `createServerFn` with `requireSupabaseAuth` for writes and reports; direct browser `supabase` client for realtime-y reads is fine but I'll default to server fns for consistency.
- No edge functions needed. No paid APIs. Everything works on free tiers.
- WhatsApp: `wa.me` link only. No `whatsapp-web.js`, no Puppeteer, no bulk broadcast.

## Out of scope (per your spec)

- Auto-attaching image to WhatsApp message (platform limitation)
- Bulk broadcast to multiple customers
- Native mobile app
