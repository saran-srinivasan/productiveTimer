import React, { useCallback, useEffect, useRef, useState } from "react";
import { Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import { MobileTabBar } from "./MobileTabBar";
import { GuestBanner } from "./GuestBanner";
import { ShortcutsModal } from "./ShortcutsModal";
import { ALL_NAV } from "./nav";
import { QuickCaptureModal } from "../tasks/QuickCaptureModal";
import { useLedgerContext } from "../../context/LedgerContext";
import { useTheme } from "../../hooks/useTheme";

const COLLAPSE_KEY = "focus-ledger-sidebar-collapsed";

const isTyping = (target: EventTarget | null): boolean => {
  const el = target as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
};

/** Root layout: sidebar, top bar, mobile tab bar, global shortcuts and quick capture. */
export function AppShell() {
  useTheme(); // keeps <html data-theme> in sync (system changes)
  const { data, activeTask, activeIsPaused, taskActions } = useLedgerContext();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(COLLAPSE_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [quickCaptureOpen, setQuickCaptureOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const goPending = useRef<number>(0);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((c) => {
      try {
        localStorage.setItem(COLLAPSE_KEY, c ? "0" : "1");
      } catch {
        // ignore
      }
      return !c;
    });
  }, []);

  // Keep latest values for the single global key listener.
  const latest = useRef({ pathname, activeTask, activeIsPaused, taskActions, navigate });
  latest.current = { pathname, activeTask, activeIsPaused, taskActions, navigate };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setQuickCaptureOpen((p) => !p);
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      const l = latest.current;

      if (e.key === "?") {
        e.preventDefault();
        setShortcutsOpen(true);
        return;
      }
      if (goPending.current && Date.now() - goPending.current < 1200) {
        goPending.current = 0;
        const hit = ALL_NAV.find((n) => n.key === e.key.toLowerCase());
        if (hit) {
          e.preventDefault();
          l.navigate({ to: hit.to });
        }
        return;
      }
      if (e.key.toLowerCase() === "g") {
        goPending.current = Date.now();
        return;
      }
      if (e.code === "Space" && l.pathname === "/focus" && l.activeTask) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === "BUTTON" || tag === "A") return;
        e.preventDefault();
        if (l.activeIsPaused) l.taskActions.resumeTimer();
        else l.taskActions.pauseTimer();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className={collapsed ? "shell is-collapsed" : "shell"}>
      <Sidebar collapsed={collapsed} onToggle={toggleCollapsed} />
      <div className="main">
        <GuestBanner />
        <TopBar onOpenQuickCapture={() => setQuickCaptureOpen(true)} onOpenShortcuts={() => setShortcutsOpen(true)} />
        <main className="content" id="main">
          <div className="page stagger" key={pathname}>
            <Outlet />
          </div>
        </main>
      </div>
      <MobileTabBar />
      <QuickCaptureModal
        isOpen={quickCaptureOpen}
        onClose={() => setQuickCaptureOpen(false)}
        focusLanes={data?.tasks}
      />
      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </div>
  );
}
