import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { Modal } from "./Modal";
import { Button } from "./Button";

export interface ConfirmOptions {
  title: string;
  body?: React.ReactNode;
  /** Default "Confirm". */
  confirmLabel?: string;
  /** Default "Cancel". */
  cancelLabel?: string;
  /** "danger" styles the confirm button red. Default "default". */
  tone?: "default" | "danger";
}

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn>(async () => {
  console.warn("useConfirm used without ConfirmProvider; resolving false");
  return false;
});

/** Hosts the confirm dialog. Mounted once in App.tsx. */
export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((v: boolean) => void) | null>(null);

  const confirm = useCallback<ConfirmFn>((opts) => {
    resolver.current?.(false);
    setOptions(opts);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const settle = useCallback((value: boolean) => {
    resolver.current?.(value);
    resolver.current = null;
    setOptions(null);
  }, []);

  const value = useMemo(() => confirm, [confirm]);

  return (
    <ConfirmContext.Provider value={value}>
      {children}
      <Modal
        open={options !== null}
        onClose={() => settle(false)}
        title={options?.title ?? ""}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => settle(false)}>{options?.cancelLabel ?? "Cancel"}</Button>
            <Button variant={options?.tone === "danger" ? "danger" : "primary"} onClick={() => settle(true)} data-autofocus>
              {options?.confirmLabel ?? "Confirm"}
            </Button>
          </>
        }
      >
        {options?.body && <p>{options.body}</p>}
      </Modal>
    </ConfirmContext.Provider>
  );
}

/** `const confirm = useConfirm(); if (await confirm({ title: "Delete task?", tone: "danger" })) ...` */
export function useConfirm(): ConfirmFn {
  return useContext(ConfirmContext);
}
