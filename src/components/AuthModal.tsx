import React, { useState, useEffect, FormEvent } from "react";
import { useAuth } from "../context/AuthContext";
import { Button, Field, Input, Modal } from "./ui";

export function AuthModal() {
  const {
    isAuthModalOpen,
    authModalMode,
    closeAuthModal,
    login,
    setup,
    enterGuestMode,
    isSetup,
  } = useAuth();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isAuthModalOpen) {
      setPassword("");
      setConfirmPassword("");
      setError(null);
      setIsSubmitting(false);
    }
  }, [isAuthModalOpen, authModalMode]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (authModalMode === "setup") {
      if (password.length < 12) {
        setError("Password must be at least 12 characters long.");
        return;
      }
      if (password.length > 128) {
        setError("Password cannot exceed 128 characters.");
        return;
      }
      if (password !== confirmPassword) {
        setError("Passwords do not match. Please verify.");
        return;
      }

      setIsSubmitting(true);
      const res = await setup(password);
      setIsSubmitting(false);
      if (!res.success) {
        setError(res.error || "Failed to set master password.");
      }
    } else {
      if (!password) {
        setError("Please enter your master password.");
        return;
      }

      setIsSubmitting(true);
      const res = await login(password);
      setIsSubmitting(false);
      if (!res.success) {
        setError(res.error || "Invalid master password.");
      }
    }
  };

  const isSetupMode = authModalMode === "setup";
  const dismissable = !isSetupMode || isSetup;

  return (
    <Modal
      open={isAuthModalOpen}
      onClose={closeAuthModal}
      disableOverlayClose={!dismissable}
      size="sm"
      title={isSetupMode ? "Create owner password" : "Sign in"}
      description={
        isSetupMode
          ? "Choose a master password (at least 12 characters) to secure your cloud database. Visitors use a local sandbox."
          : "Enter your master password to unlock cloud sync and your private records."
      }
    >
      <form onSubmit={handleSubmit} className="auth-form" noValidate>
        <div className="auth-brand">
          <span className="auth-brand__mark grad-train glow-train" aria-hidden="true">
            <svg viewBox="0 0 100 100" width="28" height="28" focusable="false">
              <polygon points="57.2,19.8 31.3,54.3 47.1,54.3 41.4,80.2 68.7,42.8 52.9,42.8" fill="#fff" />
            </svg>
          </span>
          <span className="auth-brand__text">
            <span className="auth-brand__name display">Focus Ledger</span>
            <span className="auth-brand__tag">{isSetupMode ? "One password guards your data" : "Welcome back"}</span>
          </span>
        </div>
        {/* Hidden username so iOS / password managers can save and autofill the credential. */}
        <input
          type="text"
          name="username"
          autoComplete="username"
          value="owner"
          readOnly
          tabIndex={-1}
          aria-hidden="true"
          className="auth-username"
        />
        <Field
          label={isSetupMode ? "New master password" : "Master password"}
          error={error && !(isSetupMode && error.startsWith("Passwords do not match")) ? error : undefined}
        >
          <Input
            type="password"
            name="password"
            autoComplete={isSetupMode ? "new-password" : "current-password"}
            enterKeyHint={isSetupMode ? "next" : "go"}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Master password"
            data-autofocus
            disabled={isSubmitting}
          />
        </Field>

        {isSetupMode && (
          <Field
            label="Confirm master password"
            error={error && error.startsWith("Passwords do not match") ? error : undefined}
          >
            <Input
              type="password"
              name="confirm-password"
              autoComplete="new-password"
              enterKeyHint="go"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repeat password"
              disabled={isSubmitting}
            />
          </Field>
        )}

        <div className="auth-actions">
          <Button type="submit" variant="primary" pillar="train" size="lg" block loading={isSubmitting}>
            {isSetupMode ? "Create owner access" : "Sign in"}
          </Button>
          <Button block variant="ghost" onClick={enterGuestMode} disabled={isSubmitting}>
            Continue as guest
          </Button>
        </div>
      </form>
    </Modal>
  );
}
