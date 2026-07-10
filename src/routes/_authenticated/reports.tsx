import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { Card } from "@/components/ui/card";
import { formatINR } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/reports")({
  component: Reports,
});

function Reports() {
  const { data } = useQuery({
    queryKey: ["reports"],
    queryFn: async () => {
      const now = new Date();
      const startOfDay = new Date(now);
      startOfDay.setHours(0, 0, 0, 0);
      const startOfWeek = new Date(now);
      startOfWeek.setDate(now.getDate() - 7);
      startOfWeek.setHours(0, 0, 0, 0);
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

      const iso = (d: Date) => d.toISOString().slice(0, 10);

      const [{ data: bills }, { data: items }] = await Promise.all([
        supabase.from("bills").select("subtotal, bill_date").gte("bill_date", iso(startOfMonth)),
        supabase.from("bill_items").select("particular_code_snapshot, quantity, amount"),
      ]);

      const sumSince = (from: Date) =>
        (bills ?? [])
          .filter((b) => new Date(b.bill_date) >= from)
          .reduce((s, b) => s + Number(b.subtotal), 0);

      const countSince = (from: Date) =>
        (bills ?? []).filter((b) => new Date(b.bill_date) >= from).length;

      const perCode = new Map<string, { qty: number; amount: number }>();
      for (const it of items ?? []) {
        const cur = perCode.get(it.particular_code_snapshot) ?? { qty: 0, amount: 0 };
        cur.qty += Number(it.quantity);
        cur.amount += Number(it.amount);
        perCode.set(it.particular_code_snapshot, cur);
      }
      const topCodes = [...perCode.entries()].sort((a, b) => b[1].qty - a[1].qty).slice(0, 10);

      return {
        today: sumSince(startOfDay),
        week: sumSince(startOfWeek),
        month: sumSince(startOfMonth),
        todayCount: countSince(startOfDay),
        weekCount: countSince(startOfWeek),
        monthCount: countSince(startOfMonth),
        topCodes,
      };
    },
  });

  const cell = (title: string, value: string, sub: string) => (
    <Card className="p-4">
      <div className="text-xs font-medium text-muted-foreground">{title}</div>
      <div className="mt-1 text-2xl font-bold tabular-nums">{value}</div>
      <div className="mt-0.5 text-xs text-muted-foreground">{sub}</div>
    </Card>
  );

  return (
    <AppShell title="Reports">
      <div className="mx-auto max-w-lg space-y-4 p-4">
        <div className="grid grid-cols-3 gap-2">
          {cell("Today", `₹${formatINR(data?.today ?? 0)}`, `${data?.todayCount ?? 0} bills`)}
          {cell("7 days", `₹${formatINR(data?.week ?? 0)}`, `${data?.weekCount ?? 0} bills`)}
          {cell("Month", `₹${formatINR(data?.month ?? 0)}`, `${data?.monthCount ?? 0} bills`)}
        </div>

        <Card className="p-4">
          <h3 className="mb-3 text-sm font-semibold">Top particulars by volume</h3>
          {!data?.topCodes.length ? (
            <p className="py-4 text-center text-sm text-muted-foreground">No data yet</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-xs text-muted-foreground">
                  <th className="py-2 text-left font-medium">Code</th>
                  <th className="py-2 text-right font-medium">Qty</th>
                  <th className="py-2 text-right font-medium">Value</th>
                </tr>
              </thead>
              <tbody>
                {data.topCodes.map(([code, v]) => (
                  <tr key={code} className="border-b last:border-0">
                    <td className="py-2 font-medium uppercase">{code}</td>
                    <td className="py-2 text-right tabular-nums">{formatINR(v.qty)}</td>
                    <td className="py-2 text-right tabular-nums">₹{formatINR(v.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
