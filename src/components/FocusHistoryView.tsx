import React, { useState, useMemo } from "react";
import { useLedgerContext } from "../context/LedgerContext";
import { Button, Card, EmptyState, IconButton, Input, Select, Tabs, useConfirm, useToast } from "./ui";
import { formatDuration, formatLoad, formatDistance } from "../utils/format";
import { parseTimestamp } from "../utils/date";

type HistoryTypeFilter = "all" | "focus" | "gym";

interface UnifiedHistoryItem {
  id: string;
  source: "focus" | "workout";
  date: string;
  timestamp: number;
  title: string;
  subtitle: string;
  details: string;
  color?: string;
  note?: string;
  rawWorkoutId?: string;
}

export function FocusHistoryView() {
  const confirm = useConfirm();
  const toast = useToast();
  const { data, workoutActions } = useLedgerContext();
  const [filterType, setFilterType] = useState<HistoryTypeFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Build unified chronological list of all logs
  const unifiedItems: UnifiedHistoryItem[] = useMemo(() => {
    const list: UnifiedHistoryItem[] = [];

    // Map focus sessions
    data.sessions.forEach((session) => {
      const task = data.tasks.find((t) => t.id === session.taskId);
      const timeMs = session.endedAt
        ? parseTimestamp(session.endedAt).getTime()
        : parseTimestamp(session.date + "T12:00:00").getTime();

      list.push({
        id: `focus-${session.id}`,
        source: "focus",
        date: session.date,
        timestamp: timeMs,
        title: task?.name ?? "Archived lane",
        subtitle: formatDuration(session.seconds),
        details: session.note || "",
        color: task?.color ?? "var(--focus)",
        note: session.note,
      });
    });

    // Map workout entries
    data.workouts.forEach((workout) => {
      const timeMs = workout.createdAt
        ? parseTimestamp(workout.createdAt).getTime()
        : parseTimestamp(workout.date + "T12:00:00").getTime();

      const subtitle =
        workout.kind === "strength"
          ? `${workout.sets} sets × ${workout.reps} reps @ ${workout.weight}kg (${formatLoad(
              (workout.sets || 0) * (workout.reps || 0) * (workout.weight || 0),
            )} tonnage)`
          : `${workout.durationMinutes}m cardio${
              workout.distance ? ` · ${formatDistance(workout.distance)}` : ""
            }`;

      list.push({
        id: `workout-${workout.id}`,
        source: "workout",
        date: workout.date,
        timestamp: timeMs,
        title: workout.exercise,
        subtitle,
        details: workout.intensity ? workout.intensity : "",
        color: workout.kind === "strength" ? "var(--train)" : "var(--train)",
        note: workout.note,
        rawWorkoutId: workout.id,
      });
    });

    return list.sort((a, b) => b.timestamp - a.timestamp);
  }, [data.sessions, data.tasks, data.workouts]);

  // Filtered Items
  const filteredItems = useMemo(() => {
    return unifiedItems.filter((item) => {
      if (filterType === "focus" && item.source !== "focus") return false;
      if (filterType === "gym" && item.source !== "workout") return false;

      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.date.toLowerCase().includes(q) ||
        (item.note && item.note.toLowerCase().includes(q))
      );
    });
  }, [unifiedItems, filterType, searchQuery]);

  // Pagination calculation
  const totalItems = filteredItems.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);

  const paginatedItems = useMemo(() => {
    const startIndex = (safeCurrentPage - 1) * pageSize;
    return filteredItems.slice(startIndex, startIndex + pageSize);
  }, [filteredItems, safeCurrentPage, pageSize]);

  const removeWorkout = async (item: UnifiedHistoryItem) => {
    const ok = await confirm({
      title: "Delete this workout?",
      body: `${item.title} on ${item.date} will be removed.`,
      confirmLabel: "Delete",
      tone: "danger",
    });
    if (!ok || !item.rawWorkoutId) return;
    workoutActions.deleteWorkout(item.rawWorkoutId);
    toast.success("Workout deleted");
  };

  return (
    <Card
      title="Session history"
      actions={
        <Select
          aria-label="Rows per page"
          value={pageSize}
          onChange={(e) => {
            setPageSize(Number(e.target.value));
            setCurrentPage(1);
          }}
        >
          <option value="10">10 per page</option>
          <option value="20">20 per page</option>
          <option value="50">50 per page</option>
        </Select>
      }
    >
      <div className="insight-history__controls">
        <Tabs
          label="Filter by type"
          size="sm"
          value={filterType}
          onChange={(v) => {
            setFilterType(v);
            setCurrentPage(1);
          }}
          items={[
            { value: "all", label: "All", count: unifiedItems.length },
            { value: "focus", label: "Focus", count: data.sessions.length },
            { value: "gym", label: "Gym", count: data.workouts.length },
          ]}
        />
        <Input
          type="search"
          aria-label="Search history"
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setCurrentPage(1);
          }}
          placeholder="Search by name, date or note"
        />
      </div>

      {paginatedItems.length ? (
        <div className="insight-table-wrap">
          <table className="insight-table">
            <caption className="sr-only">Focus sessions and workouts, newest first</caption>
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Type</th>
                <th scope="col">Name</th>
                <th scope="col">Detail</th>
                <th scope="col"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {paginatedItems.map((item) => (
                <tr key={item.id} style={{ "--c": item.color } as React.CSSProperties}>
                  <td className="mono muted" data-label="Date">{item.date}</td>
                  <td data-label="Type">
                    <span className={`insight-table__kind insight-table__kind--${item.source}`}>
                      {item.source === "focus" ? "Focus" : "Gym"}
                    </span>
                  </td>
                  <td data-label="Name">
                    <span className="insight-table__swatch" aria-hidden="true" />
                    {item.title}
                  </td>
                  <td data-label="Detail">
                    <span className="mono">{item.subtitle}</span>
                    {item.details ? <span className="muted"> {item.details}</span> : null}
                    {item.note ? <p className="insight-table__note muted">{item.note}</p> : null}
                  </td>
                  <td className="insight-table__actions">
                    {item.source === "workout" && item.rawWorkoutId ? (
                      <IconButton
                        label={`Delete workout: ${item.title}`}
                        icon="trash"
                        size="sm"
                        variant="ghost"
                        onClick={() => removeWorkout(item)}
                      />
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState
          compact
          icon="list"
          title={searchQuery ? "No matches" : "Nothing logged yet"}
          body={searchQuery ? `Nothing matches "${searchQuery}".` : "Focus sessions and workouts will appear here."}
        />
      )}

      {totalPages > 1 ? (
        <div className="insight-history__pager">
          <span className="muted mono">
            Page {safeCurrentPage} of {totalPages} ({totalItems} entries)
          </span>
          <div className="row">
            <Button size="sm" onClick={() => setCurrentPage(1)} disabled={safeCurrentPage <= 1}>First</Button>
            <Button size="sm" icon="chevron-left" onClick={() => setCurrentPage((p) => Math.max(1, p - 1))} disabled={safeCurrentPage <= 1}>Prev</Button>
            <Button size="sm" onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))} disabled={safeCurrentPage >= totalPages}>Next</Button>
            <Button size="sm" onClick={() => setCurrentPage(totalPages)} disabled={safeCurrentPage >= totalPages}>Last</Button>
          </div>
        </div>
      ) : null}
    </Card>
  );
}
