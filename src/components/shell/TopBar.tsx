import React, { useEffect, useRef, useState } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { Button, Field, Icon, IconButton, Select, useToast } from "../ui";
import { ThemeToggle } from "./ThemeToggle";
import { pageTitle } from "./nav";
import { useLedgerContext } from "../../context/LedgerContext";

const isMac = typeof navigator !== "undefined" && /mac/i.test(navigator.platform);

function StartFocus() {
  const { data, activeTask, taskActions } = useLedgerContext();
  const navigate = useNavigate();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [taskId, setTaskId] = useState("");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!taskId && data.tasks.length > 0) setTaskId(data.tasks[0].id);
  }, [data.tasks, taskId]);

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

  if (activeTask || data.tasks.length === 0) return null;

  const start = () => {
    const id = taskId || data.tasks[0]?.id;
    if (!id) return;
    taskActions.startTask(id);
    setOpen(false);
    toast.info("Focus started");
    navigate({ to: "/focus" });
  };

  return (
    <div className="popover" ref={ref}>
      <Button variant="primary" icon="play" size="sm" aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen((o) => !o)}>
        Start focus
      </Button>
      {open && (
        <div className="popover__panel" role="dialog" aria-label="Start focus">
          <Field label="Focus lane">
            <Select value={taskId} onChange={(e) => setTaskId(e.target.value)}>
              {data.tasks.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </Select>
          </Field>
          <Button variant="primary" icon="play" onClick={start} block>Start</Button>
        </div>
      )}
    </div>
  );
}

interface TopBarProps {
  onOpenQuickCapture: () => void;
  onOpenShortcuts: () => void;
}

/** Sticky top bar: page context, quick capture, theme, start focus. */
export function TopBar({ onOpenQuickCapture, onOpenShortcuts }: TopBarProps) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  return (
    <div className="topbar">
      <div className="topbar__left">
        <span className="topbar__crumb">
          <img src="/icon.svg" alt="" className="topbar__logo" width={28} height={28} />
          <span className="topbar__brand">Focus Ledger<span className="topbar__sep" aria-hidden="true"> / </span></span>
          <strong className="topbar__page">{pageTitle(pathname)}</strong>
        </span>
      </div>
      <div className="topbar__right">
        <Button variant="secondary" size="sm" className="topbar__capture" onClick={onOpenQuickCapture} aria-label="Quick capture" title="Quick capture task">
          <Icon name="plus" size={16} />
          <span className="topbar__capture-label">Quick capture</span>
          <kbd className="kbd topbar__capture-label">{isMac ? "⌘K" : "Ctrl K"}</kbd>
        </Button>
        <div className="topbar__start">
          <StartFocus />
        </div>
        <IconButton label="Keyboard shortcuts" icon="keyboard" className="topbar__kbd" onClick={onOpenShortcuts} />
        <ThemeToggle />
      </div>
    </div>
  );
}
