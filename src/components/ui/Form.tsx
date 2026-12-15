import React, { useId } from "react";
import { cx } from "./cx";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  /** Marks the field invalid (red border, aria-invalid). */
  invalid?: boolean;
}

/** Text-like input. Pair with `Field` for label/hint/error. */
export const Input = React.forwardRef<HTMLInputElement, InputProps>(function Input({ invalid, className, ...rest }, ref) {
  return <input ref={ref} className={cx("input", invalid && "is-invalid", className)} aria-invalid={invalid || undefined} {...rest} />;
});

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
}

/** Multi-line input. */
export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea({ invalid, className, rows = 3, ...rest }, ref) {
  return <textarea ref={ref} rows={rows} className={cx("input", "textarea", invalid && "is-invalid", className)} aria-invalid={invalid || undefined} {...rest} />;
});

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  invalid?: boolean;
}

/** Native select with custom chevron. Pass <option> children. */
export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(function Select({ invalid, className, children, ...rest }, ref) {
  return (
    <select ref={ref} className={cx("input", "select", invalid && "is-invalid", className)} aria-invalid={invalid || undefined} {...rest}>
      {children}
    </select>
  );
});

export interface FieldProps {
  label: React.ReactNode;
  hint?: React.ReactNode;
  error?: React.ReactNode;
  /** Explicit id of the control; otherwise injected into the single child element. */
  htmlFor?: string;
  className?: string;
  /** A single Input / Textarea / Select (id + aria-describedby are injected). */
  children: React.ReactNode;
}

/** Label + control + hint/error wrapper. */
export function Field({ label, hint, error, htmlFor, className, children }: FieldProps) {
  const autoId = useId();
  const id = htmlFor ?? autoId;
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  const control = React.isValidElement<Record<string, unknown>>(children)
    ? React.cloneElement(children, {
        id: (children.props.id as string | undefined) ?? id,
        "aria-describedby": describedBy,
        ...(error && typeof children.type !== "string" ? { invalid: true } : {}),
      })
    : children;
  return (
    <div className={cx("field", className)}>
      <label className="field__label" htmlFor={id}>{label}</label>
      {control}
      {error ? (
        <p className="field__error" id={`${id}-error`} role="alert">{error}</p>
      ) : hint ? (
        <p className="field__hint" id={`${id}-hint`}>{hint}</p>
      ) : null}
    </div>
  );
}
