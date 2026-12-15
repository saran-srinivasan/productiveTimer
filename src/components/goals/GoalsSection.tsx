import React, { useState, useEffect } from "react";
import {
  fetchGoalsApi,
  createGoalApi,
  updateGoalApi,
  deleteGoalApi,
  addMilestoneApi,
  updateMilestoneApi,
  deleteMilestoneApi,
  fetchProjectsApi,
} from "../../apiClient";
import { GoalWithMilestonesDto, GoalMilestoneDto, CreateGoalRequestDto, ProjectDto } from "../../types/api";
import { Button, EmptyState, Field, Input, Modal, Select, Skeleton, StatTile, Tabs, useConfirm, useToast } from "../ui";
import { GoalProgressCard } from "./GoalProgressCard";
import { addDaysKey, todayKey } from "../../utils/date";

type StatusTab = "active" | "completed" | "all";

const isGoalComplete = (g: GoalWithMilestonesDto) => g.status === "completed" || g.progress_percentage >= 100;

export const GoalsSection: React.FC<{ createTick?: number }> = ({ createTick = 0 }) => {
  const toast = useToast();
  const confirm = useConfirm();
  const [goals, setGoals] = useState<GoalWithMilestonesDto[]>([]);
  const [projects, setProjects] = useState<ProjectDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [tab, setTab] = useState<StatusTab>("active");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [projectFilter, setProjectFilter] = useState<string>("all");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<GoalWithMilestonesDto | null>(null);
  const [formTitle, setFormTitle] = useState("");
  const [formType, setFormType] = useState<string>("outcome");
  const [formTargetValue, setFormTargetValue] = useState<number>(100);
  const [formUnit, setFormUnit] = useState("%");
  const [formProjectId, setFormProjectId] = useState<string>("");
  const [formStartDate, setFormStartDate] = useState(todayKey());
  const [formTargetDate, setFormTargetDate] = useState("");
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);
      const [goalsData, projectsData] = await Promise.all([fetchGoalsApi(), fetchProjectsApi()]);
      setGoals(goalsData);
      setProjects(projectsData);
    } catch (err: any) {
      setError(err.message || "Failed to load goals");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openCreateModal = () => {
    setEditingGoal(null);
    setFormTitle("");
    setFormType("outcome");
    setFormTargetValue(100);
    setFormUnit("%");
    setFormProjectId("");
    setFormStartDate(todayKey());
    setFormTargetDate(addDaysKey(todayKey(), 30));
    setIsModalOpen(true);
  };

  // Header button in GoalsPage bumps createTick.
  useEffect(() => {
    if (createTick > 0) openCreateModal();
  }, [createTick]);

  const openEditModal = (goal: GoalWithMilestonesDto) => {
    setEditingGoal(goal);
    setFormTitle(goal.title);
    setFormType(goal.goal_type);
    setFormTargetValue(goal.target_value);
    setFormUnit(goal.unit);
    setFormProjectId(goal.project_id || "");
    setFormStartDate(goal.start_date || "");
    setFormTargetDate(goal.target_date || "");
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingGoal(null);
  };

  const handleGoalTypeChange = (type: string) => {
    setFormType(type);
    if (type === "outcome") {
      setFormTargetValue(100);
      setFormUnit("%");
    } else if (type === "time") {
      setFormTargetValue(20);
      setFormUnit("hrs");
    } else if (type === "consistency") {
      setFormTargetValue(25);
      setFormUnit("days");
    } else if (type === "training") {
      setFormTargetValue(12);
      setFormUnit("sessions");
    } else if (type === "habit") {
      setFormTargetValue(30);
      setFormUnit("streaks");
    }
  };

  const handleSave = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!formTitle.trim()) return;
    try {
      setSaving(true);
      if (editingGoal) {
        await updateGoalApi(editingGoal.id, {
          title: formTitle.trim(),
          target_value: Number(formTargetValue),
          unit: formUnit.trim(),
          project_id: formProjectId || null,
          start_date: formStartDate,
          target_date: formTargetDate,
        });
      } else {
        const payload: CreateGoalRequestDto = {
          title: formTitle.trim(),
          goal_type: formType,
          target_value: Number(formTargetValue),
          current_value: 0,
          unit: formUnit.trim(),
          project_id: formProjectId || null,
          start_date: formStartDate,
          target_date: formTargetDate,
          status: "in_progress",
        };
        await createGoalApi(payload);
      }
      toast.success(editingGoal ? "Goal updated" : "Goal created");
      closeModal();
      await loadData();
    } catch (err: any) {
      toast.error("Could not save goal: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteGoal = async (id: string) => {
    const goal = goals.find((g) => g.id === id);
    const ok = await confirm({
      title: "Delete this goal?",
      body: goal ? `"${goal.title}" and its milestones will be removed.` : undefined,
      confirmLabel: "Delete goal",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await deleteGoalApi(id);
      toast.success("Goal deleted");
      await loadData();
    } catch (err: any) {
      toast.error("Could not delete goal: " + err.message);
    }
  };

  const handleAddMilestone = async (goalId: string, title: string, targetDate?: string) => {
    try {
      await addMilestoneApi(goalId, { title, target_date: targetDate || null });
      toast.success("Milestone added");
      await loadData();
    } catch (err: any) {
      toast.error("Could not add milestone: " + err.message);
    }
  };

  const handleToggleMilestone = async (goalId: string, milestone: GoalMilestoneDto) => {
    try {
      const isCompleted = milestone.status === "completed";
      await updateMilestoneApi(goalId, milestone.id, {
        status: isCompleted ? "pending" : "completed",
        completed_at: isCompleted ? null : new Date().toISOString(),
      });
      await loadData();
    } catch (err: any) {
      toast.error("Could not update milestone: " + err.message);
    }
  };

  const handleDeleteMilestone = async (goalId: string, milestoneId: string) => {
    try {
      await deleteMilestoneApi(goalId, milestoneId);
      toast.success("Milestone deleted");
      await loadData();
    } catch (err: any) {
      toast.error("Could not delete milestone: " + err.message);
    }
  };

  const byOther = goals.filter((g) => {
    if (typeFilter !== "all" && g.goal_type !== typeFilter) return false;
    if (projectFilter !== "all" && g.project_id !== projectFilter) return false;
    return true;
  });
  const activeGoals = byOther.filter((g) => !isGoalComplete(g) && g.status !== "archived");
  const completedGoals = byOther.filter(isGoalComplete);
  const filteredGoals = tab === "active" ? activeGoals : tab === "completed" ? completedGoals : byOther;

  const totalGoals = goals.length;
  const avgProgress = totalGoals > 0 ? Math.round(goals.reduce((acc, g) => acc + g.progress_percentage, 0) / totalGoals) : 0;
  const inProgress = goals.filter((g) => g.status === "in_progress" && g.progress_percentage < 100).length;
  const doneTotal = goals.filter(isGoalComplete).length;

  const modalFooter = (
    <>
      <Button variant="ghost" onClick={closeModal} disabled={saving}>
        Cancel
      </Button>
      <Button variant="primary" pillar="plan" loading={saving} onClick={() => handleSave()}>
        {editingGoal ? "Save goal" : "Create goal"}
      </Button>
    </>
  );

  return (
    <div className="goal-page stack stack--lg">
      <div className="goal-stats">
        <StatTile pillar="plan" label="Goals" value={totalGoals} />
        <StatTile pillar="plan" label="In progress" value={inProgress} />
        <StatTile pillar="plan" label="Completed" value={doneTotal} />
        <StatTile pillar="plan" label="Average progress" value={`${avgProgress}%`} />
      </div>

      <div className="goal-filters">
        <Tabs<StatusTab>
          label="Goal status"
          value={tab}
          onChange={setTab}
          items={[
            { value: "active", label: "Active", count: activeGoals.length },
            { value: "completed", label: "Completed", count: completedGoals.length },
            { value: "all", label: "All", count: byOther.length },
          ]}
        />
        <div className="goal-filters__selects">
          <Select aria-label="Filter by type" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
            <option value="all">All types</option>
            <option value="outcome">Outcome</option>
            <option value="time">Time target</option>
            <option value="consistency">Consistency</option>
            <option value="training">Training</option>
            <option value="habit">Habit</option>
          </Select>
          <Select aria-label="Filter by project" value={projectFilter} onChange={(e) => setProjectFilter(e.target.value)}>
            <option value="all">All projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {loading ? (
        <div className="goal-grid" aria-busy="true" aria-label="Loading goals">
          <Skeleton height={260} />
          <Skeleton height={260} />
        </div>
      ) : error ? (
        <EmptyState icon="alert" title="Could not load goals" body={error} action={<Button onClick={loadData}>Try again</Button>} />
      ) : filteredGoals.length === 0 ? (
        <EmptyState
          icon="target"
          title={goals.length === 0 ? "No goals yet" : "No goals match"}
          body={
            goals.length === 0
              ? "Set an outcome, a time commitment or a consistency target to steer your days."
              : "Try another tab or clear the filters."
          }
          action={
            <Button variant="primary" pillar="plan" icon="plus" onClick={openCreateModal}>
              Create a goal
            </Button>
          }
        />
      ) : (
        <div className="goal-grid">
          {filteredGoals.map((goal) => (
            <GoalProgressCard
              key={goal.id}
              goal={goal}
              projects={projects}
              onUpdateGoal={openEditModal}
              onDeleteGoal={handleDeleteGoal}
              onAddMilestone={handleAddMilestone}
              onToggleMilestone={handleToggleMilestone}
              onDeleteMilestone={handleDeleteMilestone}
            />
          ))}
        </div>
      )}

      <Modal open={isModalOpen} onClose={closeModal} title={editingGoal ? "Edit goal" : "New goal"} footer={modalFooter}>
        <form className="stack" onSubmit={handleSave}>
          <Field label="Title">
            <Input
              required
              data-autofocus
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="e.g. Ship v1, focus 50 hours, 20 gym sessions"
            />
          </Field>
          <div className="goal-form-row">
            <Field label="Type" hint={editingGoal ? "Type cannot change after creation." : undefined}>
              <Select disabled={!!editingGoal} value={formType} onChange={(e) => handleGoalTypeChange(e.target.value)}>
                <option value="outcome">Outcome (milestones)</option>
                <option value="time">Time (logged focus hours)</option>
                <option value="consistency">Consistency (active days)</option>
                <option value="training">Training (workout count)</option>
                <option value="habit">Habit adherence</option>
              </Select>
            </Field>
            <Field label="Project">
              <Select value={formProjectId} onChange={(e) => setFormProjectId(e.target.value)}>
                <option value="">No project</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="goal-form-row">
            <Field label="Target">
              <Input
                type="number"
                inputMode="decimal"
                enterKeyHint="next"
                min="1"
                step="any"
                required
                value={formTargetValue}
                onChange={(e) => setFormTargetValue(parseFloat(e.target.value) || 0)}
              />
            </Field>
            <Field label="Unit" hint="For example %, hrs, days, reps">
              <Input required value={formUnit} onChange={(e) => setFormUnit(e.target.value)} />
            </Field>
          </div>
          <div className="goal-form-row">
            <Field label="Start date">
              <Input type="date" required value={formStartDate} onChange={(e) => setFormStartDate(e.target.value)} />
            </Field>
            <Field label="Target date">
              <Input type="date" required value={formTargetDate} onChange={(e) => setFormTargetDate(e.target.value)} />
            </Field>
          </div>
          <button type="submit" hidden />
        </form>
      </Modal>
    </div>
  );
};
