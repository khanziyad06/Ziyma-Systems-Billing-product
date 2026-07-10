import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Trash2, Plus, Save, ArrowLeft } from "lucide-react";
import { formatINR } from "@/lib/format";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/bills_/$id/edit")({
  component: EditBill,
});

type Customer = { id: string; name: string; phone: string; balance_due: number };
type Particular = { id: string; code: string };
type Row = {
  key: string;
  particular_id: string | null;
  code: string;
  qty: string;
  rate: string;
};

function newRow(): Row {
  return {
    key: crypto.randomUUID(),
    particular_id: null,
    code: "",
    qty: "",
    rate: "",
  };
}

function EditBill() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: billData, isLoading: billLoading } = useQuery({
    queryKey: ["bill", id],
    queryFn: async () => {
      const [{ data: bill, error }, { data: items }] = await Promise.all([
        supabase.from("bills").select("*, customers(name, phone)").eq("id", id).single(),
        supabase.from("bill_items").select("*").eq("bill_id", id).order("sr_no"),
      ]);
      if (error) throw error;
      return { bill, items: items ?? [] };
    },
  });

  const { data: customers } = useQuery({
    queryKey: ["customers"],
    queryFn: async () => {
      const { data } = await supabase
        .from("customers")
        .select("id, name, phone, balance_due")
        .order("name");
      return (data ?? []) as Customer[];
    },
  });

  const { data: particulars } = useQuery({
    queryKey: ["particulars"],
    queryFn: async () => {
      const { data } = await supabase
        .from("particulars")
        .select("id, code")
        .eq("active", true)
        .order("code");
      return (data ?? []) as Particular[];
    },
  });

  const [initialized, setInitialized] = useState(false);
  const [rows, setRows] = useState<Row[]>([newRow(), newRow(), newRow()]);
  const [advance, setAdvance] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (billData && !initialized) {
      setAdvance(billData.bill.advance_paid > 0 ? String(billData.bill.advance_paid) : "");
      if (billData.items.length > 0) {
        setRows(
          billData.items.map((item) => ({
            key: crypto.randomUUID(),
            particular_id: item.particular_id,
            code: item.particular_code_snapshot,
            qty: String(item.quantity),
            rate: String(item.rate),
          })),
        );
      }
      setInitialized(true);
    }
  }, [billData, initialized]);

  const customerId = billData?.bill.customer_id;
  const customer = customers?.find((c) => c.id === customerId) || {
    name: billData?.bill.customers?.name ?? "Unknown",
    phone: billData?.bill.customers?.phone ?? "",
  };

  // The original bill's previous balance is kept fixed
  const previousBalance = billData ? Number(billData.bill.previous_balance) : 0;

  const rowsWithAmt = rows.map((r) => {
    const q = Number(r.qty);
    const rate = Number(r.rate);
    const amount = Number.isFinite(q) && Number.isFinite(rate) ? +(q * rate).toFixed(2) : 0;
    return { ...r, amount };
  });
  const subtotal = rowsWithAmt.reduce((s, r) => s + r.amount, 0);
  const advanceNum = Number(advance) || 0;
  const newBalance = +(subtotal - advanceNum + previousBalance).toFixed(2);

  const updateRow = (key: string, patch: Partial<Row>) => {
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  };

  const removeRow = (key: string) => {
    setRows((rs) => (rs.length <= 1 ? rs : rs.filter((r) => r.key !== key)));
  };

  const save = async () => {
    if (!billData) return;
    const validRows = rowsWithAmt.filter(
      (r) => r.code.trim() && Number(r.qty) > 0 && Number(r.rate) > 0,
    );
    if (validRows.length === 0) return toast.error("Add at least one line item");

    setSaving(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      const uid = userData.user?.id;
      if (!uid) throw new Error("Not signed in");

      // Ensure a particular row exists for each code (auto-add new codes)
      const codeMap = new Map<string, string>();
      for (const p of particulars ?? []) codeMap.set(p.code.toLowerCase(), p.id);
      for (const r of validRows) {
        const key = r.code.trim().toLowerCase();
        if (!codeMap.has(key)) {
          const { data, error } = await supabase
            .from("particulars")
            .insert({ shopkeeper_id: uid, code: r.code.trim() })
            .select("id")
            .single();
          if (error) throw error;
          codeMap.set(key, data.id);
        }
      }

      // Calculate delta to adjust customer's running balance
      const oldSubtotal = Number(billData.bill.subtotal);
      const oldAdvance = Number(billData.bill.advance_paid);
      const oldNet = oldSubtotal - oldAdvance;
      const newNet = subtotal - advanceNum;
      const difference = newNet - oldNet;

      // Update bill
      const { error: billErr } = await supabase
        .from("bills")
        .update({
          subtotal,
          advance_paid: advanceNum,
          new_balance: newBalance,
          status: newBalance <= 0 ? "paid" : advanceNum > 0 ? "partial" : "credit",
        })
        .eq("id", id);
      if (billErr) throw billErr;

      // Replace bill items (delete old, insert new)
      const { error: delErr } = await supabase.from("bill_items").delete().eq("bill_id", id);
      if (delErr) throw delErr;

      const items = validRows.map((r, i) => ({
        bill_id: id,
        shopkeeper_id: uid,
        particular_id: codeMap.get(r.code.trim().toLowerCase())!,
        particular_code_snapshot: r.code.trim(),
        quantity: Number(r.qty),
        rate: Number(r.rate),
        amount: r.amount,
        sr_no: i + 1,
      }));
      const { error: itemsErr } = await supabase.from("bill_items").insert(items);
      if (itemsErr) throw itemsErr;

      // Update customer balance if there is a difference
      if (difference !== 0 && customerId) {
        // Fetch latest balance directly to avoid race conditions
        const { data: cData, error: cErr } = await supabase
          .from("customers")
          .select("balance_due")
          .eq("id", customerId)
          .single();

        if (cData && !cErr) {
          const currentBalance = Number(cData.balance_due);
          await supabase
            .from("customers")
            .update({ balance_due: currentBalance + difference })
            .eq("id", customerId);
        }
      }

      qc.invalidateQueries();
      toast.success("Bill updated");
      navigate({ to: "/bills/$id", params: { id } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save");
    } finally {
      setSaving(false);
    }
  };

  if (billLoading) {
    return (
      <AppShell title="Edit bill">
        <div className="p-4 text-center text-sm text-muted-foreground">Loading…</div>
      </AppShell>
    );
  }

  if (!billData) {
    return (
      <AppShell title="Edit bill">
        <div className="p-4 text-center text-sm text-muted-foreground">Bill not found</div>
      </AppShell>
    );
  }

  return (
    <AppShell title={`Edit Bill #${String(billData.bill.bill_number).padStart(4, "0")}`}>
      <div className="mx-auto max-w-lg space-y-3 p-4">
        <Link
          to="/bills/$id"
          params={{ id }}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground mb-2"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Bill
        </Link>

        <Card className="space-y-3 p-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Customer (Cannot be changed)
              </div>
              <div className="text-lg font-semibold">{customer.name}</div>
              <div className="text-xs text-muted-foreground">{customer.phone || "no phone"}</div>
              {previousBalance > 0 && (
                <div className="mt-1 text-xs font-medium text-destructive">
                  Previous balance: ₹{formatINR(previousBalance)}
                </div>
              )}
            </div>
          </div>
        </Card>

        <Card className="p-3">
          <div className="mb-2 grid grid-cols-[24px_1fr_60px_60px_70px_28px] items-center gap-1.5 px-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            <span>#</span>
            <span>Particular</span>
            <span className="text-right">Qty</span>
            <span className="text-right">Rate</span>
            <span className="text-right">Amount</span>
            <span></span>
          </div>
          <div className="space-y-1.5">
            {rowsWithAmt.map((r, i) => (
              <div
                key={r.key}
                className="grid grid-cols-[24px_1fr_60px_60px_70px_28px] items-center gap-1.5"
              >
                <div className="text-center text-xs text-muted-foreground">{i + 1}</div>
                <ParticularInput
                  value={r.code}
                  onChange={(code) => updateRow(r.key, { code })}
                  particulars={particulars ?? []}
                />
                <Input
                  inputMode="decimal"
                  value={r.qty}
                  onChange={(e) => updateRow(r.key, { qty: e.target.value })}
                  className="h-10 px-2 text-right tabular-nums"
                  placeholder="0"
                />
                <Input
                  inputMode="decimal"
                  value={r.rate}
                  onChange={(e) => updateRow(r.key, { rate: e.target.value })}
                  className="h-10 px-2 text-right tabular-nums"
                  placeholder="0"
                />
                <div className="h-10 truncate rounded-md bg-muted px-2 text-right text-sm font-semibold leading-10 tabular-nums">
                  {r.amount ? formatINR(r.amount) : "—"}
                </div>
                <button
                  type="button"
                  onClick={() => removeRow(r.key)}
                  className="flex h-8 w-7 items-center justify-center text-muted-foreground"
                  aria-label="Remove row"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setRows((rs) => [...rs, newRow()])}
            className="mt-3 w-full"
          >
            <Plus className="mr-1.5 h-4 w-4" /> Add row
          </Button>
        </Card>

        <Card className="space-y-2 p-4">
          <Row2 label="Subtotal" value={`₹${formatINR(subtotal)}`} />
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="advance" className="text-sm text-muted-foreground">
              Advance paid
            </Label>
            <Input
              id="advance"
              inputMode="decimal"
              value={advance}
              onChange={(e) => setAdvance(e.target.value)}
              className="h-10 w-32 text-right tabular-nums"
              placeholder="0"
            />
          </div>
          <Row2 label="+ Previous balance" value={`₹${formatINR(previousBalance)}`} muted />
          <div className="mt-2 flex items-baseline justify-between border-t pt-3">
            <span className="text-sm font-semibold">Balance due</span>
            <span
              className={cn(
                "text-2xl font-bold tabular-nums",
                newBalance > 0 ? "text-destructive" : "text-success",
              )}
            >
              ₹{formatINR(newBalance)}
            </span>
          </div>
        </Card>

        <Button
          size="lg"
          className="h-14 w-full text-base font-semibold"
          onClick={save}
          disabled={saving || !initialized}
        >
          <Save className="mr-2 h-5 w-5" />
          {saving ? "Updating…" : "Update & preview"}
        </Button>
      </div>
    </AppShell>
  );
}

function Row2({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span className={cn("text-sm", muted ? "text-muted-foreground" : "text-foreground")}>
        {label}
      </span>
      <span className="text-sm font-semibold tabular-nums">{value}</span>
    </div>
  );
}

function ParticularInput({
  value,
  onChange,
  particulars,
}: {
  value: string;
  onChange: (v: string) => void;
  particulars: Particular[];
}) {
  return (
    <>
      <Input
        list="particulars-list"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 px-2 text-sm font-medium uppercase"
        placeholder="code"
        autoCapitalize="characters"
      />
      <datalist id="particulars-list">
        {particulars.map((p) => (
          <option key={p.id} value={p.code} />
        ))}
      </datalist>
    </>
  );
}
