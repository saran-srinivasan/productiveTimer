import React, { FormEvent } from "react";
import { TasksSection } from "./TasksSection";
import { LogRow } from "./LogRow";
import { Card, EmptyState } from "./ui";
import { ActiveTimer, FocusSession, FocusStats, FocusTask } from "../types/ledger";

interface WorkspaceSectionProps {
  active: ActiveTimer | null;
  createTask: (e: FormEvent) => void;
  deleteTask: (id: string) => void;
  recentSessions: { items: FocusSession[]; totalCount: number };
  startTask: (id: string, targetMinutes?: number | null) => void;
  stats: FocusStats;
  taskForm: {
    taskName: string;
    taskTarget: number;
    taskColor: string;
    setTaskName: (val: string) => void;
    setTaskTarget: (val: number) => void;
    setTaskColor: (val: string) => void;
  };
  tasks: FocusTask[];
}

export function WorkspaceSection({
  active,
  createTask,
  deleteTask,
  recentSessions,
  startTask,
  stats,
  taskForm,
  tasks,
}: WorkspaceSectionProps) {
  const sessions = recentSessions.items ?? [];
  return (
    <div className="focus-workspace">
      <TasksSection
        active={active}
        onCreateTask={createTask}
        onDeleteTask={deleteTask}
        onStartTask={startTask}
        stats={stats}
        taskForm={taskForm}
        tasks={tasks}
      />
      <Card title="Recent sessions" pillar="focus" className="focus-recent">
        {sessions.length ? (
          <ul className="focus-log-list">
            {sessions.map((session) => (
              <li key={session.id}>
                <LogRow session={session} task={tasks.find((t) => t.id === session.taskId)} />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState compact icon="clock" title="No sessions yet" body="Logged sessions will show up here." />
        )}
      </Card>
    </div>
  );
}
