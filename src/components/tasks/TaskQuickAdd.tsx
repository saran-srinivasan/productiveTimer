import React, { useState } from "react";
import { CreateActionTaskRequestDto, ProjectDto } from "../../types/api";
import { FocusTask } from "../../types/ledger";
import { Button, Chip, Icon, Input, Select, useToast } from "../ui";

interface TaskQuickAddProps {
  projects?: ProjectDto[];
  focusLanes?: FocusTask[];
  defaultProjectId?: string;
  onAddTask: (task: CreateActionTaskRequestDto) => Promise<void>;
}

export const TaskQuickAdd: React.FC<TaskQuickAddProps> = ({
  projects = [],
  focusLanes = [],
  defaultProjectId,
  onAddTask,
}) => {
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<"low" | "medium" | "high" | "urgent">("medium");
  const [projectId, setProjectId] = useState<string>(defaultProjectId || "");
  const [focusTaskId, setFocusTaskId] = useState<string>("");
  const [estimateMinutes, setEstimateMinutes] = useState<number | undefined>(undefined);
  const [dueDate, setDueDate] = useState<string>("");
  const [isExpanded, setIsExpanded] = useState(false);
  const [loading, setLoading] = useState(false);
  const toast = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    try {
      setLoading(true);
      await onAddTask({
        title: title.trim(),
        priority,
        project_id: projectId || null,
        focus_task_id: focusTaskId || null,
        estimate_minutes: estimateMinutes || null,
        due_at: dueDate ? `${dueDate}T23:59:59` : null,
        status: "inbox",
      });
      toast.success("Task added");
      setTitle("");
      setDueDate("");
      setEstimateMinutes(undefined);
      setIsExpanded(false);
    } catch (err: any) {
      toast.error("Could not add task: " + (err?.message ?? "unknown error"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="task-quick">
      <div className="task-quick__bar">
        <Icon name="plus" size={16} />
        <Input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onFocus={() => setIsExpanded(true)}
          placeholder="Add a task and press Enter"
          aria-label="New task title"
          enterKeyHint="done"
          autoComplete="off"
        />
        <Button type="submit" variant="primary" pillar="focus" loading={loading} disabled={!title.trim()}>
          Add
        </Button>
      </div>

      {isExpanded && (
        <div className="task-quick__opts">
          <label className="task-quick__opt">
            <span>Priority</span>
            <Select value={priority} onChange={(e) => setPriority(e.target.value as any)}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </Select>
          </label>

          {projects.length > 0 && (
            <label className="task-quick__opt">
              <span>Project</span>
              <Select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
                <option value="">No project</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </label>
          )}

          {focusLanes.length > 0 && (
            <label className="task-quick__opt">
              <span>Lane</span>
              <Select value={focusTaskId} onChange={(e) => setFocusTaskId(e.target.value)}>
                <option value="">No lane</option>
                {focusLanes.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </Select>
            </label>
          )}

          <label className="task-quick__opt">
            <span>Due</span>
            <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </label>

          <div className="task-quick__opt" role="group" aria-label="Estimate">
            <span>Estimate</span>
            <div className="task-quick__chips">
              {[15, 30, 45, 60, 90].map((mins) => (
                <Chip
                  key={mins}
                  selected={estimateMinutes === mins}
                  onClick={() => setEstimateMinutes(estimateMinutes === mins ? undefined : mins)}
                >
                  {mins}m
                </Chip>
              ))}
            </div>
          </div>
        </div>
      )}
    </form>
  );
};
