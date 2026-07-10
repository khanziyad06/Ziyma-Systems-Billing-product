import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatINR, todayISO } from "@/lib/format";
import { Plus, TrendingUp, FileText, Wallet } from "lucide-react";

export const Route = createFileRoute("/_authenticated/")({
  component: Dashboard,
});

function Dashboard() {
  const today = todayISO();

  const { data: stats } = useQuery({
    queryKey: ["dashboard-stats", today],
    queryFn: async () => {
      const [{ data: todayBills }, { data: allCustomers }, { data: shop }] = await Promise.all([
        supabase.from("bills").select("subtotal").eq("bill_date", today),
        supabase.from("customers").select("balance_due"),
        supabase.from("shopkeepers").select("shop_name").single(),
      ]);
      const todaySales = (todayBills ?? []).reduce((s, b) => s + Number(b.subtotal), 0);
      const outstanding = (allCustomers ?? []).reduce((s, c) => s + Number(c.balance_due), 0);
      return {
        todaySales,
        billCount: todayBills?.length ?? 0,
        outstanding,
        customerCount: allCustomers?.length ?? 0,
        shopName: shop?.shop_name ?? "",
      };
    },
  });

  const { data: recentBills } = useQuery({
    queryKey: ["recent-bills"],
    queryFn: async () => {
      const { data } = await supabase
        .from("bills")
        .select("id, bill_number, bill_date, new_balance, subtotal, customers(name)")
        .order("created_at", { ascending: false })
        .limit(5);
      return data ?? [];
    },
  });

  return (
    <AppShell title={stats?.shopName}>
      <div className="mx-auto max-w-lg space-y-4 p-4">
        <div>
          <h2 className="text-lg font-semibold">Namaste 🙏</h2>
          <p className="text-sm text-muted-foreground">Here's today's summary</p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Card className="p-4">
            <div className="flex items-center gap-2 text-muted-foreground">
              <TrendingUp className="h-4 w-4" />
              <span className="text-xs font-medium">Today's sales</span>
            </div>
            <div className="mt-2 text-2xl font-bold tabular-nums">
              ₹{formatINR(stats?.todaySales ?? 0)}
            </div>
          </Card>
          <Card className="p-4">
            <div className="flex items-center gap-2 text-muted-foreground">
              <FileText className="h-4 w-4" />
              <span className="text-xs font-medium">Bills today</span>
            </div>
            <div className="mt-2 text-2xl font-bold tabular-nums">{stats?.billCount ?? 0}</div>
          </Card>
          <Card className="col-span-2 p-4">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Wallet className="h-4 w-4" />
              <span className="text-xs font-medium">Total credit outstanding</span>
            </div>
            <div className="mt-2 text-3xl font-bold tabular-nums text-destructive">
              ₹{formatINR(stats?.outstanding ?? 0)}
            </div>
            <div className="mt-1 text-xs text-muted-foreground">
              across {stats?.customerCount ?? 0} customers
            </div>
          </Card>
        </div>

        <Link to="/bills/new">
          <Button
            size="lg"
            className="h-14 w-full text-base font-semibold shadow-lg shadow-primary/20"
          >
            <Plus className="mr-2 h-5 w-5" /> Create new bill
          </Button>
        </Link>

        <Card className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold">Recent bills</h3>
            <Link to="/customers" className="text-xs font-medium text-primary hover:underline">
              View customers
            </Link>
          </div>
          {(recentBills?.length ?? 0) === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No bills yet. Create your first one!
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {recentBills?.map((b) => (
                <li key={b.id}>
                  <Link
                    to="/bills/$id"
                    params={{ id: b.id }}
                    className="flex items-center justify-between py-3"
                  >
                    <div>
                      <div className="text-sm font-medium">
                        #{String(b.bill_number).padStart(4, "0")} · {b.customers?.name ?? "—"}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {new Date(b.bill_date).toLocaleDateString("en-IN")}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-semibold tabular-nums">
                        ₹{formatINR(b.subtotal)}
                      </div>
                      {Number(b.new_balance) > 0 && (
                        <div className="text-xs font-medium text-destructive tabular-nums">
                          Due ₹{formatINR(b.new_balance)}
                        </div>
                      )}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
