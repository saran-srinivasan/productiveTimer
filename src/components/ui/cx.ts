/** Join class names, skipping falsy values. */
export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

export type Pillar = "focus" | "train" | "habit" | "plan";
export type Tone = "neutral" | "focus" | "train" | "habit" | "plan" | "accent" | "danger";
