import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Plus, X, Save } from "lucide-react";

export const Route = createFileRoute("/_authenticated/settings")({
  component: Settings,
});

function Settings() {
  const qc = useQueryClient();
  const { data: shop } = useQuery({
    queryKey: ["shop"],
    queryFn: async () => {
      const { data } = await supabase.from("shopkeepers").select("*").single();
      return data;
    },
  });
  const { data: particulars } = useQuery({
    queryKey: ["particulars-all"],
    queryFn: async () => {
      const { data } = await supabase.from("particulars").select("id, code, active").order("code");
      return data ?? [];
    },
  });

  const [form, setForm] = useState({
    shop_name: "",
    tagline: "",
    address: "",
    phone_primary: "",
    phone_secondary: "",
    shop_no: "",
    footer_text: "",
  });
  const [saving, setSaving] = useState(false);
  const [newCode, setNewCode] = useState("");

  useEffect(() => {
    if (shop)
      setForm({
        shop_name: shop.shop_name ?? "",
        tagline: shop.tagline ?? "",
        address: shop.address ?? "",
        phone_primary: shop.phone_primary ?? "",
        phone_secondary: shop.phone_secondary ?? "",
        shop_no: shop.shop_no ?? "",
        footer_text: shop.footer_text ?? "",
      });
  }, [shop]);

  const saveShop = async () => {
    setSaving(true);
    try {
      const { data: u } = await supabase.auth.getUser();
      const uid = u.user?.id;
      if (!uid) throw new Error("Not signed in");
      const { error } = await supabase.from("shopkeepers").update(form).eq("id", uid);
      if (error) throw error;
      qc.invalidateQueries({ queryKey: ["shop"] });
      qc.invalidateQueries({ queryKey: ["dashboard-stats"] });
      toast.success("Shop details saved");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save");
    } finally {
      setSaving(false);
    }
  };

  const addParticular = async () => {
    if (!newCode.trim()) return;
    try {
      const { data: u } = await supabase.auth.getUser();
      const uid = u.user?.id;
      if (!uid) throw new Error("Not signed in");
      const { error } = await supabase
        .from("particulars")
        .insert({ shopkeeper_id: uid, code: newCode.trim() });
      if (error) throw error;
      qc.invalidateQueries({ queryKey: ["particulars-all"] });
      qc.invalidateQueries({ queryKey: ["particulars"] });
      setNewCode("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Already exists?");
    }
  };

  const toggle = async (id: string, active: boolean) => {
    const { error } = await supabase.from("particulars").update({ active: !active }).eq("id", id);
    if (error) toast.error(error.message);
    else {
      qc.invalidateQueries({ queryKey: ["particulars-all"] });
      qc.invalidateQueries({ queryKey: ["particulars"] });
    }
  };

  return (
    <AppShell title="Settings">
      <div className="mx-auto max-w-lg space-y-4 p-4">
        <Card className="space-y-3 p-4">
          <h3 className="text-sm font-semibold">Shop details (shown on every bill)</h3>
          <Field label="Shop name">
            <Input
              value={form.shop_name}
              onChange={(e) => setForm({ ...form, shop_name: e.target.value })}
              className="h-11"
            />
          </Field>
          <Field label="Tagline">
            <Input
              value={form.tagline}
              onChange={(e) => setForm({ ...form, tagline: e.target.value })}
              placeholder="Manufacture & Wholesaler Of: ..."
              className="h-11"
            />
          </Field>
          <Field label="Shop number">
            <Input
              value={form.shop_no}
              onChange={(e) => setForm({ ...form, shop_no: e.target.value })}
              className="h-11"
            />
          </Field>
          <Field label="Address">
            <Textarea
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              rows={2}
            />
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Primary phone">
              <Input
                value={form.phone_primary}
                onChange={(e) => setForm({ ...form, phone_primary: e.target.value })}
                inputMode="tel"
                className="h-11"
              />
            </Field>
            <Field label="Secondary phone">
              <Input
                value={form.phone_secondary}
                onChange={(e) => setForm({ ...form, phone_secondary: e.target.value })}
                inputMode="tel"
                className="h-11"
              />
            </Field>
          </div>
          <Field label="Footer text">
            <Textarea
              value={form.footer_text}
              onChange={(e) => setForm({ ...form, footer_text: e.target.value })}
              rows={2}
            />
          </Field>
          <Button onClick={saveShop} disabled={saving} className="w-full">
            <Save className="mr-1.5 h-4 w-4" /> {saving ? "Saving…" : "Save shop details"}
          </Button>
        </Card>

        <Card className="p-4">
          <h3 className="mb-2 text-sm font-semibold">Particulars (item codes)</h3>
          <div className="mb-3 flex gap-2">
            <Input
              value={newCode}
              onChange={(e) => setNewCode(e.target.value)}
              placeholder="New code, e.g. 2XL R"
              className="h-11"
              onKeyDown={(e) => e.key === "Enter" && addParticular()}
            />
            <Button onClick={addParticular} className="h-11">
              <Plus className="h-4 w-4" />
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {particulars?.map((p) => (
              <button
                key={p.id}
                onClick={() => toggle(p.id, p.active)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium uppercase ${
                  p.active
                    ? "border-primary/30 bg-primary/10 text-primary"
                    : "border-border bg-muted text-muted-foreground line-through"
                }`}
              >
                {p.code}
                <X className="h-3 w-3 opacity-60" />
              </button>
            ))}
            {particulars?.length === 0 && (
              <p className="text-sm text-muted-foreground">No particulars yet</p>
            )}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Tap a code to hide it from new bills. Add any code inline while making a bill — it saves
            here automatically.
          </p>
        </Card>
      </div>
    </AppShell>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
    </div>
  );
}
