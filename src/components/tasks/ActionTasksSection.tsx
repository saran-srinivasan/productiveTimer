import React, { useState, useEffect } from "react";
import {
  fetchActionTasksApi,
  createActionTaskApi,
  updateActionTaskApi,
  deleteActionTaskApi,
  fetchProjectsApi,
} from "../../apiClient";
import {
  ActionTaskDto,
  CreateActionTaskRequestDto,
  ProjectDto,
} from "../../types/api";
import { FocusTask } from "../../types/ledger";
import { todayKey } from "../../utils/date";
import { TaskCard } from "./TaskCard";
import { TaskQuickAdd } from "./TaskQuickAdd";
import { Button, EmptyState, Field, Input, Modal, Select, SectionHeader, Skeleton, Tabs, Textarea, useConfirm, useToast } from "../ui";

interface ActionTasksSectionProps {
  focusLanes?: FocusTask[];
  onSelectForTimer?: (task: ActionTaskDto) => void;
}

export const ActionTasksSection: React.FC<ActionTasksSectionProps> = ({
  focusLanes = [],
  onSelectForTimer,
}) => {
  const [tasks, setTasks] = useState<ActionTaskDto[]>([]);
  const [projects, setProjects] = useState<ProjectDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"inbox" | "today" | "by_project" | "completed" | "all">("all");

  // Edit Modal State
  const [editingTask, setEditingTask] = useState<ActionTaskDto | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editPriority, setEditPriority] = useState<"low" | "medium" | "high" | "urgent">("medium");
  const [editStatus, setEditStatus] = useState<any>("ready");
  const [editProjectId, setEditProjectId] = useState<string>("");
  const [editFocusTaskId, setEditFocusTaskId] = useState<string>("");
  const [editEstimate, setEditEstimate] = useState<string>("");
  const [editDueDate, setEditDueDate] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const toast = useToast();
  const confirm = useConfirm();

  const loadData = async () => {
    try {
      setError(null);
      const [fetchedTasks, fetchedProjects] = await Promise.all([
        fetchActionTasksApi(),
        fetchProjectsApi(),
      ]);
      setTasks(fetchedTasks);
      setProjects(fetchedProjects);
    } catch (err: any) {
      setError(err.message || "Failed to load tasks");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAddTask = async (taskPayload: CreateActionTaskRequestDto) => {
    await createActionTaskApi(taskPayload);
    await loadData();
  };

  const handleToggleComplete = async (task: ActionTaskDto) => {
    const isCompleted = task.status === "completed";
    const newStatus = isCompleted ? "ready" : "completed";
    try {
      await updateActionTaskApi(task.id, {
        status: newStatus,
        completed_at: !isCompleted ? new Date().toISOString() : null,
      });
      await loadData();
      if (!isCompleted) toast.success("Task completed");
    } catch (err: any) {
      toast.error("Could not update task: " + err.message);
    }
  };

  const handleDelete = async (id: string) => {
    const ok = await confirm({
      title: "Delete this task?",
      body: "This cannot be undone.",
      confirmLabel: "Delete",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await deleteActionTaskApi(id);
      await loadData();
      toast.success("Task deleted");
    } catch (err: any) {
      toast.error("Could not delete task: " + err.message);
    }
  };

  const openEditModal = (task: ActionTaskDto) => {
    setEditingTask(task);
    setEditTitle(task.title);
    setEditDescription(task.description || "");
    setEditPriority(task.priority);
    setEditStatus(task.status);
    setEditProjectId(task.project_id || "");
    setEditFocusTaskId(task.focus_task_id || "");
    setEditEstimate(task.estimate_minutes ? String(task.estimate_minutes) : "");
    setEditDueDate(task.due_at ? task.due_at.split("T")[0] : "");
  };

  const closeEditModal = () => {
    setEditingTask(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTask || !editTitle.trim()) return;

    try {
      setSaving(true);
      await updateActionTaskApi(editingTask.id, {
        title: editTitle.trim(),
        description: editDescription.trim(),
        priority: editPriority,
        status: editStatus,
        project_id: editProjectId || null,
        focus_task_id: editFocusTaskId || null,
        estimate_minutes: editEstimate ? parseInt(editEstimate, 10) : null,
        due_at: editDueDate ? `${editDueDate}T23:59:59` : null,
      });
      closeEditModal();
      await loadData();
      toast.success("Task updated");
    } catch (err: any) {
      toast.error("Could not save changes: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const todayStr = todayKey();
  const dueDay = (t: ActionTaskDto) => (t.due_at ? t.due_at.split("T")[0] : null);

  const filteredTasks = tasks.filter((t) => {
    if (activeTab === "inbox") return t.status === "inbox";
    if (activeTab === "today") {
      const d = dueDay(t);
      return t.status !== "completed" && t.status !== "archived" && d !== null && d <= todayStr;
    }
    if (activeTab === "completed") return t.status === "completed";
    if (activeTab === "all") return t.status !== "completed" && t.status !== "archived";
    return true;
  });

  const inboxCount = tasks.filter((t) => t.status === "inbox").length;
  const dueTodayCount = tasks.filter((t) => {
    const d = dueDay(t);
    return t.status !== "completed" && t.status !== "archived" && d !== null && d <= todayStr;
  }).length;
  const completedCount = tasks.filter((t) => t.status === "completed").length;
  const totalActive = tasks.filter((t) => t.status !== "completed" && t.status !== "archived").length;

  const groups: { key: string; title: string; items: ActionTaskDto[] }[] =
    activeTab === "completed"
      ? [{ key: "done", title: "Done", items: filteredTasks }]
      : [
          { key: "overdue", title: "Overdue", items: filteredTasks.filter((t) => { const d = dueDay(t); return d !== null && d < todayStr; }) },
          { key: "today", title: "Today", items: filteredTasks.filter((t) => dueDay(t) === todayStr) },
          { key: "upcoming", title: "Upcoming", items: filteredTasks.filter((t) => { const d = dueDay(t); return d !== null && d > todayStr; }) },
          { key: "nodate", title: "No date", items: filteredTasks.filter((t) => dueDay(t) === null) },
        ];

  const renderCard = (t: ActionTaskDto) => (
    <TaskCard
      key={t.id}
      task={t}
      projects={projects}
      focusLanes={focusLanes}
      onToggleComplete={handleToggleComplete}
      onEdit={openEditModal}
      onDelete={handleDelete}
      onSelectForTimer={onSelectForTimer}
    />
  );

  const renderByProject = () => {
    const open = tasks.filter((t) => t.status !== "completed" && t.status !== "archived");
    const unassigned = open.filter((t) => !t.project_id || !projects.some((p) => p.id === t.project_id));
    const sections = [
      ...projects.map((p) => ({ key: p.id, title: p.name, color: p.color, items: open.filter((t) => t.project_id === p.id) })),
      { key: "none", title: "No project", color: undefined as string | undefined, items: unassigned },
    ].filter((g) => g.items.length > 0);
    if (sections.length === 0) {
      return <EmptyState icon="folder" title="Nothing to show" body="Open tasks grouped by project will appear here." />;
    }
    return (
      <div className="task-groups">
        {sections.map((g) => (
          <section key={g.key} className="task-group" style={g.color ? ({ "--task-color": g.color } as React.CSSProperties) : undefined}>
            <SectionHeader level={3} title={g.title} count={g.items.length} />
            <div className="task-list">{g.items.map(renderCard)}</div>
          </section>
        ))}
      </div>
    );
  };

  const emptyCopy: Record<string, { title: string; body: string }> = {
    all: { title: "No open tasks", body: "Add one above and press Enter." },
    inbox: { title: "Inbox is clear", body: "New captures land here until you plan them." },
    today: { title: "Nothing due today", body: "Tasks due today or overdue show up here." },
    completed: { title: "Nothing completed yet", body: "Finished tasks are collected here." },
    by_project: { title: "Nothing to show", body: "" },
  };

  return (
    <div className="task-page">
      <TaskQuickAdd projects={projects} focusLanes={focusLanes} onAddTask={handleAddTask} />

      <Tabs
        label="Task views"
        value={activeTab}
        onChange={(v) => setActiveTab(v as typeof activeTab)}
        items={[
          { value: "all", label: "Active", count: totalActive },
          { value: "inbox", label: "Inbox", count: inboxCount },
          { value: "today", label: "Due today", count: dueTodayCount },
          { value: "by_project", label: "By project" },
          { value: "completed", label: "Done", count: completedCount },
        ]}
        className="task-tabs"
      />

      {loading ? (
        <div className="stack stack--sm" aria-busy="true" aria-label="Loading tasks">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} height={52} />
          ))}
        </div>
      ) : error ? (
        <EmptyState
          icon="cloud-off"
          title="Could not load tasks"
          body={error}
          action={<Button onClick={loadData}>Try again</Button>}
        />
      ) : activeTab === "by_project" ? (
        renderByProject()
      ) : filteredTasks.length === 0 ? (
        <EmptyState icon="check" title={emptyCopy[activeTab].title} body={emptyCopy[activeTab].body} />
      ) : (
        <div className="task-groups">
          {groups
            .filter((g) => g.items.length > 0)
            .map((g) => (
              <section key={g.key} className={`task-group task-group--${g.key}`}>
                {(groups.filter((x) => x.items.length > 0).length > 1 || g.key === "overdue") && (
                  <SectionHeader level={3} title={g.title} count={g.items.length} />
                )}
                <div className="task-list">{g.items.map(renderCard)}</div>
              </section>
            ))}
        </div>
      )}

      <Modal
        open={Boolean(editingTask)}
        onClose={closeEditModal}
        title="Edit task"
        disableOverlayClose
        footer={
          <>
            <Button variant="ghost" onClick={closeEditModal} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="task-edit-form" variant="primary" pillar="focus" loading={saving}>
              Save changes
            </Button>
          </>
        }
      >
        <form id="task-edit-form" className="task-form" onSubmit={handleSaveEdit}>
          <Field label="Title">
            <Input data-autofocus required value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
          </Field>
          <Field label="Description">
            <Textarea rows={3} value={editDescription} onChange={(e) => setEditDescription(e.target.value)} />
          </Field>
          <div className="task-form__row">
            <Field label="Priority">
              <Select value={editPriority} onChange={(e) => setEditPriority(e.target.value as any)}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </Select>
            </Field>
            <Field label="Status">
              <Select value={editStatus} onChange={(e) => setEditStatus(e.target.value as any)}>
                <option value="inbox">Inbox</option>
                <option value="ready">Ready</option>
                <option value="in_progress">In progress</option>
                <option value="blocked">Blocked</option>
                <option value="completed">Completed</option>
              </Select>
            </Field>
          </div>
          <div className="task-form__row">
            <Field label="Project">
              <Select value={editProjectId} onChange={(e) => setEditProjectId(e.target.value)}>
                <option value="">None</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </Select>
            </Field>
            <Field label="Focus lane">
              <Select value={editFocusTaskId} onChange={(e) => setEditFocusTaskId(e.target.value)}>
                <option value="">None</option>
                {focusLanes.map((l) => (
                  <option key={l.id} value={l.id}>{l.name}</option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="task-form__row">
            <Field label="Estimate (minutes)">
              <Input type="number" inputMode="numeric" enterKeyHint="done" min="0" value={editEstimate} onChange={(e) => setEditEstimate(e.target.value)} placeholder="45" />
            </Field>
            <Field label="Due date">
              <Input type="date" value={editDueDate} onChange={(e) => setEditDueDate(e.target.value)} />
            </Field>
          </div>
        </form>
      </Modal>
    </div>
  );
};
