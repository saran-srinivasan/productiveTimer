import React, { useState, useEffect } from "react";
import { fetchDailyReviewApi, upsertDailyReviewApi } from "../../apiClient";
import { UpsertDailyReviewRequestDto } from "../../types/api";
import { Button, Field, Input, Modal, Skeleton, Textarea, cx, useToast } from "../ui";
import { todayKey } from "../../utils/date";

interface DailyReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialDate?: string;
  /** Called after a review is saved successfully. */
  onSaved?: (date: string) => void;
}

function RatingPicker({ label, value, onChange, pillar = "train" }: { label: string; value: number; onChange: (n: number) => void; pillar?: "train" | "focus" }) {
  return (
    <div className={cx("review-rating", `review-rating--${pillar}`)}>
      <span className="review-rating__label">{label}</span>
      <div className="review-rating__row" role="radiogroup" aria-label={label}>
        {[1, 2, 3, 4, 5].map((lvl) => (
          <button
            key={lvl}
            type="button"
            role="radio"
            aria-checked={value === lvl}
            className={cx("review-rating__btn num", value === lvl && "is-selected")}
            onClick={() => onChange(lvl)}
          >
            {lvl}
          </button>
        ))}
      </div>
      <span className="review-rating__scale"><span>Low</span><span>High</span></span>
    </div>
  );
}

export const DailyReviewModal: React.FC<DailyReviewModalProps> = ({ isOpen, onClose, initialDate, onSaved }) => {
  const toast = useToast();
  const [reviewDate, setReviewDate] = useState<string>(initialDate || todayKey());
  const [accomplishments, setAccomplishments] = useState<string>("");
  const [blockers, setBlockers] = useState<string>("");
  const [reflection, setReflection] = useState<string>("");
  const [energyRating, setEnergyRating] = useState<number>(4);
  const [focusRating, setFocusRating] = useState<number>(4);
  const [loading, setLoading] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);

  // Re-sync the date each time the modal opens for a (possibly different) day.
  useEffect(() => {
    if (isOpen && initialDate) setReviewDate(initialDate);
  }, [isOpen, initialDate]);

  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;
    const loadReview = async () => {
      try {
        setLoading(true);
        const data = await fetchDailyReviewApi(reviewDate);
        if (cancelled) return;
        setAccomplishments(data?.accomplishments || "");
        setBlockers(data?.blockers || "");
        setReflection(data?.reflection || "");
        setEnergyRating(data?.energy_rating || 4);
        setFocusRating(data?.focus_rating || 4);
      } catch {
        // Fallback to fresh form
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadReview();
    return () => {
      cancelled = true;
    };
  }, [isOpen, reviewDate]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      setSaving(true);
      const payload: UpsertDailyReviewRequestDto = {
        accomplishments: accomplishments.trim(),
        blockers: blockers.trim(),
        reflection: reflection.trim(),
        energy_rating: energyRating,
        focus_rating: focusRating,
      };
      await upsertDailyReviewApi(reviewDate, payload);
      toast.success("Daily review saved");
      onSaved?.(reviewDate);
      onClose();
    } catch (err: any) {
      toast.error("Could not save review: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      size="md"
      title="Daily review"
      description="Close the day: note what happened and what to carry forward."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Discard</Button>
          <Button variant="primary" pillar="habit" type="submit" form="daily-review-form" loading={saving} disabled={loading}>
            Save review
          </Button>
        </>
      }
    >
      <form id="daily-review-form" className="stack review-daily" onSubmit={handleSave}>
        <Field label="Day">
          <Input type="date" value={reviewDate} onChange={(e) => e.target.value && setReviewDate(e.target.value)} />
        </Field>

        {loading ? (
          <div className="stack stack--sm" aria-busy="true" aria-label="Loading review">
            <Skeleton height={72} />
            <Skeleton height={56} />
            <Skeleton height={56} />
          </div>
        ) : (
          <>
            <Field label="What got done today?">
              <Textarea
                data-autofocus
                rows={3}
                value={accomplishments}
                onChange={(e) => setAccomplishments(e.target.value)}
                placeholder="Tasks closed, things shipped, workouts finished"
              />
            </Field>
            <Field label="What got in the way?">
              <Textarea
                rows={2}
                value={blockers}
                onChange={(e) => setBlockers(e.target.value)}
                placeholder="Interruptions, poor sleep, unclear next steps"
              />
            </Field>
            <Field label="What will you do differently tomorrow?">
              <Textarea
                rows={2}
                value={reflection}
                onChange={(e) => setReflection(e.target.value)}
                placeholder="One lesson, one intention"
              />
            </Field>
            <div className="review-daily__ratings">
              <RatingPicker label="Energy" value={energyRating} onChange={setEnergyRating} />
              <RatingPicker label="Focus quality" value={focusRating} onChange={setFocusRating} pillar="focus" />
            </div>
          </>
        )}
      </form>
    </Modal>
  );
};
