import React, { useState, useEffect } from "react";
import {
  ActionTaskDto,
  PlannedBlockWithTaskDto,
  CreatePlannedBlockRequestDto,
} from "../../types/api";
import {
  generateAdaptiveDailyPlan,
  AdaptivePlanProposal,
  ProposedBlock,
} from "../../utils/adaptivePlanner";
import { createPlannedBlockApi } from "../../apiClient";
import { Badge, Button, EmptyState, Field, Input, Modal, cx, useToast } from "../ui";

interface AdaptivePlanModalProps {
  isOpen: boolean;
  onClose: () => void;
  date: string;
  tasks: ActionTaskDto[];
  existingBlocks: PlannedBlockWithTaskDto[];
  estimationBiasFactor?: number;
  onPlanApplied: () => void;
}

export const AdaptivePlanModal: React.FC<AdaptivePlanModalProps> = ({
  isOpen,
  onClose,
  date,
  tasks,
  existingBlocks,
  estimationBiasFactor = 1.0,
  onPlanApplied,
}) => {
  const [workStart, setWorkStart] = useState("09:00");
  const [workEnd, setWorkEnd] = useState("17:30");
  const [capacityHours, setCapacityHours] = useState(7);
  const [proposal, setProposal] = useState<AdaptivePlanProposal | null>(null);
  const [selectedBlocks, setSelectedBlocks] = useState<ProposedBlock[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();

  // Generate proposal whenever params change
  useEffect(() => {
    if (!isOpen) return;

    const prop = generateAdaptiveDailyPlan(tasks, {
      date,
      workStart,
      workEnd,
      breakStart: "12:30",
      breakDurationMinutes: 60,
      dailyCapacityMaxMinutes: capacityHours * 60,
      estimationBiasFactor,
      existingBlocks,
    });
    setProposal(prop);
    setSelectedBlocks(prop.proposedBlocks);
  }, [isOpen, date, tasks, existingBlocks, workStart, workEnd, capacityHours, estimationBiasFactor]);

  const toggleBlock = (block: ProposedBlock) => {
    if (selectedBlocks.some((b) => b.action_task_id === block.action_task_id && b.start_at === block.start_at)) {
      setSelectedBlocks((prev) =>
        prev.filter((b) => !(b.action_task_id === block.action_task_id && b.start_at === block.start_at)),
      );
    } else {
      setSelectedBlocks((prev) => [...prev, block]);
    }
  };

  const handleApplySchedule = async () => {
    if (selectedBlocks.length === 0) {
      onClose();
      return;
    }
    try {
      setSubmitting(true);
      setError(null);

      // Write selected blocks to backend sequentially or parallel
      await Promise.all(
        selectedBlocks.map((b) => {
          const req: CreatePlannedBlockRequestDto = {
            action_task_id: b.action_task_id,
            plan_date: b.plan_date,
            start_at: b.start_at,
            end_at: b.end_at,
            notes: b.notes,
          };
          return createPlannedBlockApi(req);
        }),
      );

      toast.success(`${selectedBlocks.length} block${selectedBlocks.length === 1 ? "" : "s"} scheduled`);
      onPlanApplied();
      onClose();
    } catch (err: any) {
      setError(err.message || "Failed to schedule proposed blocks");
    } finally {
      setSubmitting(false);
    }
  };

  const totalSelectedMin = selectedBlocks.reduce((acc, b) => acc + b.duration_minutes, 0);

  const footer = (
    <>
      <span className="plan-adapt__total mono">
        {Math.round((totalSelectedMin / 60) * 10) / 10}h of {capacityHours}h capacity
      </span>
      <Button variant="ghost" onClick={onClose} disabled={submitting}>
        Dismiss
      </Button>
      <Button
        variant="primary"
        pillar="plan"
        id="apply-adaptive-plan-btn"
        loading={submitting}
        disabled={selectedBlocks.length === 0}
        onClick={handleApplySchedule}
      >
        {`Accept schedule (${selectedBlocks.length} ${selectedBlocks.length === 1 ? "block" : "blocks"})`}
      </Button>
    </>
  );

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      size="lg"
      title="Suggested schedule"
      description={`Draft plan for ${date}. Untick anything you do not want.`}
      footer={footer}
    >
      <div className="plan-adapt__config">
        <Field label="Work window">
          <div className="plan-adapt__pair">
            <Input type="time" value={workStart} onChange={(e) => setWorkStart(e.target.value)} aria-label="Work start" />
            <span className="muted">to</span>
            <Input type="time" value={workEnd} onChange={(e) => setWorkEnd(e.target.value)} aria-label="Work end" />
          </div>
        </Field>
        <Field label="Capacity (hours)">
          <Input
            type="number"
            inputMode="numeric"
            min={1}
            max={16}
            value={capacityHours}
            onChange={(e) => setCapacityHours(Number(e.target.value) || 6)}
          />
        </Field>
        <div className="plan-adapt__bias">
          <span className="plan-adapt__bias-label">Estimate adjustment</span>
          <span className="mono">{estimationBiasFactor.toFixed(2)}x</span>
        </div>
      </div>

      {error && (
        <p className="plan-adapt__error" role="alert">
          {error}
        </p>
      )}

      {proposal && proposal.proposedBlocks.length > 0 ? (
        <ul className="plan-adapt__list">
          {proposal.proposedBlocks.map((b) => {
            const key = `${b.action_task_id}-${b.start_at}`;
            const isSelected = selectedBlocks.some(
              (sb) => sb.action_task_id === b.action_task_id && sb.start_at === b.start_at,
            );
            return (
              <li key={key}>
                <label className={cx("plan-adapt__item", isSelected && "is-selected")}>
                  <input type="checkbox" checked={isSelected} onChange={() => toggleBlock(b)} />
                  <span className="plan-adapt__text">
                    <span className="plan-adapt__title truncate" title={b.task_title}>
                      {b.task_title}
                    </span>
                    {b.notes && <span className="plan-adapt__notes">{b.notes}</span>}
                  </span>
                  <Badge tone={b.priority === "urgent" ? "danger" : b.priority === "high" ? "accent" : "neutral"}>{b.priority}</Badge>
                  <span className="plan-adapt__when mono">
                    {b.start_at} - {b.end_at}
                    <span className="plan-adapt__dur">
                      {b.duration_minutes}m (was {b.original_estimate_minutes}m)
                    </span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState compact icon="calendar" title="Nothing to schedule" body="There are no actionable tasks, or the free capacity is used up." />
      )}
    </Modal>
  );
};
