import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { LogOut, RotateCcw } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog, Field, FormError, PageHeader, Panel, TextInput } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useStore } from "@/context/StoreContext";
import { pageHead } from "@/utils/head";

export const Route = createFileRoute("/admin/settings")({
  head: () => pageHead("Settings", "Bakery details, user profile, password, notification settings and logout."),
  component: SettingsPage,
});

function SettingsPage() {
  const { data, session, saveSettings, changePassword, resetData, logout } = useStore();
  const navigate = useNavigate();
  const { settings } = data;
  const [bakery, setBakery] = useState({ bakeryName: settings.bakeryName, address: settings.address, phone: settings.phone });
  const [profile, setProfile] = useState({ managerName: settings.managerName, managerEmail: settings.managerEmail });
  const [bakeryError, setBakeryError] = useState("");
  const [profileError, setProfileError] = useState("");
  const [password, setPassword] = useState({ current: "", next: "", confirm: "" });
  const [passwordError, setPasswordError] = useState("");
  const [resetting, setResetting] = useState(false);

  // Keep the forms in step when the sample data is reset.
  useEffect(() => {
    setBakery({ bakeryName: settings.bakeryName, address: settings.address, phone: settings.phone });
    setProfile({ managerName: settings.managerName, managerEmail: settings.managerEmail });
  }, [settings.bakeryName, settings.address, settings.phone, settings.managerName, settings.managerEmail]);

  const submitBakery = (e: FormEvent) => {
    e.preventDefault();
    if (!bakery.bakeryName.trim()) return setBakeryError("Enter the bakery name.");
    if (!/^[0-9 +-]{10,15}$/.test(bakery.phone.trim())) return setBakeryError("Enter a valid contact number with at least 10 digits.");
    setBakeryError("");
    saveSettings({ bakeryName: bakery.bakeryName.trim(), address: bakery.address.trim(), phone: bakery.phone.trim() });
    toast.success("Bakery details saved.");
  };

  const submitProfile = (e: FormEvent) => {
    e.preventDefault();
    if (!profile.managerName.trim()) return setProfileError("Enter your name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.managerEmail.trim())) return setProfileError("Enter a valid email address.");
    setProfileError("");
    saveSettings({ managerName: profile.managerName.trim(), managerEmail: profile.managerEmail.trim() });
    toast.success("Profile saved.");
  };

  const submitPassword = (e: FormEvent) => {
    e.preventDefault();
    if (password.next !== password.confirm) return setPasswordError("The new password and its confirmation do not match.");
    const result = changePassword(password.current, password.next);
    if (!result.ok) return setPasswordError(result.error);
    setPasswordError("");
    setPassword({ current: "", next: "", confirm: "" });
    toast.success("Password changed. Use the new password next time you log in.");
  };

  const notifications = [
    { key: "notifyLowStock", label: "Low stock alerts", detail: "Raw materials and finished products at or below their minimum level." },
    { key: "notifyExpiry", label: "Expiry alerts", detail: "Batches that have expired or expire within a day." },
    { key: "notifySalary", label: "Pending salary reminders", detail: "Salaries that are still to be paid." },
  ] as const;

  return (
    <>
      <PageHeader title="Settings" subtitle="Bakery details, your profile, password and notifications.">
        <Button
          variant="outline"
          onClick={() => {
            logout();
            toast.success("You have been logged out.");
            void navigate({ to: "/" });
          }}
        >
          <LogOut /> Logout
        </Button>
      </PageHeader>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Bakery Details">
          <form onSubmit={submitBakery} noValidate className="space-y-4">
            <Field label="Bakery name">
              <TextInput value={bakery.bakeryName} onChange={(e) => setBakery((b) => ({ ...b, bakeryName: e.target.value }))} />
            </Field>
            <Field label="Address">
              <TextInput value={bakery.address} onChange={(e) => setBakery((b) => ({ ...b, address: e.target.value }))} />
            </Field>
            <Field label="Contact number">
              <TextInput type="tel" value={bakery.phone} onChange={(e) => setBakery((b) => ({ ...b, phone: e.target.value }))} />
            </Field>
            <FormError message={bakeryError} />
            <Button type="submit">Save bakery details</Button>
          </form>
        </Panel>

        <Panel title="User Profile" subtitle={`Logged in as ${session?.username ?? "admin"} · Admin / Manager`}>
          <form onSubmit={submitProfile} noValidate className="space-y-4">
            <Field label="Your name">
              <TextInput value={profile.managerName} onChange={(e) => setProfile((p) => ({ ...p, managerName: e.target.value }))} />
            </Field>
            <Field label="Email">
              <TextInput type="email" value={profile.managerEmail} onChange={(e) => setProfile((p) => ({ ...p, managerEmail: e.target.value }))} />
            </Field>
            <FormError message={profileError} />
            <Button type="submit">Save profile</Button>
          </form>
        </Panel>

        <Panel title="Change Password">
          <form onSubmit={submitPassword} noValidate className="space-y-4">
            <Field label="Current password">
              <TextInput type="password" autoComplete="current-password" value={password.current} onChange={(e) => setPassword((p) => ({ ...p, current: e.target.value }))} />
            </Field>
            <Field label="New password" hint="At least 6 characters">
              <TextInput type="password" autoComplete="new-password" value={password.next} onChange={(e) => setPassword((p) => ({ ...p, next: e.target.value }))} />
            </Field>
            <Field label="Confirm new password">
              <TextInput type="password" autoComplete="new-password" value={password.confirm} onChange={(e) => setPassword((p) => ({ ...p, confirm: e.target.value }))} />
            </Field>
            <FormError message={passwordError} />
            <Button type="submit">Change password</Button>
          </form>
        </Panel>

        <div className="space-y-6">
          <Panel title="Notification Settings" subtitle="Choose what appears under the bell at the top.">
            <ul className="divide-y divide-border">
              {notifications.map((n) => (
                <li key={n.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-3">
                  <div className="min-w-0">
                    <p id={`label-${n.key}`} className="text-sm font-medium">{n.label}</p>
                    <p className="text-xs text-muted-foreground">{n.detail}</p>
                  </div>
                  <Switch
                    aria-labelledby={`label-${n.key}`}
                    checked={settings[n.key]}
                    onCheckedChange={(checked) => {
                      saveSettings({ [n.key]: checked });
                      toast.success(`${n.label} turned ${checked ? "on" : "off"}.`);
                    }}
                  />
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title="Sample Data" subtitle="Put back the original demo records. Everything you added is removed.">
            <Button variant="outline" onClick={() => setResetting(true)}>
              <RotateCcw /> Reset sample data
            </Button>
          </Panel>
        </div>
      </div>

      <ConfirmDialog
        open={resetting}
        title="Reset sample data?"
        message="All materials, products, batches, sales, waste, workers and settings go back to the original demo data, including the passwords."
        confirmLabel="Reset"
        onClose={() => setResetting(false)}
        onConfirm={() => {
          resetData();
          setResetting(false);
          toast.success("Sample data restored.");
        }}
      />
    </>
  );
}
