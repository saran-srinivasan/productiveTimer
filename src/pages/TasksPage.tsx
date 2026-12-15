import React from "react";
import { useNavigate } from "@tanstack/react-router";
import { PageHeader, Icon, useToast } from "../components/ui";
import { ActionTasksSection } from "../components/tasks/ActionTasksSection";
import { useLedgerContext } from "../context/LedgerContext";
import { ActionTaskDto } from "../types/api";

export function TasksPage() {
  const { data, taskActions } = useLedgerContext();
  const navigate = useNavigate();
  const toast = useToast();

  // Start the task's linked lane (when free) and jump to the timer.
  const focusOn = (task: ActionTaskDto) => {
    const lane = data.tasks.find((l) => l.id === task.focus_task_id);
    if (lane && !data.active) {
      taskActions.startTask(lane.id, task.estimate_minutes || null);
      toast.success(`Focus started: ${lane.name}`);
    } else if (!lane && !data.active) {
      toast.info("Pick a lane to focus on this task");
    }
    navigate({ to: "/focus" });
  };

  return (
    <>
      <PageHeader
        title="Tasks"
        subtitle="Capture, prioritise and finish."
        actions={
          <span className="muted task-hint">
            <Icon name="keyboard" size={14} /> <kbd className="kbd">Ctrl</kbd> <kbd className="kbd">K</kbd> quick capture
          </span>
        }
      />
      <ActionTasksSection focusLanes={data.tasks} onSelectForTimer={focusOn} />
    </>
  );
}
