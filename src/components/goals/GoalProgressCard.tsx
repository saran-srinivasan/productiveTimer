import React, { useState } from "react";
import { GoalWithMilestonesDto, GoalMilestoneDto, ProjectDto } from "../../types/api";
import { ActivityRings, Badge, Button, Card, Icon, IconButton, Input, Tone } from "../ui";

interface GoalProgressCardProps {
  goal: GoalWithMilestonesDto;
  projects?: ProjectDto[];
  onUpdateGoal: (goal: GoalWithMilestonesDto) => void;
  onDeleteGoal: (id: string) => void;
  onAddMilestone: (goalId: string, title: string, targetDate?: string) => Promise<void>;
  onToggleMilestone: (goalId: string, milestone: GoalMilestoneDto) => Promise<void>;
  onDeleteMilestone: (goalId: string, milestoneId: string) => Promise<void>;
}

const STATUS_LABEL: Record<string, string> = {
  in_progress: "In progress",
  completed: "Completed",
  paused: "Paused",
  archived: "Archived",
};

const daysUntil = (dateStr: string): number | null => {
  if (!dateStr) return null;
  const target = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / 86400000);
};

export const GoalProgressCard: React.FC<GoalProgressCardProps> = ({
  goal,
  projects = [],
  onUpdateGoal,
  onDeleteGoal,
  onAddMilestone,
  onToggleMilestone,
  onDeleteMilestone,
}) => {
  const [newMilestoneTitle, setNewMilestoneTitle] = useState("");
  const [newMilestoneDate, setNewMilestoneDate] = useState("");
  const [showAddMilestone, setShowAddMilestone] = useState(false);
  const [adding, setAdding] = useState(false);

  const project = projects.find((p) => p.id === goal.project_id);
  const pct = Math.max(0, Math.min(100, Math.round(goal.progress_percentage)));
  const isComplete = goal.status === "completed" || goal.progress_percentage >= 100;
  const left = daysUntil(goal.target_date);
  const overdue = !isComplete && left !== null && left < 0;

  const deadline =
    isComplete ? "Done" : left === null ? "No deadline" : left < 0 ? `${-left}d overdue` : left === 0 ? "Due today" : `${left}d left`;

  const statusTone: Tone = overdue ? "danger" : isComplete ? "train" : goal.status === "in_progress" ? "plan" : "neutral";
  const doneMilestones = goal.milestones.filter((m) => m.status === "completed").length;

  const handleCreateMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMilestoneTitle.trim()) return;
    try {
      setAdding(true);
      await onAddMilestone(goal.id, newMilestoneTitle.trim(), newMilestoneDate || undefined);
      setNewMilestoneTitle("");
      setNewMilestoneDate("");
      setShowAddMilestone(false);
    } finally {
      setAdding(false);
    }
  };

  return (
    <Card as="article" pillar={isComplete ? "train" : "plan"} className={isComplete ? "goal-card goal-card--done" : "goal-card"}>
      <div className="goal-card__top">
        <div className="goal-card__ring" role="img" aria-label={`${goal.title}: ${pct}% complete`}>
          <div aria-hidden="true">
            <ActivityRings
              size={104}
              stroke={11}
              rings={[{ value: pct, max: 100, pillar: isComplete ? "train" : "plan", label: `${pct}% complete` }]}
            >
              <span className="goal-card__pct num">{pct}<small>%</small></span>
            </ActivityRings>
          </div>
        </div>
        <div className="goal-card__head">
          <div className="goal-card__badges">
            <Badge tone="neutral">{goal.goal_type}</Badge>
            <Badge tone={statusTone} dot>
              {overdue ? "Overdue" : STATUS_LABEL[goal.status] ?? goal.status}
            </Badge>
          </div>
          <h3 className="goal-card__title">{goal.title}</h3>
          {project && (
            <span className="goal-card__project" style={project.color ? ({ "--c": project.color } as React.CSSProperties) : undefined}>
              <Icon name="folder" size={13} /> {project.name}
            </span>
          )}
        </div>
      </div>

      <div className="goal-card__metrics">
        <div className="goal-card__figure">
          <strong className="num">{typeof goal.current_value === "number" ? Number(goal.current_value.toFixed(1)) : goal.current_value}</strong>
          <span className="goal-card__of">
            of {goal.target_value} {goal.unit}
          </span>
        </div>
        <div className="goal-card__dates mono">
          <span>
            {goal.start_date} to {goal.target_date}
          </span>
          <span className={overdue ? "goal-card__left is-overdue" : "goal-card__left"}>{deadline}</span>
        </div>
      </div>

      <div className="goal-card__milestones">
        <div className="goal-card__ms-head">
          <span className="goal-card__ms-title">
            Milestones <span className="mono muted">{doneMilestones}/{goal.milestones.length}</span>
          </span>
          <Button size="sm" variant="ghost" icon={showAddMilestone ? "x" : "plus"} onClick={() => setShowAddMilestone(!showAddMilestone)}>
            {showAddMilestone ? "Cancel" : "Milestone"}
          </Button>
        </div>

        {showAddMilestone && (
          <form className="goal-card__ms-form" onSubmit={handleCreateMilestone}>
            <Input
              required
              data-autofocus
              aria-label="Milestone title"
              placeholder="What needs to be delivered?"
              value={newMilestoneTitle}
              onChange={(e) => setNewMilestoneTitle(e.target.value)}
            />
            <Input type="date" aria-label="Milestone date" value={newMilestoneDate} onChange={(e) => setNewMilestoneDate(e.target.value)} />
            <Button type="submit" variant="primary" loading={adding}>
              Add
            </Button>
          </form>
        )}

        {goal.milestones.length > 0 ? (
          <ul className="goal-card__ms-list">
            {goal.milestones.map((m) => {
              const isDone = m.status === "completed";
              return (
                <li key={m.id} className={isDone ? "goal-ms is-done" : "goal-ms"}>
                  <label className="goal-ms__label">
                    <input type="checkbox" checked={isDone} onChange={() => onToggleMilestone(goal.id, m)} />
                    <span className="goal-ms__text">{m.title}</span>
                  </label>
                  {m.target_date && <span className="goal-ms__date mono">{m.target_date}</span>}
                  <IconButton label={`Delete milestone ${m.title}`} icon="x" size="sm" onClick={() => onDeleteMilestone(goal.id, m.id)} />
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="goal-card__ms-empty">No milestones yet. Break this goal into checkpoints.</p>
        )}
      </div>

      <div className="goal-card__actions">
        <Button size="sm" icon="edit" onClick={() => onUpdateGoal(goal)}>
          Edit
        </Button>
        <Button size="sm" variant="danger" icon="trash" onClick={() => onDeleteGoal(goal.id)}>
          Delete
        </Button>
      </div>
    </Card>
  );
};
