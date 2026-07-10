import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Trash2, Plus, User, Save } from "lucide-react";
import { formatINR } from "@/lib/format";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/bills/new")({
  component: NewBill,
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

function NewBill() {
  const navigate = useNavigate();
  const qc = useQueryClient();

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

  const [customerId, setCustomerId] = useState<string | null>(null);
  const [rows, setRows] = useState<Row[]>([newRow(), newRow(), newRow()]);
  const [advance, setAdvance] = useState("");
  const [customerPickerOpen, setCustomerPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const customer = customers?.find((c) => c.id === customerId);
  const previousBalance = customer ? Number(customer.balance_due) : 0;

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
    if (!customerId) return toast.error("Pick a customer first");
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

      const { data: bill, error: billErr } = await supabase
        .from("bills")
        .insert({
          shopkeeper_id: uid,
          customer_id: customerId,
          bill_number: 0, // trigger assigns
          subtotal,
          advance_paid: advanceNum,
          previous_balance: previousBalance,
          new_balance: newBalance,
          status: newBalance <= 0 ? "paid" : advanceNum > 0 ? "partial" : "credit",
        })
        .select("id")
        .single();
      if (billErr) throw billErr;

      const items = validRows.map((r, i) => ({
        bill_id: bill.id,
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

      qc.invalidateQueries();
      toast.success("Bill saved");
      navigate({ to: "/bills/$id", params: { id: bill.id } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell title="New bill">
      <div className="mx-auto max-w-lg space-y-3 p-4">
        <CustomerPicker
          open={customerPickerOpen}
          onOpenChange={setCustomerPickerOpen}
          customers={customers ?? []}
          selectedId={customerId}
          onSelect={(id) => {
            setCustomerId(id);
            setCustomerPickerOpen(false);
          }}
        />

        <Card className="space-y-3 p-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Customer
              </div>
              {customer ? (
                <>
                  <div className="text-lg font-semibold">{customer.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {customer.phone || "no phone"}
                  </div>
                  {previousBalance > 0 && (
                    <div className="mt-1 text-xs font-medium text-destructive">
                      Previous balance: ₹{formatINR(previousBalance)}
                    </div>
                  )}
                </>
              ) : (
                <div className="text-sm text-muted-foreground">No customer selected</div>
              )}
            </div>
            <Button variant="outline" size="sm" onClick={() => setCustomerPickerOpen(true)}>
              <User className="mr-1.5 h-4 w-4" />
              {customer ? "Change" : "Select"}
            </Button>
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
          disabled={saving || !customerId}
        >
          <Save className="mr-2 h-5 w-5" />
          {saving ? "Saving…" : "Save & preview"}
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

function CustomerPicker({
  open,
  onOpenChange,
  customers,
  selectedId,
  onSelect,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  customers: Customer[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const [q, setQ] = useState("");
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [adding, setAdding] = useState(false);
  const qc = useQueryClient();

  const filtered = useMemo(() => {
    if (!q.trim()) return customers;
    const s = q.toLowerCase();
    return customers.filter((c) => c.name.toLowerCase().includes(s) || c.phone.includes(s));
  }, [customers, q]);

  const addCustomer = async () => {
    if (!newName.trim()) return toast.error("Enter a name");
    setAdding(true);
    try {
      const { data: u } = await supabase.auth.getUser();
      const uid = u.user?.id;
      if (!uid) throw new Error("Not signed in");
      const { data, error } = await supabase
        .from("customers")
        .insert({ shopkeeper_id: uid, name: newName.trim(), phone: newPhone.trim() })
        .select("id")
        .single();
      if (error) throw error;
      await qc.invalidateQueries({ queryKey: ["customers"] });
      onSelect(data.id);
      setNewName("");
      setNewPhone("");
      toast.success("Customer added");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not add");
    } finally {
      setAdding(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] gap-0 overflow-hidden p-0 sm:max-w-md">
        <DialogHeader className="border-b p-4">
          <DialogTitle>Select customer</DialogTitle>
        </DialogHeader>
        <div className="border-b p-3">
          <Input
            placeholder="Search by name or phone…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="h-11"
          />
        </div>
        <div className="max-h-[40vh] overflow-y-auto">
          {filtered.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted-foreground">No matches</p>
          ) : (
            <ul className="divide-y">
              {filtered.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => onSelect(c.id)}
                    className={cn(
                      "flex w-full items-center justify-between px-4 py-3 text-left hover:bg-accent",
                      selectedId === c.id && "bg-accent",
                    )}
                  >
                    <div>
                      <div className="text-sm font-medium">{c.name}</div>
                      <div className="text-xs text-muted-foreground">{c.phone || "no phone"}</div>
                    </div>
                    {Number(c.balance_due) > 0 && (
                      <span className="text-xs font-medium text-destructive tabular-nums">
                        ₹{formatINR(c.balance_due)}
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="space-y-2 border-t bg-muted/30 p-4">
          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Add new customer
          </div>
          <Input
            placeholder="Name"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="h-11"
          />
          <Input
            placeholder="Phone (10 digits)"
            value={newPhone}
            onChange={(e) => setNewPhone(e.target.value)}
            className="h-11"
            inputMode="tel"
          />
          <Button onClick={addCustomer} disabled={adding} className="w-full">
            <Plus className="mr-1.5 h-4 w-4" />
            {adding ? "Adding…" : "Add & select"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
