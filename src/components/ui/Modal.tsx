import React, { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { cx } from "./cx";
import { IconButton } from "./Button";
import { lockBodyScroll } from "./scrollLock";

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  /** Dialog heading (also aria-labelledby). */
  title: React.ReactNode;
  /** Optional muted line under the title. */
  description?: React.ReactNode;
  /** Default "md" (520px). sm 400, lg 720. */
  size?: "sm" | "md" | "lg";
  /** Sticky footer, typically buttons. */
  footer?: React.ReactNode;
  /** Disable overlay-click close (e.g. dirty forms). */
  disableOverlayClose?: boolean;
  children?: React.ReactNode;
}

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/** Accessible dialog (bottom sheet on mobile): portal, focus trap, Esc, overlay click, iOS scroll lock, focus restore. */
export function Modal({ open, onClose, title, description, size = "md", footer, disableOverlayClose, children }: ModalProps) {
  const titleId = useId();
  const descId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const dialog = dialogRef.current;
    const first = dialog?.querySelector<HTMLElement>("[data-autofocus]") ?? dialog?.querySelector<HTMLElement>(FOCUSABLE);
    (first ?? dialog)?.focus();
    const unlockScroll = lockBodyScroll();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab" || !dialog) return;
      const items = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      const head = items[0];
      const tail = items[items.length - 1];
      if (e.shiftKey && document.activeElement === head) {
        e.preventDefault();
        tail.focus();
      } else if (!e.shiftKey && document.activeElement === tail) {
        e.preventDefault();
        head.focus();
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      unlockScroll();
      previous?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div
      className="modal-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !disableOverlayClose) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className={cx("modal", `modal--${size}`)}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
      >
        <div className="modal__handle" aria-hidden="true" />
        <header className="modal__header">
          <div>
            <h2 className="modal__title" id={titleId}>{title}</h2>
            {description && <p className="modal__desc" id={descId}>{description}</p>}
          </div>
          <IconButton label="Close" icon="x" size="sm" onClick={onClose} />
        </header>
        <div className="modal__body">{children}</div>
        {footer && <footer className="modal__footer">{footer}</footer>}
      </div>
    </div>,
    document.body,
  );
}
