import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { BillPreview } from "@/components/BillPreview";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { MessageCircle, Download, FileDown, ArrowLeft, Info, Pencil } from "lucide-react";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import { normalizePhone } from "@/lib/format";
import { toast } from "sonner";

const padBillNo = (n: number | undefined) => String(n ?? 0).padStart(4, "0");

export const Route = createFileRoute("/_authenticated/bills/$id")({
  component: BillView,
});

function BillView() {
  const { id } = Route.useParams();
  const previewRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["bill", id],
    queryFn: async () => {
      const [{ data: bill, error }, { data: items }, { data: shop }] = await Promise.all([
        supabase.from("bills").select("*, customers(name, phone)").eq("id", id).single(),
        supabase.from("bill_items").select("*").eq("bill_id", id).order("sr_no"),
        supabase.from("shopkeepers").select("*").single(),
      ]);
      if (error) throw error;
      return { bill, items: items ?? [], shop };
    },
  });

  /**
   * Clone the bill preview into an off-screen container with all computed
   * styles resolved to inline rgb(). This ensures html2canvas never
   * encounters oklab/oklch values that it cannot parse.
   */
  const generateCanvas = async () => {
    if (!previewRef.current) return null;

    // 1. Deep-clone the preview node
    const clone = previewRef.current.cloneNode(true) as HTMLElement;

    // 2. Resolve every element's computed styles to inline styles (rgb only)
    const resolveStyles = (source: Element, target: HTMLElement) => {
      const computed = window.getComputedStyle(source);
      // Only copy visually-relevant properties to keep it lightweight
      const props = [
        "color",
        "backgroundColor",
        "borderColor",
        "borderTopColor",
        "borderRightColor",
        "borderBottomColor",
        "borderLeftColor",
        "outlineColor",
        "boxShadow",
        "textDecorationColor",
        "caretColor",
        "columnRuleColor",
      ];
      for (const prop of props) {
        const val = computed.getPropertyValue(prop);
        if (val && val !== "none" && val !== "initial") {
          target.style.setProperty(prop, val);
        }
      }
      // Recurse into children
      const sourceChildren = source.children;
      const targetChildren = target.children;
      for (let i = 0; i < sourceChildren.length; i++) {
        resolveStyles(sourceChildren[i], targetChildren[i] as HTMLElement);
      }
    };
    resolveStyles(previewRef.current, clone);

    // 3. Place clone off-screen so html2canvas can render it
    clone.style.position = "fixed";
    clone.style.left = "-9999px";
    clone.style.top = "0";
    document.body.appendChild(clone);

    try {
      const canvas = await html2canvas(clone, {
        scale: 2,
        backgroundColor: "#fffbeb",
        useCORS: true,
        logging: false,
      });
      return canvas;
    } finally {
      document.body.removeChild(clone);
    }
  };

  const downloadImage = async () => {
    setBusy(true);
    try {
      const canvas = await generateCanvas();
      if (!canvas) return;
      const link = document.createElement("a");
      link.download = `bill-${padBillNo(data?.bill.bill_number)}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
      toast.success("Image downloaded");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not download");
    } finally {
      setBusy(false);
    }
  };

  const downloadPDF = async () => {
    setBusy(true);
    try {
      const canvas = await generateCanvas();
      if (!canvas) return;
      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const ratio = canvas.height / canvas.width;
      const imgW = pageW - 40;
      const imgH = Math.min(imgW * ratio, pageH - 40);
      pdf.addImage(imgData, "PNG", 20, 20, imgW, imgH);
      pdf.save(`bill-${padBillNo(data?.bill.bill_number)}.pdf`);
      toast.success("PDF downloaded");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not download");
    } finally {
      setBusy(false);
    }
  };

  const sendWhatsApp = async () => {
    const phone = data?.bill.customers?.phone;
    if (!phone) return toast.error("This customer has no phone number");

    setBusy(true);
    try {
      const canvas = await generateCanvas();
      if (!canvas) return;

      // Convert canvas to a Blob for sharing
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("Could not generate image");

      const fileName = `bill-${padBillNo(data?.bill.bill_number)}.png`;
      const file = new File([blob], fileName, { type: "image/png" });

      // Use Web Share API to directly share the image (works on mobile)
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `Bill #${padBillNo(data?.bill.bill_number)}`,
          text: `Namaste! Here is your bill #${padBillNo(data?.bill.bill_number)} from ${data?.shop?.shop_name ?? "us"}.`,
        });
        toast.success("Shared successfully");
      } else {
        // Fallback: download image then open WhatsApp chat
        const link = document.createElement("a");
        link.download = fileName;
        link.href = canvas.toDataURL("image/png");
        link.click();

        const num = normalizePhone(phone);
        const text = encodeURIComponent(
          `Namaste! Here is your bill #${padBillNo(data?.bill.bill_number)} from ${data?.shop?.shop_name ?? "us"}.`,
        );
        window.open(`https://wa.me/${num}?text=${text}`, "_blank");
        toast.info("Attach the downloaded image in the WhatsApp chat");
      }
    } catch (e) {
      // User cancelled the share sheet — not an error
      if (e instanceof Error && e.name === "AbortError") return;
      toast.error(e instanceof Error ? e.message : "Could not share");
    } finally {
      setBusy(false);
    }
  };

  if (isLoading) {
    return (
      <AppShell title="Bill">
        <div className="p-4 text-center text-sm text-muted-foreground">Loading…</div>
      </AppShell>
    );
  }
  if (!data?.bill || !data?.shop) {
    return (
      <AppShell title="Bill">
        <div className="p-4 text-center text-sm text-muted-foreground">Bill not found</div>
      </AppShell>
    );
  }

  return (
    <AppShell title={`Bill #${padBillNo(data.bill.bill_number)}`}>
      <div className="mx-auto max-w-lg space-y-4 p-4">
        <div className="flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" /> Dashboard
          </Link>
          <Link
            to="/bills/$id/edit"
            params={{ id: data.bill.id }}
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <Pencil className="h-4 w-4" /> Edit Bill
          </Link>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <Button
            onClick={sendWhatsApp}
            className="col-span-3 h-12 bg-[#25D366] text-white hover:bg-[#20b856]"
            disabled={busy}
          >
            <MessageCircle className="mr-2 h-5 w-5" /> Send on WhatsApp
          </Button>
          <Button variant="outline" onClick={downloadImage} disabled={busy}>
            <Download className="mr-1.5 h-4 w-4" /> Image
          </Button>
          <Button variant="outline" onClick={downloadPDF} disabled={busy} className="col-span-2">
            <FileDown className="mr-1.5 h-4 w-4" /> Download PDF
          </Button>
        </div>

        <Card className="flex items-start gap-2 border-warning/40 bg-warning/10 p-3 text-xs text-warning-foreground">
          <Info className="mt-0.5 h-4 w-4 flex-shrink-0" />
          <span>
            On mobile, tapping "Send on WhatsApp" will open your share sheet so you can pick
            WhatsApp and send the bill image directly. On desktop, the image will download and
            WhatsApp Web will open — attach the image manually.
          </span>
        </Card>

        {/* Render at a scale that fits on mobile; canvas still exports at full width */}
        <div className="overflow-x-auto rounded-lg border bg-muted/30 p-2">
          <div
            className="origin-top-left"
            style={{ transform: "scale(0.5)", width: 720, height: "auto" }}
          >
            <BillPreview
              ref={previewRef}
              shop={data.shop}
              bill={{
                bill_number: data.bill.bill_number,
                bill_date: data.bill.bill_date,
                customer_name: data.bill.customers?.name ?? "",
                items: data.items.map((it) => ({
                  sr_no: it.sr_no,
                  particular_code_snapshot: it.particular_code_snapshot,
                  quantity: Number(it.quantity),
                  rate: Number(it.rate),
                  amount: Number(it.amount),
                })),
                subtotal: Number(data.bill.subtotal),
                advance_paid: Number(data.bill.advance_paid),
                previous_balance: Number(data.bill.previous_balance),
                new_balance: Number(data.bill.new_balance),
              }}
            />
          </div>
          <div style={{ height: 0 }} className="overflow-hidden">
            {/* Nothing — the visible one above is the exported ref target */}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
