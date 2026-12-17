import { useEffect } from "react";
import { Outlet, createFileRoute, useNavigate } from "@tanstack/react-router";
import { Boxes, ClipboardList, Flame, Wallet } from "lucide-react";

import { BakeryLoader } from "@/components/Logo";
import { useStore } from "@/context/StoreContext";
import { AppShell, type NavItem } from "@/layouts/AppShell";

export const Route = createFileRoute("/worker")({
  component: WorkerLayout,
});

const nav: NavItem[] = [
  { to: "/worker", label: "My Tasks", icon: ClipboardList, exact: true },
  { to: "/worker/production", label: "Production Status", icon: Flame },
  { to: "/worker/stock", label: "Stock View", icon: Boxes },
  { to: "/worker/salary", label: "My Salary", icon: Wallet },
];

function WorkerLayout() {
  const { ready, session, data } = useStore();
  const navigate = useNavigate();
  const allowed = session?.role === "worker";
  const worker = data.workers.find((w) => w.id === session?.workerId);

  // Workers only ever see these four modules.
  useEffect(() => {
    if (ready && !allowed) void navigate({ to: session ? "/admin" : "/", replace: true });
  }, [ready, allowed, session, navigate]);

  if (!ready || !allowed) return <BakeryLoader />;

  return (
    <AppShell nav={nav} roleLabel="Worker" userName={worker?.name ?? "Worker"}>
      <Outlet />
    </AppShell>
  );
}
