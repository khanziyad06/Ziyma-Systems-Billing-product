import { forwardRef } from "react";
import { formatDate, formatINR } from "@/lib/format";

export type BillPreviewShop = {
  shop_name: string;
  tagline: string;
  address: string;
  phone_primary: string;
  phone_secondary: string;
  shop_no: string;
  footer_text: string;
};

export type BillPreviewData = {
  bill_number: number;
  bill_date: string;
  customer_name: string;
  items: {
    sr_no: number;
    particular_code_snapshot: string;
    quantity: number;
    rate: number;
    amount: number;
  }[];
  subtotal: number;
  advance_paid: number;
  previous_balance: number;
  new_balance: number;
};

/**
 * Printable bill — matches the traditional Indian cash-memo look
 * (red diamond logo, bold shop name, tagline, cash memo header, bordered table,
 * totals block on the right, footer strip with Goods once sold / E.&O.E. / For:).
 * Rendered off-screen at 720px wide for html2canvas export.
 */
export const BillPreview = forwardRef<
  HTMLDivElement,
  { shop: BillPreviewShop; bill: BillPreviewData }
>(function BillPreview({ shop, bill }, ref) {
  const initials =
    (shop.shop_name || "M S")
      .split(/\s+/)
      .map((w) => w[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase() || "M";

  const rows = Array.from({ length: Math.max(bill.items.length, 12) }, (_, i) => {
    return bill.items[i] ?? null;
  });

  return (
    <div
      ref={ref}
      className="bill-paper mx-auto p-6 shadow-md"
      style={{ width: 720, boxShadow: "0 0 0 1px rgba(0,0,0,0.05)" }}
    >
      {/* Top row: shop no + primary phone + Cash Memo + secondary phone */}
      <div className="flex items-center justify-between text-[13px] font-medium bill-red">
        <span>📞 {shop.phone_primary || "—"}</span>
        <span className="tracking-widest">Cash Memo</span>
        <span>📞 {shop.phone_secondary || "—"}</span>
      </div>

      {/* Header block */}
      <div className="mt-2 flex items-start gap-4 border-b-2 border-current pb-3">
        <div className="bill-diamond h-16 w-16 flex-shrink-0 rounded-sm text-3xl" aria-hidden>
          <span className="font-black leading-none">{initials}</span>
        </div>
        <div className="flex-1">
          <h1 className="text-[38px] font-black leading-none tracking-tight bill-red">
            {shop.shop_name.toUpperCase()}
          </h1>
          {shop.tagline && (
            <div className="mt-1 text-[13px] font-semibold bill-red">{shop.tagline}</div>
          )}
          <div className="mt-1 text-[12px] leading-tight">
            {shop.shop_no && (
              <span className="mr-2 font-bold bill-red">SHOP NO: {shop.shop_no}</span>
            )}
            {shop.address}
          </div>
        </div>
      </div>

      {/* Bill meta */}
      <div className="mt-3 flex items-baseline justify-between text-[14px]">
        <div>
          <span className="font-semibold">Bill No: </span>
          <span className="font-bold bill-red">{String(bill.bill_number).padStart(4, "0")}</span>
        </div>
        <div>
          <span className="font-semibold">Date: </span>
          <span className="font-bold">{formatDate(bill.bill_date)}</span>
        </div>
      </div>
      <div className="mt-1 text-[14px]">
        <span className="font-semibold">M/s: </span>
        <span className="font-bold">{bill.customer_name}</span>
      </div>

      {/* Items table */}
      <table className="mt-3 w-full border-collapse text-[13px]">
        <thead>
          <tr className="bill-red">
            <th className="w-10 border border-current p-1.5 text-center font-semibold">Sr.No</th>
            <th className="border border-current p-1.5 text-left font-semibold">PARTICULARS</th>
            <th className="w-20 border border-current p-1.5 text-right font-semibold">QTY.</th>
            <th className="w-20 border border-current p-1.5 text-right font-semibold">RATE</th>
            <th className="w-28 border border-current p-1.5 text-right font-semibold">AMOUNT</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              <td className="border border-current p-1.5 text-center">{i + 1}</td>
              <td className="border border-current p-1.5 font-medium uppercase">
                {r?.particular_code_snapshot ?? ""}
              </td>
              <td className="border border-current p-1.5 text-right tabular-nums">
                {r ? formatINR(r.quantity) : ""}
              </td>
              <td className="border border-current p-1.5 text-right tabular-nums">
                {r ? formatINR(r.rate) : ""}
              </td>
              <td className="border border-current p-1.5 text-right font-semibold tabular-nums">
                {r ? formatINR(r.amount) : ""}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Totals block */}
      <div className="mt-3 flex justify-end">
        <table className="text-[14px]">
          <tbody>
            <tr>
              <td className="pr-6 text-right">Subtotal</td>
              <td className="w-32 border-b border-current pb-0.5 text-right font-semibold tabular-nums">
                ₹{formatINR(bill.subtotal)}
              </td>
            </tr>
            {bill.advance_paid > 0 && (
              <tr>
                <td className="pr-6 pt-1 text-right">− Advance</td>
                <td className="w-32 border-b border-current pb-0.5 pt-1 text-right tabular-nums">
                  ₹{formatINR(bill.advance_paid)}
                </td>
              </tr>
            )}
            {bill.previous_balance > 0 && (
              <tr>
                <td className="pr-6 pt-1 text-right">+ Previous Balance</td>
                <td className="w-32 border-b border-current pb-0.5 pt-1 text-right tabular-nums">
                  ₹{formatINR(bill.previous_balance)}
                </td>
              </tr>
            )}
            <tr>
              <td className="pr-6 pt-1 text-right text-[15px] font-bold">BALANCE DUE</td>
              <td className="w-32 border-b-4 border-double border-current pb-0.5 pt-1 text-right text-[15px] font-bold tabular-nums bill-red">
                ₹{formatINR(bill.new_balance)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Footer strip */}
      <div className="mt-4 flex items-end justify-between border-t-2 border-current pt-2 text-[11px]">
        <div className="max-w-[45%] leading-snug">{shop.footer_text}</div>
        <div className="text-center font-semibold">E.&O.E.</div>
        <div className="max-w-[45%] text-right">
          <div className="italic">Thank You!</div>
          <div className="mt-3 font-semibold bill-red">For: {shop.shop_name}</div>
        </div>
      </div>
    </div>
  );
});
