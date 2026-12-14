import React, { useState, useMemo } from "react";
import { PersonalRecordItemDto } from "../../types/api";
import { WorkoutEntry } from "../../types/ledger";
import { ExerciseProgressionCard } from "./ExerciseProgressionCard";
import { WorkoutRow } from "../WorkoutRow";
import { formatLoad } from "../../utils/format";

interface HistoryAndPrsViewProps {
  prs: PersonalRecordItemDto[];
  prsLoading: boolean;
  onRefreshPrs: () => void;
  recentWorkouts: WorkoutEntry[];
  onDeleteWorkout: (id: string) => void;
  onOpenHistory: (exerciseName: string) => void;
  onOpenQuickLog: () => void;
}

export const HistoryAndPrsView: React.FC<HistoryAndPrsViewProps> = ({
  prs,
  prsLoading,
  onRefreshPrs,
  recentWorkouts,
  onDeleteWorkout,
  onOpenHistory,
  onOpenQuickLog,
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [kindFilter, setKindFilter] = useState<"all" | "strength" | "cardio">("all");
  const [prSort, setPrSort] = useState<"1rm" | "weight" | "name">("1rm");

  const filteredPrs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = q
      ? prs.filter((p) => p.exercise_name.toLowerCase().includes(q))
      : [...prs];

    list.sort((a, b) => {
      if (prSort === "weight") return (b.heaviest_weight ?? 0) - (a.heaviest_weight ?? 0);
      if (prSort === "name") return a.exercise_name.localeCompare(b.exercise_name);
      return (b.estimated_1rm ?? 0) - (a.estimated_1rm ?? 0);
    });
    return list;
  }, [prs, searchQuery, prSort]);

  const groupedByDate = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = recentWorkouts.filter((w) => {
      if (kindFilter !== "all" && w.kind !== kindFilter) return false;
      if (q && !w.exercise.toLowerCase().includes(q) && !(w.note ?? "").toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });

    const groups = new Map<string, WorkoutEntry[]>();
    for (const w of filtered) {
      const list = groups.get(w.date) ?? [];
      list.push(w);
      groups.set(w.date, list);
    }

    return Array.from(groups.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [recentWorkouts, kindFilter, searchQuery]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
      {/* Shared Filter Toolbar */}
      <div className="gym-panel gym-history-toolbar">
        <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", flex: 1, minWidth: "220px" }}>
          <input
            type="search"
            className="gym-input"
            style={{ maxWidth: "320px" }}
            placeholder="Search exercises or notes..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />

          <div style={{ display: "flex", gap: "6px" }}>
            {(["all", "strength", "cardio"] as const).map((k) => (
              <button
                key={k}
                type="button"
                className={`gym-btn gym-btn-sm ${kindFilter === k ? "gym-btn-primary" : ""}`}
                onClick={() => setKindFilter(k)}
              >
                {k}
              </button>
            ))}
          </div>
        </div>

        <button type="button" className="gym-btn gym-btn-orange gym-btn-sm" onClick={onOpenQuickLog}>
          + Quick Log
        </button>
      </div>

      {/* PR & Overload Matrix */}
      <section style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "10px" }}>
          <div>
            <p className="eyebrow" style={{ color: "var(--phosphor-amber)" }}>
              PROGRESSIVE OVERLOAD ENGINE
            </p>
            <h3>Personal Records &amp; Est. 1RM</h3>
          </div>

          <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
            <select
              className="gym-select"
              style={{ width: "auto", minHeight: "34px", padding: "4px 10px", fontSize: "0.75rem" }}
              value={prSort}
              onChange={(e) => setPrSort(e.target.value as "1rm" | "weight" | "name")}
              aria-label="Sort personal records"
            >
              <option value="1rm">Sort: Est. 1RM</option>
              <option value="weight">Sort: Peak Load</option>
              <option value="name">Sort: A–Z</option>
            </select>
            <button
              type="button"
              className="gym-btn gym-btn-sm"
              onClick={onRefreshPrs}
              disabled={prsLoading}
            >
              {prsLoading ? "Syncing..." : "↻ Refresh"}
            </button>
          </div>
        </div>

        {filteredPrs.length === 0 ? (
          <div className="gym-panel" style={{ textAlign: "center", color: "var(--ink-secondary)" }}>
            No personal records match your filter yet. Complete sets in Active Session or Quick Log to populate PRs.
          </div>
        ) : (
          <div className="gym-pr-grid">
            {filteredPrs.map((pr) => (
              <ExerciseProgressionCard
                key={pr.exercise_name}
                pr={pr}
                onOpenHistory={onOpenHistory}
              />
            ))}
          </div>
        )}
      </section>

      {/* Date-Grouped Training Ledger */}
      <section style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        <div>
          <p className="eyebrow">TRAINING LOGS</p>
          <h3>Session History ({groupedByDate.length} days)</h3>
        </div>

        {groupedByDate.length === 0 ? (
          <div className="gym-panel" style={{ textAlign: "center", color: "var(--ink-secondary)" }}>
            No workout entries found for the current filter.
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            {groupedByDate.map(([dateKey, entries]) => {
              const dayTonnage = entries.reduce((sum, w) => {
                if (w.kind !== "strength") return sum;
                return sum + (w.sets || 0) * (w.reps || 0) * (w.weight || 0);
              }, 0);
              const dayCardioMin = entries.reduce((sum, w) => {
                if (w.kind !== "cardio") return sum;
                return sum + (w.durationMinutes || 0);
              }, 0);

              return (
                <div key={dateKey} className="gym-session-group">
                  <div className="gym-session-group-head">
                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      <strong style={{ fontFamily: "var(--font-mono)", color: "var(--ink-pure)" }}>
                        {dateKey}
                      </strong>
                      <span style={{ fontFamily: "var(--font-mono)", fontSize: "0.74rem", color: "var(--ink-secondary)" }}>
                        {entries.length} {entries.length === 1 ? "entry" : "entries"}
                      </span>
                    </div>

                    <div style={{ display: "flex", gap: "12px", fontFamily: "var(--font-mono)", fontSize: "0.75rem" }}>
                      {dayTonnage > 0 && (
                        <span style={{ color: "var(--volt-lime)" }}>
                          Vol: <strong>{formatLoad(dayTonnage)}</strong>
                        </span>
                      )}
                      {dayCardioMin > 0 && (
                        <span style={{ color: "var(--chrono-cyan)" }}>
                          Cardio: <strong>{dayCardioMin}m</strong>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="gym-session-group-body">
                    {entries.map((w, idx) => (
                      <WorkoutRow
                        key={w.id}
                        workout={w}
                        index={idx}
                        onDelete={onDeleteWorkout}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
