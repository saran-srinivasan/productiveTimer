import React, { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Icon, IconButton, useConfirm, useToast } from "../ui";
import { NAV_GROUPS, NavItem, SETTINGS_ITEM } from "./nav";
import { TimerMiniCard } from "./TimerMiniCard";
import { useAuth } from "../../context/AuthContext";
import { useLedgerContext } from "../../context/LedgerContext";

function NavLink({ item, collapsed }: { item: NavItem; collapsed: boolean }) {
  return (
    <Link
      to={item.to}
      className="nav-link"
      activeProps={{ className: "nav-link is-active", "aria-current": "page" }}
      activeOptions={{ exact: item.to === "/" }}
      title={collapsed ? item.label : undefined}
      aria-label={collapsed ? item.label : undefined}
      data-pillar={item.pillar}
    >
      <Icon name={item.icon} size={18} />
      <span className="nav-link__text">{item.label}</span>
    </Link>
  );
}

function SyncStatus({ collapsed }: { collapsed: boolean }) {
  const { syncState, pendingCount, syncNow } = useLedgerContext();
  const { role } = useAuth();
  const toast = useToast();

  const label =
    pendingCount > 0 && syncState !== "Syncing"
      ? `${pendingCount} pending`
      : syncState === "Cloud synced"
        ? "Synced"
        : syncState === "Saving" || syncState === "Syncing"
          ? "Syncing…"
          : syncState;
  const tone =
    syncState === "Cloud error" || syncState === "Offline"
      ? "error"
      : syncState === "Saving" || syncState === "Syncing" || syncState === "Connecting" || pendingCount > 0
        ? "busy"
        : syncState === "Cloud synced"
          ? "ok"
          : "idle";

  const inner = (
    <>
      <span className="sync-status__dot" />
      <span className="sync-status__text">{label}</span>
    </>
  );

  if (role !== "owner") {
    return (
      <div className="sync-status" data-tone={tone} title={collapsed ? label : undefined}>
        {inner}
      </div>
    );
  }
  return (
    <button
      type="button"
      className="sync-status"
      data-tone={tone}
      title="Sync now"
      aria-label={`Sync status: ${label}. Sync now`}
      onClick={() => {
        syncNow().then(
          () => toast.success("Sync complete"),
          () => toast.error("Sync failed"),
        );
      }}
    >
      {inner}
    </button>
  );
}

function AccountMenu({ collapsed }: { collapsed: boolean }) {
  const { role, openAuthModal, logout, resetGuestSandbox } = useAuth();
  const confirm = useConfirm();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const isOwner = role === "owner";
  return (
    <div className="account" ref={ref}>
      <button
        type="button"
        className="account__btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
        onClick={() => setOpen((o) => !o)}
      >
        <span className="account__avatar"><Icon name="user" size={16} /></span>
        <span className="account__text">
          <div className="account__name">{isOwner ? "Owner" : "Guest"}</div>
          <div className="account__role">{isOwner ? "Cloud sync on" : "Sample data"}</div>
        </span>
      </button>
      {open && (
        <div className={collapsed ? "menu menu--up menu--rail" : "menu menu--up"} role="menu">
          <Link to="/settings" className="menu__item" role="menuitem" onClick={() => setOpen(false)}>
            <Icon name="settings" /> Settings
          </Link>
          {isOwner ? (
            <button
              type="button"
              className="menu__item menu__item--danger"
              role="menuitem"
              onClick={async () => {
                setOpen(false);
                await logout();
                toast.info("Signed out");
              }}
            >
              <Icon name="logout" /> Sign out
            </button>
          ) : (
            <>
              <button type="button" className="menu__item" role="menuitem" onClick={() => { setOpen(false); openAuthModal("login"); }}>
                <Icon name="user" /> Sign in
              </button>
              <button
                type="button"
                className="menu__item"
                role="menuitem"
                onClick={async () => {
                  setOpen(false);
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
                }}
              >
                <Icon name="sync" /> Reset sample data
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

/** Desktop navigation rail (240px, collapsible to 64px). */
export function Sidebar({ collapsed, onToggle }: SidebarProps) {
  return (
    <aside className="sidebar" aria-label="Primary">
      <div className="sidebar__brand">
        <Link to="/" className="sidebar__wordmark" aria-label="Focus Ledger home">
          <span className="sidebar__mark" aria-hidden="true"><Icon name="play" size={12} /></span>
          <span className="sidebar__wordmark-text">Focus <em>Ledger</em></span>
        </Link>
        <IconButton
          label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          icon={collapsed ? "chevron-right" : "chevron-left"}
          size="sm"
          onClick={onToggle}
        />
      </div>

      <nav className="sidebar__nav" aria-label="Main">
        {NAV_GROUPS.map((group, i) => (
          <div className="sidebar__group" key={group.label ?? i}>
            {group.label && <div className="sidebar__group-label">{group.label}</div>}
            {group.items.map((item) => (
              <NavLink key={item.to} item={item} collapsed={collapsed} />
            ))}
          </div>
        ))}
      </nav>

      <div className="sidebar__footer">
        <TimerMiniCard variant={collapsed ? "rail" : "card"} />
        <SyncStatus collapsed={collapsed} />
        <NavLink item={SETTINGS_ITEM} collapsed={collapsed} />
        <AccountMenu collapsed={collapsed} />
      </div>
    </aside>
  );
}
