import { useState, type ReactNode } from "react";
import { Link, useNavigate, type LinkProps } from "@tanstack/react-router";
import { Bell, LogOut, Menu, X, type LucideIcon } from "lucide-react";
import { toast } from "sonner";

import { Logo } from "@/components/Logo";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useStore } from "@/context/StoreContext";
import { useAlerts } from "@/hooks/use-alerts";
import { cn } from "@/lib/utils";
import { parseISO } from "@/utils/format";

export interface NavItem {
  to: NonNullable<LinkProps["to"]>;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
}

export function AppShell({
  nav,
  roleLabel,
  userName,
  children,
}: {
  nav: NavItem[];
  roleLabel: string;
  userName: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const { logout, today } = useStore();
  const navigate = useNavigate();
  const alerts = useAlerts();
  const initials = userName
    .split(" ")
    .map((part) => part[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const handleLogout = () => {
    logout();
    toast.success("You have been logged out.");
    void navigate({ to: "/" });
  };

  return (
    <div className="min-h-screen bg-background">
      {open && (
        <button
          type="button"
          aria-label="Close menu"
          className="no-print fixed inset-0 z-30 bg-chocolate/50 lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      <aside
        className={cn(
          "no-print bg-gradient-chocolate fixed inset-y-0 left-0 z-40 flex w-64 flex-col text-sidebar-foreground transition-transform duration-200 lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex items-center justify-between px-5 pb-4 pt-5">
          <Logo />
          <button
            type="button"
            aria-label="Close menu"
            className="cursor-pointer rounded-lg p-1.5 hover:bg-sidebar-accent lg:hidden"
            onClick={() => setOpen(false)}
          >
            <X className="size-5" />
          </button>
        </div>
        <p className="px-5 pb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-sidebar-foreground/55">
          {roleLabel}
        </p>
        <nav aria-label="Main" className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
          {nav.map((item) => (
            <Link
              key={item.label}
              to={item.to}
              activeOptions={{ exact: item.exact ?? false }}
              onClick={() => setOpen(false)}
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              activeProps={{
                className: "bg-gradient-warm text-sidebar-primary-foreground shadow-warm hover:text-sidebar-primary-foreground",
              }}
            >
              <item.icon className="size-[18px] shrink-0" />
              <span className="truncate">{item.label}</span>
            </Link>
          ))}
        </nav>
        <div className="border-t border-sidebar-border p-3">
          <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-xl bg-sidebar-accent/60 p-2.5">
            <span className="grid size-9 place-items-center rounded-full bg-orange text-sm font-bold text-primary-foreground">
              {initials}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{userName}</p>
              <p className="truncate text-xs text-sidebar-foreground/65">{roleLabel}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-2 flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          >
            <LogOut className="size-[18px]" />
            Logout
          </button>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="no-print sticky top-0 z-20 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 border-b border-border bg-background/90 px-4 py-3 backdrop-blur-sm sm:px-6">
          <button
            type="button"
            aria-label="Open menu"
            className="cursor-pointer rounded-xl border border-border bg-card p-2 lg:hidden"
            onClick={() => setOpen(true)}
          >
            <Menu className="size-5" />
          </button>
          <div className="hidden lg:block" />
          <p className="truncate text-sm text-muted-foreground">
            {today &&
              parseISO(today).toLocaleDateString("en-IN", {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
          </p>
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-label={`Notifications (${alerts.length})`}
                className="relative cursor-pointer rounded-xl border border-border bg-card p-2 transition-colors hover:bg-accent"
              >
                <Bell className="size-5" />
                {alerts.length > 0 && (
                  <span className="absolute -right-1.5 -top-1.5 grid min-w-5 place-items-center rounded-full bg-orange px-1 text-[11px] font-bold text-primary-foreground">
                    {alerts.length}
                  </span>
                )}
              </button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-80 rounded-2xl p-0">
              <p className="border-b border-border px-4 py-3 font-display text-base font-semibold">
                Notifications
              </p>
              <ul className="max-h-80 divide-y divide-border overflow-y-auto">
                {alerts.length === 0 && (
                  <li className="px-4 py-6 text-center text-sm text-muted-foreground">
                    All good. Nothing needs your attention.
                  </li>
                )}
                {alerts.map((a) => (
                  <li key={a.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 px-4 py-3">
                    <span
                      className={cn(
                        "mt-1.5 size-2 rounded-full",
                        a.tone === "danger" ? "bg-destructive" : "bg-warning",
                      )}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{a.title}</p>
                      <p className="text-xs text-muted-foreground">{a.detail}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </PopoverContent>
          </Popover>
        </header>
        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6">{children}</main>
      </div>
    </div>
  );
}
