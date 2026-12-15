import React, { useState } from "react";
import { Button, IconButton, useConfirm, useToast } from "../ui";
import { useAuth } from "../../context/AuthContext";

const DISMISS_KEY = "focus-ledger-guest-banner-dismissed";

/** Slim dismissible notice shown while exploring sample data as a guest. */
export function GuestBanner() {
  const { role, openAuthModal, resetGuestSandbox } = useAuth();
  const confirm = useConfirm();
  const toast = useToast();
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem(DISMISS_KEY) === "1";
    } catch {
      return false;
    }
  });

  if (role !== "guest" || dismissed) return null;

  const reset = async () => {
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

  return (
    <div className="guest-banner" role="region" aria-label="Guest mode">
      <span className="guest-banner__text">You&rsquo;re exploring sample data. Sign in to save your own.</span>
      <Button size="sm" variant="primary" onClick={() => openAuthModal("login")}>Sign in</Button>
      <Button size="sm" variant="secondary" onClick={reset}>Reset sample</Button>
      <IconButton
        label="Dismiss"
        icon="x"
        size="sm"
        onClick={() => {
          setDismissed(true);
          try {
            sessionStorage.setItem(DISMISS_KEY, "1");
          } catch {
            // ignore
          }
        }}
      />
    </div>
  );
}
