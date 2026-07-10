import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import Papa from "papaparse";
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
import { Textarea } from "@/components/ui/textarea";
import { Plus, Upload, Search } from "lucide-react";
import { formatINR } from "@/lib/format";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/customers")({
  component: CustomersPage,
});

function CustomersPage() {
  const [q, setQ] = useState("");

  const { data: customers } = useQuery({
    queryKey: ["customers"],
    queryFn: async () => {
      const { data } = await supabase
        .from("customers")
        .select("id, name, phone, balance_due")
        .order("name");
      return data ?? [];
    },
  });

  const filtered = useMemo(() => {
    if (!q.trim()) return customers ?? [];
    const s = q.toLowerCase();
    return (customers ?? []).filter((c) => c.name.toLowerCase().includes(s) || c.phone.includes(s));
  }, [customers, q]);

  return (
    <AppShell title="Customers">
      <div className="mx-auto max-w-lg space-y-3 p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search name or phone…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="h-11 pl-9"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <AddCustomerDialog />
          <ImportCsvDialog />
        </div>

        <Card className="overflow-hidden">
          {filtered.length === 0 ? (
            <p className="p-8 text-center text-sm text-muted-foreground">No customers yet.</p>
          ) : (
            <ul className="divide-y">
              {filtered.map((c) => (
                <li key={c.id}>
                  <Link
                    to="/customers/$id"
                    params={{ id: c.id }}
                    className="flex items-center justify-between px-4 py-3 hover:bg-accent"
                  >
                    <div>
                      <div className="text-sm font-medium">{c.name}</div>
                      <div className="text-xs text-muted-foreground">{c.phone || "no phone"}</div>
                    </div>
                    <div
                      className={cn(
                        "text-sm font-semibold tabular-nums",
                        Number(c.balance_due) > 0 ? "text-destructive" : "text-success",
                      )}
                    >
                      {Number(c.balance_due) > 0 ? `₹${formatINR(c.balance_due)}` : "settled"}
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

function AddCustomerDialog() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);
  const qc = useQueryClient();

  const save = async () => {
    if (!name.trim()) return toast.error("Name required");
    setSaving(true);
    try {
      const { data: u } = await supabase.auth.getUser();
      const uid = u.user?.id;
      if (!uid) throw new Error("Not signed in");
      const { error } = await supabase
        .from("customers")
        .insert({ shopkeeper_id: uid, name: name.trim(), phone: phone.trim() });
      if (error) throw error;
      qc.invalidateQueries({ queryKey: ["customers"] });
      toast.success("Customer added");
      setOpen(false);
      setName("");
      setPhone("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not add");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="h-11">
          <Plus className="mr-1.5 h-4 w-4" /> Add customer
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Add customer</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Phone</Label>
            <Input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              inputMode="tel"
              placeholder="10-digit mobile"
            />
          </div>
        </div>
        <DialogFooter>
          <Button onClick={save} disabled={saving}>
            {saving ? "Saving…" : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ImportCsvDialog() {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();

  const runImport = async () => {
    if (!text.trim()) return toast.error("Paste CSV first");
    setBusy(true);
    try {
      const parsed = Papa.parse<Record<string, string>>(text.trim(), {
        header: true,
        skipEmptyLines: true,
      });
      const { data: u } = await supabase.auth.getUser();
      const uid = u.user?.id;
      if (!uid) throw new Error("Not signed in");
      const rows = parsed.data
        .map((r) => {
          const name = (r.name || r.Name || "").trim();
          const phone = (r.phone || r.Phone || "").trim();
          return name ? { shopkeeper_id: uid, name, phone } : null;
        })
        .filter(Boolean) as { shopkeeper_id: string; name: string; phone: string }[];
      if (rows.length === 0) throw new Error("No valid rows found");
      const { error } = await supabase.from("customers").insert(rows);
      if (error) throw error;
      qc.invalidateQueries({ queryKey: ["customers"] });
      toast.success(`Imported ${rows.length} customers`);
      setOpen(false);
      setText("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Import failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="h-11">
          <Upload className="mr-1.5 h-4 w-4" /> Import CSV
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Import customers (CSV)</DialogTitle>
        </DialogHeader>
        <p className="text-xs text-muted-foreground">
          First row must be headers: <code className="rounded bg-muted px-1">name,phone</code>
        </p>
        <Textarea
          rows={8}
          placeholder={"name,phone\nKasim Bhai,9198765XXXXX\nSaurabh Bhai,9198765XXXXX"}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <DialogFooter>
          <Button onClick={runImport} disabled={busy}>
            {busy ? "Importing…" : "Import"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
