import React, { useRef, useState } from "react";
import { Badge, Button, Card, Icon, IconName, PageHeader, Select, useConfirm, useToast } from "../components/ui";
import { ShortcutList } from "../components/shell/ShortcutsModal";
import { useTheme, ThemePreference } from "../hooks/useTheme";
import { useDailyGoals } from "../hooks/useDailyGoals";
import { useLedgerContext } from "../context/LedgerContext";
import { useAuth } from "../context/AuthContext";
import { exportLedgerJSON } from "../utils/ledger";

const THEMES: { value: ThemePreference; label: string; icon: IconName }[] = [
  { value: "dark", label: "Dark", icon: "moon" },
  { value: "light", label: "Light", icon: "sun" },
  { value: "system", label: "System", icon: "monitor" },
];

function SettingRow({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="settings-row">
      <div className="settings-row__text">
        <div className="settings-row__title">{title}</div>
        {hint && <div className="settings-row__hint">{hint}</div>}
      </div>
      <div className="settings-row__control">{children}</div>
    </div>
  );
}

export function SettingsPage() {
  const { preference, setPreference } = useTheme();
  const { goals, setGoals } = useDailyGoals();
  const { data, setData, soundEnabled, setSoundEnabled, syncState, pendingCount, syncNow } = useLedgerContext();
  const { role, openAuthModal, logout, resetGuestSandbox } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const fileRef = useRef<HTMLInputElement>(null);
  const [syncing, setSyncing] = useState(false);

  const handleExport = () => {
    if (!data) return;
    exportLedgerJSON(data);
    toast.success("Backup downloaded");
  };

  const handleImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const parsed = JSON.parse(e.target?.result as string);
        if (!parsed || !Array.isArray(parsed.tasks)) {
          toast.error("Invalid backup file structure.");
          return;
        }
        const ok = await confirm({
          title: "Restore this backup?",
          body: "Your current local data will be replaced by the contents of the file.",
          confirmLabel: "Restore",
          tone: "danger",
        });
        if (!ok) return;
        setData(parsed);
        toast.success("Backup restored");
      } catch {
        toast.error("Failed to parse backup JSON.");
      }
    };
    reader.readAsText(file);
  };

  const handleSync = async () => {
    setSyncing(true);
    try {
      await syncNow();
      toast.success("Sync complete");
    } catch {
      toast.error("Sync failed");
    } finally {
      setSyncing(false);
    }
  };

  const handleReset = async () => {
    const ok = await confirm({
      title: "Reset sample data?",
      body: "This replaces everything in the sandbox with fresh sample data.",
      confirmLabel: "Reset",
      tone: "danger",
    });
    if (ok) {
      resetGuestSandbox();
      toast.success("Sample data reset");
    }
  };

  const handleLogout = async () => {
    await logout();
    toast.info("Signed out");
  };

  return (
    <>
      <PageHeader title="Settings" subtitle="Appearance, data and account." />
      <div className="settings">
        <Card title="Appearance">
          <SettingRow title="Theme" hint="Dark is the default. System follows your device.">
            <div className="seg-theme" role="radiogroup" aria-label="Theme">
              {THEMES.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  role="radio"
                  aria-checked={preference === t.value}
                  className={preference === t.value ? "seg-theme__btn is-selected" : "seg-theme__btn"}
                  onClick={() => setPreference(t.value)}
                >
                  <Icon name={t.icon} /> {t.label}
                </button>
              ))}
            </div>
          </SettingRow>
        </Card>

        <Card title="Daily goals">
          <SettingRow title="Focus goal" hint="Fills the outer ring on Today.">
            <Select aria-label="Daily focus goal" value={goals.focusMinutes} onChange={(e) => setGoals({ focusMinutes: Number(e.target.value) })}>
              {[30, 60, 90, 120, 180, 240, 360].map((m) => (
                <option key={m} value={m}>{m >= 60 && m % 60 === 0 ? `${m / 60} h / day` : `${m} min / day`}</option>
              ))}
            </Select>
          </SettingRow>
          <SettingRow title="Training goal" hint="Workout days per week. Fills the middle ring.">
            <Select aria-label="Weekly training goal" value={goals.workoutDays} onChange={(e) => setGoals({ workoutDays: Number(e.target.value) })}>
              {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                <option key={d} value={d}>{d} {d === 1 ? "day" : "days"} / week</option>
              ))}
            </Select>
          </SettingRow>
        </Card>

        <Card title="Sound">
          <SettingRow title="Feedback sounds" hint="Short tones when you start, pause or finish a session.">
            <button
              type="button"
              role="switch"
              aria-checked={soundEnabled}
              aria-label="Feedback sounds"
              className={soundEnabled ? "switch is-on" : "switch"}
              onClick={() => setSoundEnabled((s) => !s)}
            >
              <span className="switch__thumb" />
            </button>
          </SettingRow>
        </Card>

        <Card title="Data">
          <SettingRow title="Export backup" hint="Download all focus, workout and completion data as JSON.">
            <Button icon="download" onClick={handleExport}>Export JSON</Button>
          </SettingRow>
          <SettingRow title="Import backup" hint="Restore from a JSON backup. Replaces current local data.">
            <Button icon="upload" onClick={() => fileRef.current?.click()}>Import JSON</Button>
            <input ref={fileRef} type="file" accept=".json,application/json" className="sr-only" tabIndex={-1} aria-label="Backup file" onChange={handleImport} />
          </SettingRow>
          <SettingRow
            title="Sync"
            hint={role === "owner" ? "Push local changes to your cloud ledger." : "Sign in to sync with the cloud."}
          >
            <div className="row">
              <Badge tone={syncState === "Cloud error" || syncState === "Offline" ? "danger" : pendingCount > 0 ? "habit" : "neutral"} dot>
                {pendingCount > 0 ? `${pendingCount} pending` : syncState}
              </Badge>
              {role === "owner" && <Button icon="sync" loading={syncing} onClick={handleSync}>Sync now</Button>}
            </div>
          </SettingRow>
        </Card>

        <Card title="Account">
          {role === "owner" ? (
            <SettingRow title="Signed in as owner" hint="Cloud sync is on.">
              <Button icon="logout" variant="danger" onClick={handleLogout}>Sign out</Button>
            </SettingRow>
          ) : (
            <>
              <SettingRow title="Guest sandbox" hint="You are exploring sample data stored only in this browser.">
                <Button variant="primary" icon="user" onClick={() => openAuthModal("login")}>Sign in</Button>
              </SettingRow>
              <SettingRow title="Reset sample data" hint="Start the sandbox over with fresh sample data.">
                <Button variant="danger" icon="sync" onClick={handleReset}>Reset sandbox</Button>
              </SettingRow>
            </>
          )}
        </Card>

        <Card title="Keyboard shortcuts">
          <ShortcutList />
        </Card>
      </div>
    </>
  );
}
