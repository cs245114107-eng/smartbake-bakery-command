import { useEffect } from "react";
import { Outlet, createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  BarChart3,
  Boxes,
  ChefHat,
  Cookie,
  Flame,
  LayoutDashboard,
  Settings,
  ShoppingBag,
  Trash2,
  Users,
  Wheat,
} from "lucide-react";

import { BakeryLoader } from "@/components/Logo";
import { useStore } from "@/context/StoreContext";
import { AppShell, type NavItem } from "@/layouts/AppShell";

export const Route = createFileRoute("/admin")({
  component: AdminLayout,
});

const nav: NavItem[] = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { to: "/admin/materials", label: "Raw Materials", icon: Wheat },
];

function AdminLayout() {
  const { ready, session, data } = useStore();
  const navigate = useNavigate();
  const allowed = session?.role === "admin";

  // Only the Admin / Manager role may open these modules.
  useEffect(() => {
    if (ready && !allowed) void navigate({ to: session ? "/worker" : "/", replace: true });
  }, [ready, allowed, session, navigate]);

  if (!ready || !allowed) return <BakeryLoader />;

  return (
    <AppShell nav={nav} roleLabel="Admin / Manager" userName={data.settings.managerName || "Manager"}>
      <Outlet />
    </AppShell>
  );
}
