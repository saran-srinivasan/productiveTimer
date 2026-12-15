import React, { useState, useEffect } from "react";
import { createActionTaskApi, fetchProjectsApi } from "../../apiClient";
import { CreateActionTaskRequestDto, ProjectDto } from "../../types/api";
import { FocusTask } from "../../types/ledger";
import { Button, Field, Input, Modal, Select, Textarea, useToast } from "../ui";

interface QuickCaptureModalProps {
  isOpen: boolean;
  onClose: () => void;
  onTaskCreated?: () => void;
  focusLanes?: FocusTask[];
}

export const QuickCaptureModal: React.FC<QuickCaptureModalProps> = ({
  isOpen,
  onClose,
  onTaskCreated,
  focusLanes = [],
}) => {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<"low" | "medium" | "high" | "urgent">("medium");
  const [projectId, setProjectId] = useState<string>("");
  const [focusTaskId, setFocusTaskId] = useState<string>("");
  const [estimateMinutes, setEstimateMinutes] = useState<string>("");
  const [dueDate, setDueDate] = useState<string>("");
  const [projects, setProjects] = useState<ProjectDto[]>([]);
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  useEffect(() => {
    if (isOpen) {
      fetchProjectsApi()
        .then((p) => setProjects(p))
        .catch(() => {});
      setTitle("");
      setDescription("");
      setPriority("medium");
      setProjectId("");
      setFocusTaskId("");
      setEstimateMinutes("");
      setDueDate("");
    }
  }, [isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    try {
      setSaving(true);
      const payload: CreateActionTaskRequestDto = {
        title: title.trim(),
        description: description.trim(),
        priority,
        status: "inbox",
        project_id: projectId || null,
        focus_task_id: focusTaskId || null,
        estimate_minutes: estimateMinutes ? parseInt(estimateMinutes, 10) : null,
        due_at: dueDate ? `${dueDate}T23:59:59` : null,
      };
      await createActionTaskApi(payload);
      toast.success("Task captured to inbox");
      onClose();
      if (onTaskCreated) onTaskCreated();
    } catch (err: any) {
      toast.error("Could not capture task: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title="Quick capture"
      description="Saved to your inbox. Press Ctrl+K any time."
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="quick-capture-form" variant="primary" pillar="focus" loading={saving} disabled={!title.trim()}>
            Capture
          </Button>
        </>
      }
    >
      <form id="quick-capture-form" className="task-form" onSubmit={handleSubmit}>
        <Field label="Title">
          <Input
            data-autofocus
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="What needs doing?"
          />
        </Field>
        <Field label="Notes">
          <Textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Details or definition of done (optional)"
          />
        </Field>
        <div className="task-form__row">
          <Field label="Priority">
            <Select value={priority} onChange={(e) => setPriority(e.target.value as any)}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </Select>
          </Field>
          <Field label="Due date">
            <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </Field>
        </div>
        <div className="task-form__row">
          {projects.length > 0 && (
            <Field label="Project">
              <Select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
                <option value="">No project</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </Select>
            </Field>
          )}
          {focusLanes.length > 0 && (
            <Field label="Focus lane">
              <Select value={focusTaskId} onChange={(e) => setFocusTaskId(e.target.value)}>
                <option value="">No lane</option>
                {focusLanes.map((l) => (
                  <option key={l.id} value={l.id}>{l.name}</option>
                ))}
              </Select>
            </Field>
          )}
          <Field label="Estimate (minutes)">
            <Input type="number" inputMode="numeric" enterKeyHint="done" min="0" value={estimateMinutes} onChange={(e) => setEstimateMinutes(e.target.value)} placeholder="30" />
          </Field>
        </div>
      </form>
    </Modal>
  );
};
