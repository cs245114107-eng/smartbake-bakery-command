import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Eye, EyeOff, HardHat, LogIn, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

import loginArt from "@/assets/bakery-login.jpg.asset.json";
import { FormError, TextInput } from "@/components/common";
import { BakeryLoader, Logo, LogoMark } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { useStore } from "@/context/StoreContext";
import { DEMO_CREDENTIALS } from "@/data/seed";
import type { Role } from "@/data/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Login | SmartBake Smart Bakery Production Management System" },
      {
        name: "description",
        content:
          "Sign in to SmartBake as Admin / Manager or Worker to manage bakery production, stock, sales, waste and salaries.",
      },
      { property: "og:title", content: "SmartBake | Smart Bakery Production Management System" },
      {
        property: "og:description",
        content: "One login for bakery managers and workers: production, stock, sales and salaries.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LoginPage,
});

const roles: { value: Role; label: string; detail: string; icon: typeof ShieldCheck }[] = [
  { value: "admin", label: "Admin / Manager", detail: "Runs the whole bakery", icon: ShieldCheck },
  { value: "worker", label: "Worker", detail: "Tasks, stock and salary", icon: HardHat },
];

function LoginPage() {
  const { ready, session, login } = useStore();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role | "">("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (ready && session) {
      void navigate({ to: session.role === "admin" ? "/admin" : "/worker", replace: true });
    }
  }, [ready, session, navigate]);

  if (!ready || session) return <BakeryLoader />;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!username.trim()) return setError("Enter your username.");
    if (!password) return setError("Enter your password.");
    if (password.length < 6) return setError("Password must have at least 6 characters.");
    if (!role) return setError("Choose whether you are logging in as Admin / Manager or Worker.");
    const result = login(username, password, role);
    if (!result.ok) return setError(result.error);
    setError("");
    toast.success(role === "admin" ? "Welcome back, Manager!" : "Welcome back!");
    return undefined;
  };

  const fill = (r: Role) => {
    setRole(r);
    setUsername(DEMO_CREDENTIALS[r].username);
    setPassword(DEMO_CREDENTIALS[r].password);
    setError("");
  };

  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-[1.05fr_1fr]">
      <section className="relative isolate hidden overflow-hidden text-cream lg:flex lg:flex-col lg:justify-between lg:p-12">
        <img
          src={loginArt.url}
          alt="Shelves of fresh bread, cakes and pastries beside a brick oven"
          width={1152}
          height={1440}
          fetchPriority="high"
          className="absolute inset-0 -z-20 size-full object-cover"
        />
        <div className="absolute inset-0 -z-10 bg-linear-to-b from-chocolate/85 via-chocolate/35 to-chocolate/90" />
        <Logo />
        <div>
          <h1 className="max-w-md text-4xl font-semibold leading-tight">
            Smart Bakery Production Management System
          </h1>
          <p className="mt-3 max-w-md text-cream/85">
            Plan tomorrow's bake from yesterday's sales, track every batch from dough to shelf, and
            never run out of maida again.
          </p>
          <ul className="mt-6 flex flex-wrap gap-2 text-sm">
            {["Smart production planning", "Batch tracking", "Automatic stock", "Expiry alerts"].map(
              (f) => (
                <li key={f} className="rounded-full bg-cream/15 px-3 py-1.5 backdrop-blur-sm">
                  {f}
                </li>
              ),
            )}
          </ul>
        </div>
      </section>

      <section className="bg-flour flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-6 flex flex-col items-center text-center lg:hidden">
            <LogoMark className="size-16" />
            <p className="mt-3 font-display text-3xl font-semibold">
              Smart<span className="text-orange">Bake</span>
            </p>
            <p className="text-sm text-muted-foreground">Smart Bakery Production Management System</p>
          </div>

          <div className="rounded-3xl border border-border bg-card p-6 shadow-soft sm:p-8">
            <h2 className="text-2xl font-semibold">Welcome back</h2>
            <p className="mt-1 text-sm text-muted-foreground">Log in to start today's bake.</p>

            <form onSubmit={submit} noValidate className="mt-6 space-y-4">
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">Username</span>
                <TextInput
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  placeholder="Enter your username"
                />
              </label>

              <div>
                <label htmlFor="password" className="mb-1.5 block text-sm font-medium">
                  Password
                </label>
                <div className="relative">
                  <TextInput
                    id="password"
                    type={show ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    className="pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShow((s) => !s)}
                    aria-label={show ? "Hide password" : "Show password"}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-lg p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                  >
                    {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </div>

              <fieldset>
                <legend className="mb-1.5 text-sm font-medium">Login as</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {roles.map((r) => (
                    <label
                      key={r.value}
                      className={cn(
                        "grid cursor-pointer grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-2xl border p-3 transition-colors",
                        role === r.value
                          ? "border-orange bg-orange/10"
                          : "border-border hover:bg-accent/60",
                      )}
                    >
                      <input
                        type="radio"
                        name="role"
                        value={r.value}
                        checked={role === r.value}
                        onChange={() => setRole(r.value)}
                        className="sr-only"
                      />
                      <span
                        className={cn(
                          "grid size-9 place-items-center rounded-xl",
                          role === r.value ? "bg-orange text-primary-foreground" : "bg-secondary",
                        )}
                      >
                        <r.icon className="size-[18px]" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold">{r.label}</span>
                        <span className="block truncate text-xs text-muted-foreground">{r.detail}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <FormError message={error} />

              <Button type="submit" size="lg" className="bg-gradient-warm h-11 w-full rounded-xl shadow-warm">
                <LogIn /> Login
              </Button>
            </form>

            <div className="mt-6 rounded-2xl bg-secondary/70 p-4 text-sm">
              <p className="font-semibold">Demo credentials</p>
              <div className="mt-2 space-y-2">
                {roles.map((r) => (
                  <div key={r.value} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                    <p className="min-w-0 text-muted-foreground">
                      <span className="font-medium text-foreground">{r.label}:</span>{" "}
                      {DEMO_CREDENTIALS[r.value].username} / {DEMO_CREDENTIALS[r.value].password}
                    </p>
                    <Button type="button" variant="outline" size="sm" onClick={() => fill(r.value)}>
                      Use {r.value === "admin" ? "manager" : "worker"} demo
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <p className="mt-5 text-center text-xs text-muted-foreground">
            MERN project · React.js · Node.js + Express.js · MongoDB · REST API · JWT
          </p>
        </div>
      </section>
    </div>
  );
}
