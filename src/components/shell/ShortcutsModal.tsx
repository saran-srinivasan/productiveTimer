import React from "react";
import { Modal } from "../ui";

export const SHORTCUTS: { keys: string[]; then?: boolean; label: string }[] = [
  { keys: ["Ctrl/⌘", "K"], label: "Quick capture a task" },
  { keys: ["?"], label: "Show keyboard shortcuts" },
  { keys: ["g", "h"], then: true, label: "Go to Today" },
  { keys: ["g", "t"], then: true, label: "Go to Tasks" },
  { keys: ["g", "p"], then: true, label: "Go to Planner" },
  { keys: ["g", "f"], then: true, label: "Go to Focus" },
  { keys: ["g", "g"], then: true, label: "Go to Training" },
  { keys: ["g", "c"], then: true, label: "Go to Habits & calendar" },
  { keys: ["g", "i"], then: true, label: "Go to Insights" },
  { keys: ["g", "s"], then: true, label: "Go to Settings" },
  { keys: ["Space"], label: "Pause or resume the timer (on Focus page)" },
  { keys: ["Esc"], label: "Close dialogs" },
];

/** Reusable list (also rendered in Settings). */
export function ShortcutList() {
  return (
    <ul className="shortcuts">
      {SHORTCUTS.map((s) => (
        <li className="shortcuts__row" key={s.label}>
          <span>{s.label}</span>
          <span className="shortcuts__keys">
            {s.keys.map((k, i) => (
              <React.Fragment key={k + i}>
                {i > 0 && s.then && <span className="shortcuts__then">then</span>}
                <kbd className="kbd">{k}</kbd>
              </React.Fragment>
            ))}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Keyboard shortcut help dialog (opened with ?). */
export function ShortcutsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="Keyboard shortcuts">
      <ShortcutList />
    </Modal>
  );
}
