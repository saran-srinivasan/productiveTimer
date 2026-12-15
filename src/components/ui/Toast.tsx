import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { Icon, IconName } from "./Icon";

type ToastKind = "success" | "error" | "info";
interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
}

export interface ToastApi {
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
}

const ICONS: Record<ToastKind, IconName> = { success: "check", error: "alert", info: "info" };
const noop: ToastApi = {
  success: (m) => console.info("[toast:success]", m),
  error: (m) => console.error("[toast:error]", m),
  info: (m) => console.info("[toast:info]", m),
};

const ToastContext = createContext<ToastApi>(noop);

/** Renders the toast stack. Mounted once in App.tsx. */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => setItems((cur) => cur.filter((t) => t.id !== id)), []);
  const push = useCallback(
    (kind: ToastKind, message: string) => {
      const id = nextId.current++;
      setItems((cur) => [...cur.slice(-3), { id, kind, message }]);
      window.setTimeout(() => dismiss(id), kind === "error" ? 6000 : 3500);
    },
    [dismiss],
  );

  const api = useMemo<ToastApi>(
    () => ({
      success: (m) => push("success", m),
      error: (m) => push("error", m),
      info: (m) => push("info", m),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toast-region" role="region" aria-label="Notifications">
        {items.map((t) => (
          <div key={t.id} className={`toast toast--${t.kind}`} role={t.kind === "error" ? "alert" : "status"}>
            <Icon name={ICONS[t.kind]} size={16} />
            <span className="toast__msg">{t.message}</span>
            <button type="button" className="toast__close" aria-label="Dismiss" onClick={() => dismiss(t.id)}>
              <Icon name="x" size={14} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

/** `const toast = useToast(); toast.success("Saved")`. Stable object. Safe without provider (logs to console). */
export function useToast(): ToastApi {
  return useContext(ToastContext);
}
