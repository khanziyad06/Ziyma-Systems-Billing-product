import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { Home, Receipt, Users, BarChart3, Settings, LogOut, Plus } from "lucide-react";
import type { ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

type Tab = {
  to: "/" | "/customers" | "/bills/new" | "/reports" | "/settings";
  label: string;
  icon: typeof Home;
  exact: boolean;
  primary?: boolean;
};

const tabs: Tab[] = [
  { to: "/", label: "Home", icon: Home, exact: true },
  { to: "/customers", label: "Customers", icon: Users, exact: false },
  { to: "/bills/new", label: "New", icon: Plus, exact: false, primary: true },
  { to: "/reports", label: "Reports", icon: BarChart3, exact: false },
  { to: "/settings", label: "Settings", icon: Settings, exact: false },
];

export function AppShell({ children, title }: { children: ReactNode; title?: string }) {
  const location = useLocation();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const signOut = async () => {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };

  return (
    <div className="flex min-h-[100dvh] flex-col bg-background">
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-background/95 px-4 py-3 backdrop-blur">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
            <Receipt className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-bold leading-none">Ziyma Systems</div>
            {title && <div className="mt-0.5 text-xs text-muted-foreground">{title}</div>}
          </div>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={signOut}
          className="text-muted-foreground"
          aria-label="Sign out"
        >
          <LogOut className="h-4 w-4" />
        </Button>
      </header>

      <main className="flex-1 pb-24">{children}</main>

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <div className="mx-auto grid max-w-lg grid-cols-5">
          {tabs.map((t) => {
            const active = t.exact
              ? location.pathname === t.to
              : location.pathname.startsWith(t.to);
            const Icon = t.icon;
            if (t.primary) {
              return (
                <Link key={t.to} to={t.to} className="flex items-center justify-center py-1">
                  <span className="flex h-14 w-14 -translate-y-3 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30 ring-4 ring-background">
                    <Icon className="h-6 w-6" strokeWidth={2.5} />
                  </span>
                </Link>
              );
            }
            return (
              <Link
                key={t.to}
                to={t.to}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium transition-colors",
                  active ? "text-primary" : "text-muted-foreground",
                )}
              >
                <Icon className="h-5 w-5" />
                <span>{t.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
