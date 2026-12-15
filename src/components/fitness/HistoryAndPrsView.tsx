import React, { useState, useMemo } from "react";
import { PersonalRecordItemDto } from "../../types/api";
import { WorkoutEntry } from "../../types/ledger";
import { ExerciseProgressionCard } from "./ExerciseProgressionCard";
import { WorkoutRow } from "../WorkoutRow";
import { formatLoad } from "../../utils/format";
import { Badge, Button, Chip, EmptyState, Input, SectionHeader, Select, Skeleton } from "../ui";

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
    <div className="stack stack--lg">
      <div className="gym-toolbar">
        <Input
          type="search"
          className="gym-toolbar__search"
          aria-label="Search exercises or notes"
          placeholder="Search exercises or notes"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
        <div className="gym-toolbar__chips" role="group" aria-label="Filter by type">
          {(["all", "strength", "cardio"] as const).map((k) => (
            <Chip key={k} tone="train" selected={kindFilter === k} onClick={() => setKindFilter(k)}>
              {k === "all" ? "All" : k === "strength" ? "Strength" : "Cardio"}
            </Chip>
          ))}
        </div>
        <Button variant="secondary" icon="plus" onClick={onOpenQuickLog}>
          Quick log
        </Button>
      </div>

      <section className="stack">
        <SectionHeader
          title="Personal records"
          count={filteredPrs.length}
          action={
            <div className="gym-toolbar__chips">
              <Select
                aria-label="Sort personal records"
                value={prSort}
                onChange={(e) => setPrSort(e.target.value as "1rm" | "weight" | "name")}
              >
                <option value="1rm">Sort by est. 1RM</option>
                <option value="weight">Sort by heaviest</option>
                <option value="name">Sort A to Z</option>
              </Select>
              <Button variant="ghost" icon="sync" loading={prsLoading} onClick={onRefreshPrs}>
                Refresh
              </Button>
            </div>
          }
        />

        {prsLoading && prs.length === 0 ? (
          <div className="gym-pr-grid" aria-busy="true">
            <Skeleton height={140} />
            <Skeleton height={140} />
          </div>
        ) : filteredPrs.length === 0 ? (
          <EmptyState
            compact
            icon="chart"
            title="No records yet"
            body="Finish a live workout or quick log a lift to start building records."
          />
        ) : (
          <div className="gym-pr-grid">
            {filteredPrs.map((pr) => (
              <ExerciseProgressionCard key={pr.exercise_name} pr={pr} onOpenHistory={onOpenHistory} />
            ))}
          </div>
        )}
      </section>

      <section className="stack">
        <SectionHeader title="History" count={groupedByDate.length} />

        {groupedByDate.length === 0 ? (
          <EmptyState
            compact
            icon="dumbbell"
            title="No workouts found"
            body="Nothing matches the current filter."
          />
        ) : (
          groupedByDate.map(([dateKey, entries]) => {
            const dayTonnage = entries.reduce((sum, w) => {
              if (w.kind !== "strength") return sum;
              return sum + (w.sets || 0) * (w.reps || 0) * (w.weight || 0);
            }, 0);
            const dayCardioMin = entries.reduce((sum, w) => {
              if (w.kind !== "cardio") return sum;
              return sum + (w.durationMinutes || 0);
            }, 0);

            return (
              <div key={dateKey} className="gym-day">
                <div className="gym-day__head">
                  <strong className="mono">{dateKey}</strong>
                  <span className="muted">
                    {entries.length} {entries.length === 1 ? "entry" : "entries"}
                  </span>
                  <span className="spacer" />
                  {dayTonnage > 0 && <Badge tone="train">{formatLoad(dayTonnage)}</Badge>}
                  {dayCardioMin > 0 && <Badge>{dayCardioMin} min cardio</Badge>}
                </div>
                <div className="gym-day__body">
                  {entries.map((w, idx) => (
                    <WorkoutRow key={w.id} workout={w} index={idx} onDelete={onDeleteWorkout} />
                  ))}
                </div>
              </div>
            );
          })
        )}
      </section>
    </div>
  );
};
