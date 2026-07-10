import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { ArrowLeft, IndianRupee, Phone } from "lucide-react";
import { formatINR, normalizePhone } from "@/lib/format";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/customers/$id")({
  component: CustomerDetail,
});

function CustomerDetail() {
  const { id } = Route.useParams();

  const { data } = useQuery({
    queryKey: ["customer", id],
    queryFn: async () => {
      const [{ data: cust }, { data: bills }, { data: payments }] = await Promise.all([
        supabase.from("customers").select("*").eq("id", id).single(),
        supabase
          .from("bills")
          .select("id, bill_number, bill_date, subtotal, new_balance")
          .eq("customer_id", id)
          .order("bill_date", { ascending: false }),
        supabase
          .from("payments")
          .select("id, amount, paid_at, note")
          .eq("customer_id", id)
          .order("paid_at", { ascending: false }),
      ]);
      return { cust, bills: bills ?? [], payments: payments ?? [] };
    },
  });

  if (!data?.cust) {
    return (
      <AppShell title="Customer">
        <div className="p-6 text-center text-sm text-muted-foreground">Loading…</div>
      </AppShell>
    );
  }
  const c = data.cust;

  return (
    <AppShell title={c.name}>
      <div className="mx-auto max-w-lg space-y-4 p-4">
        <Link
          to="/customers"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> Customers
        </Link>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-lg font-bold">{c.name}</div>
              {c.phone && (
                <a
                  href={`https://wa.me/${normalizePhone(c.phone)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground"
                >
                  <Phone className="h-3 w-3" /> {c.phone}
                </a>
              )}
            </div>
            <div className="text-right">
              <div className="text-xs text-muted-foreground">Balance due</div>
              <div
                className={cn(
                  "text-2xl font-bold tabular-nums",
                  Number(c.balance_due) > 0 ? "text-destructive" : "text-success",
                )}
              >
                ₹{formatINR(c.balance_due)}
              </div>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <RecordPaymentDialog customerId={c.id} shopkeeperId={c.shopkeeper_id} />
            <Link to="/bills/new">
              <Button variant="outline" className="w-full">
                New bill
              </Button>
            </Link>
          </div>
        </Card>

        <Card className="p-4">
          <h3 className="mb-2 text-sm font-semibold">Bills</h3>
          {data.bills.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">No bills yet</p>
          ) : (
            <ul className="divide-y">
              {data.bills.map((b) => (
                <li key={b.id}>
                  <Link
                    to="/bills/$id"
                    params={{ id: b.id }}
                    className="flex items-center justify-between py-2.5"
                  >
                    <div>
                      <div className="text-sm font-medium">
                        #{String(b.bill_number).padStart(4, "0")}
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
                        <div className="text-xs text-destructive tabular-nums">
                          due ₹{formatINR(b.new_balance)}
                        </div>
                      )}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-4">
          <h3 className="mb-2 text-sm font-semibold">Payments received</h3>
          {data.payments.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">No payments yet</p>
          ) : (
            <ul className="divide-y">
              {data.payments.map((p) => (
                <li key={p.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <div className="text-sm font-medium tabular-nums text-success">
                      + ₹{formatINR(p.amount)}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {new Date(p.paid_at).toLocaleString("en-IN")}
                    </div>
                  </div>
                  {p.note && <div className="text-xs text-muted-foreground">{p.note}</div>}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </AppShell>
  );
}

function RecordPaymentDialog({
  customerId,
  shopkeeperId,
}: {
  customerId: string;
  shopkeeperId: string;
}) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();

  const save = async () => {
    const amt = Number(amount);
    if (!(amt > 0)) return toast.error("Enter a valid amount");
    setBusy(true);
    try {
      const { error } = await supabase
        .from("payments")
        .insert({ shopkeeper_id: shopkeeperId, customer_id: customerId, amount: amt, note });
      if (error) throw error;
      qc.invalidateQueries();
      toast.success("Payment recorded");
      setOpen(false);
      setAmount("");
      setNote("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <IndianRupee className="mr-1.5 h-4 w-4" /> Record payment
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Record payment</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Amount received</Label>
            <Input
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="h-12 text-lg tabular-nums"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Note (optional)</Label>
            <Input value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button onClick={save} disabled={busy}>
            {busy ? "Saving…" : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
