import React, { useState, useEffect, useMemo } from "react";
import {
  fetchPlannedBlocksApi,
  createPlannedBlockApi,
  updatePlannedBlockApi,
  deletePlannedBlockApi,
  fetchActionTasksApi,
} from "../../apiClient";
import { PlannedBlockWithTaskDto, CreatePlannedBlockRequestDto, ActionTaskDto } from "../../types/api";
import { useLedgerContext } from "../../context/LedgerContext";
import { useNow } from "../../hooks/useNow";
import { Button, Card, EmptyState, Field, Input, Modal, ProgressBar, Select, Skeleton, StatTile, useConfirm, useToast } from "../ui";
import { TimeBlockItem } from "./TimeBlockItem";
import { PlannedVsActualView } from "./PlannedVsActualView";
import { AdaptivePlanModal } from "./AdaptivePlanModal";
import { todayKey } from "../../utils/date";

interface DayPlannerSectionProps {
  /** UTC day key (YYYY-MM-DD). */
  date: string;
}

const toMinutes = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};
const blockSpan = (b: { start_at: string; end_at: string }) => {
  const s = toMinutes(b.start_at);
  const e = toMinutes(b.end_at);
  return e > s ? e - s : 1440 - s + e;
};
const hm = (mins: number) => `${Math.floor(mins / 60)}h ${String(mins % 60).padStart(2, "0")}m`;
const hourLabel = (h: number) => `${String(h).padStart(2, "0")}:00`;

const MAX_CAPACITY_MIN = 480;

export const DayPlannerSection: React.FC<DayPlannerSectionProps> = ({ date: selectedDate }) => {
  const { data } = useLedgerContext();
  const toast = useToast();
  const confirm = useConfirm();
  const [blocks, setBlocks] = useState<PlannedBlockWithTaskDto[]>([]);
  const [actionTasks, setActionTasks] = useState<ActionTaskDto[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAdaptiveModalOpen, setIsAdaptiveModalOpen] = useState(false);
  const [editingBlock, setEditingBlock] = useState<PlannedBlockWithTaskDto | null>(null);
  const [formTaskId, setFormTaskId] = useState("");
  const [formStartAt, setFormStartAt] = useState("09:00");
  const [formEndAt, setFormEndAt] = useState("10:30");
  const [formStatus, setFormStatus] = useState("planned");
  const [formNotes, setFormNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const isToday = selectedDate === todayKey();
  const now = useNow(60000, isToday);

  const loadBlocks = async () => {
    try {
      setLoading(true);
      setError(null);
      const [blocksData, tasksData] = await Promise.all([
        fetchPlannedBlocksApi({ date: selectedDate }),
        fetchActionTasksApi({ status: "inbox,ready,in_progress" }),
      ]);
      setBlocks(blocksData);
      setActionTasks(tasksData);
    } catch (err: any) {
      setError(err.message || "Failed to load planned blocks");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBlocks();
  }, [selectedDate]);

  const sortedBlocks = useMemo(() => [...blocks].sort((a, b) => a.start_at.localeCompare(b.start_at)), [blocks]);

  // Conflict detection + lane assignment for side-by-side overlaps.
  const { conflictIds, layout } = useMemo(() => {
    const conflicts = new Set<string>();
    const lay = new Map<string, { column: number; columns: number }>();
    let cluster: { id: string; column: number }[] = [];
    let clusterEnd = -1;
    const colEnds: number[] = [];
    const flush = () => {
      const cols = Math.max(1, colEnds.length);
      cluster.forEach((c) => lay.set(c.id, { column: c.column, columns: cols }));
      cluster = [];
      colEnds.length = 0;
    };
    for (const b of sortedBlocks) {
      const s = toMinutes(b.start_at);
      const e = s + Math.max(15, blockSpan(b));
      if (s >= clusterEnd && cluster.length) flush();
      let col = colEnds.findIndex((end) => end <= s);
      if (col === -1) col = colEnds.length;
      colEnds[col] = e;
      cluster.push({ id: b.id, column: col });
      clusterEnd = Math.max(clusterEnd, e);
    }
    flush();
    for (let i = 0; i < sortedBlocks.length; i++) {
      for (let j = i + 1; j < sortedBlocks.length; j++) {
        if (sortedBlocks[j].start_at < sortedBlocks[i].end_at) {
          conflicts.add(sortedBlocks[i].id);
          conflicts.add(sortedBlocks[j].id);
        } else break;
      }
    }
    return { conflictIds: conflicts, layout: lay };
  }, [sortedBlocks]);

  const totalPlannedMinutes = useMemo(() => blocks.reduce((acc, b) => acc + blockSpan(b), 0), [blocks]);
  const isOvercapacity = totalPlannedMinutes > MAX_CAPACITY_MIN;
  const doneCount = blocks.filter((b) => b.status === "completed").length;

  const actualSessionsForDate = useMemo(
    () => (data?.sessions || []).filter((s) => s.date === selectedDate),
    [data?.sessions, selectedDate],
  );

  // Visible hour window: at least 07-20, widened to fit blocks.
  const { firstHour, lastHour } = useMemo(() => {
    let first = 7;
    let last = 20;
    for (const b of blocks) {
      const s = toMinutes(b.start_at);
      first = Math.min(first, Math.floor(s / 60));
      last = Math.max(last, Math.min(24, Math.ceil((s + Math.max(15, blockSpan(b))) / 60)));
    }
    return { firstHour: first, lastHour: last };
  }, [blocks]);

  const hours = Array.from({ length: lastHour - firstHour }, (_, i) => firstHour + i);
  const nowMinutes = (() => {
    const d = new Date(now);
    return d.getHours() * 60 + d.getMinutes();
  })();
  const showNow = isToday && nowMinutes >= firstHour * 60 && nowMinutes <= lastHour * 60;

  const openCreateModal = () => {
    setEditingBlock(null);
    setFormTaskId("");
    if (sortedBlocks.length > 0) {
      const last = sortedBlocks[sortedBlocks.length - 1];
      setFormStartAt(last.end_at);
      const [h, m] = last.end_at.split(":").map(Number);
      setFormEndAt(`${String((h + 1) % 24).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
    } else {
      setFormStartAt("09:00");
      setFormEndAt("10:30");
    }
    setFormStatus("planned");
    setFormNotes("");
    setIsModalOpen(true);
  };

  const openEditModal = (block: PlannedBlockWithTaskDto) => {
    setEditingBlock(block);
    setFormTaskId(block.action_task_id || "");
    setFormStartAt(block.start_at);
    setFormEndAt(block.end_at);
    setFormStatus(block.status);
    setFormNotes(block.notes || "");
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingBlock(null);
  };

  const handleSave = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!formStartAt || !formEndAt) return;
    try {
      setSaving(true);
      const payload: CreatePlannedBlockRequestDto = {
        action_task_id: formTaskId || null,
        plan_date: selectedDate,
        start_at: formStartAt,
        end_at: formEndAt,
        status: formStatus,
        notes: formNotes.trim(),
      };
      if (editingBlock) {
        await updatePlannedBlockApi(editingBlock.id, payload);
      } else {
        await createPlannedBlockApi(payload);
      }
      toast.success(editingBlock ? "Block updated" : "Block added");
      closeModal();
      await loadBlocks();
    } catch (err: any) {
      toast.error("Could not save block: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (block: PlannedBlockWithTaskDto) => {
    try {
      const nextStatus = block.status === "completed" ? "planned" : "completed";
      await updatePlannedBlockApi(block.id, { status: nextStatus });
      await loadBlocks();
    } catch (err: any) {
      toast.error("Could not update status: " + err.message);
    }
  };

  const handleDelete = async (id: string) => {
    const ok = await confirm({
      title: "Remove this time block?",
      body: "It will be deleted from your plan for the day.",
      confirmLabel: "Remove",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await deletePlannedBlockApi(id);
      toast.success("Block removed");
      if (editingBlock?.id === id) closeModal();
      await loadBlocks();
    } catch (err: any) {
      toast.error("Could not remove block: " + err.message);
    }
  };

  const modalFooter = (
    <>
      {editingBlock && (
        <Button variant="danger" icon="trash" className="plan-modal__delete" onClick={() => handleDelete(editingBlock.id)} disabled={saving}>
          Delete
        </Button>
      )}
      <Button variant="ghost" onClick={closeModal} disabled={saving}>
        Cancel
      </Button>
      <Button variant="primary" pillar="plan" loading={saving} onClick={() => handleSave()}>
        {editingBlock ? "Save changes" : "Add block"}
      </Button>
    </>
  );

  const gridStyle = { "--t0": firstHour * 60, "--hours": lastHour - firstHour } as React.CSSProperties;

  return (
    <div className="plan-day">
      <div className="plan-stats">
        <StatTile pillar="plan" label="Planned" value={hm(totalPlannedMinutes)} hint={`${blocks.length} block${blocks.length === 1 ? "" : "s"}`} />
        <StatTile pillar="plan" label="Done" value={`${doneCount}/${blocks.length}`} hint="blocks completed" />
        <div className="plan-capacity">
          <div className="plan-capacity__head">
            <span className="plan-capacity__label">Capacity</span>
            <span className={isOvercapacity ? "plan-capacity__val is-over mono" : "plan-capacity__val mono"}>
              {isOvercapacity ? `${totalPlannedMinutes - MAX_CAPACITY_MIN}m over` : `${MAX_CAPACITY_MIN - totalPlannedMinutes}m free`} of 8h
            </span>
          </div>
          <ProgressBar value={Math.min(totalPlannedMinutes, MAX_CAPACITY_MIN)} max={MAX_CAPACITY_MIN} pillar="plan" label="Planned time against an 8 hour day" />
          {conflictIds.size > 0 && <p className="plan-capacity__warn">{conflictIds.size} blocks overlap. Adjust times to resolve.</p>}
        </div>
      </div>

      <PlannedVsActualView date={selectedDate} plannedBlocks={blocks} actualSessions={actualSessionsForDate} focusLanes={data?.tasks} />

      <Card
        title="Timeline"
        pillar="plan"
        actions={
          <div className="row row--wrap">
            <Button size="sm" icon="sparkle" id="open-adaptive-plan-btn" onClick={() => setIsAdaptiveModalOpen(true)}>
              Auto-schedule
            </Button>
            <Button size="sm" variant="primary" pillar="plan" icon="plus" onClick={openCreateModal}>
              Add block
            </Button>
          </div>
        }
      >
        {loading ? (
          <div className="stack stack--sm" aria-busy="true" aria-label="Loading time blocks">
            <Skeleton height={56} />
            <Skeleton height={56} />
            <Skeleton height={56} />
          </div>
        ) : error ? (
          <EmptyState icon="alert" title="Could not load time blocks" body={error} action={<Button onClick={loadBlocks}>Try again</Button>} />
        ) : blocks.length === 0 ? (
          <EmptyState
            icon="calendar"
            title="Nothing scheduled"
            body="Give your tasks a place in the day. Time-blocking protects your attention."
            action={
              <Button variant="primary" pillar="plan" icon="plus" onClick={openCreateModal}>
                Add first block
              </Button>
            }
          />
        ) : (
          <div className="plan-timeline" style={gridStyle}>
            <div className="plan-timeline__gutter" aria-hidden="true">
              {hours.map((h) => (
                <span key={h} className="plan-timeline__hour mono">
                  {hourLabel(h)}
                </span>
              ))}
            </div>
            <div className="plan-timeline__track">
              {hours.map((h) => (
                <span key={h} className="plan-timeline__rule" aria-hidden="true" />
              ))}
              {showNow && (
                <div className="plan-now" style={{ "--start": nowMinutes } as React.CSSProperties} aria-label="Current time">
                  <span className="plan-now__dot" />
                </div>
              )}
              {sortedBlocks.map((block) => {
                const pos = layout.get(block.id);
                return (
                  <TimeBlockItem
                    key={block.id}
                    block={block}
                    hasConflict={conflictIds.has(block.id)}
                    startMinutes={toMinutes(block.start_at)}
                    spanMinutes={Math.max(15, blockSpan(block))}
                    column={pos?.column}
                    columns={pos?.columns}
                    onToggleStatus={handleToggleStatus}
                    onEdit={openEditModal}
                    onDelete={handleDelete}
                  />
                );
              })}
            </div>
          </div>
        )}
      </Card>

      <Modal
        open={isModalOpen}
        onClose={closeModal}
        title={editingBlock ? "Edit time block" : "Add time block"}
        description={selectedDate}
        footer={modalFooter}
      >
        <form className="stack" onSubmit={handleSave}>
          <Field label="Task" hint="Optional. Leave empty for a general focus block.">
            <Select value={formTaskId} onChange={(e) => setFormTaskId(e.target.value)}>
              <option value="">No task</option>
              {actionTasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title} ({t.priority}
                  {t.estimate_minutes ? `, ${t.estimate_minutes}m` : ""})
                </option>
              ))}
            </Select>
          </Field>
          <div className="plan-form-row">
            <Field label="Start">
              <Input type="time" required data-autofocus value={formStartAt} onChange={(e) => setFormStartAt(e.target.value)} />
            </Field>
            <Field label="End">
              <Input type="time" required value={formEndAt} onChange={(e) => setFormEndAt(e.target.value)} />
            </Field>
          </div>
          <Field label="Status">
            <Select value={formStatus} onChange={(e) => setFormStatus(e.target.value)}>
              <option value="planned">Planned</option>
              <option value="completed">Done</option>
              <option value="skipped">Skipped</option>
              <option value="rescheduled">Rescheduled</option>
            </Select>
          </Field>
          <Field label="Intention or notes">
            <Input value={formNotes} onChange={(e) => setFormNotes(e.target.value)} placeholder="e.g. Phone on do-not-disturb" />
          </Field>
          <button type="submit" hidden />
        </form>
      </Modal>

      <AdaptivePlanModal
        isOpen={isAdaptiveModalOpen}
        onClose={() => setIsAdaptiveModalOpen(false)}
        date={selectedDate}
        tasks={actionTasks}
        existingBlocks={blocks}
        onPlanApplied={loadBlocks}
      />
    </div>
  );
};
