import React, { useState, useEffect, useMemo } from "react";
import { Link } from "@tanstack/react-router";
import {
  fetchHabitsApi,
  createHabitApi,
  updateHabitApi,
  deleteHabitApi,
  toggleHabitApi,
} from "../../apiClient";
import { HabitWithHistoryDto, CreateHabitRequestDto } from "../../types/api";
import { HabitRow } from "./HabitRow";
import {
  Button,
  Card,
  EmptyState,
  Field,
  Icon,
  Input,
  SectionHeader,
  Select,
  Skeleton,
  StatTile,
  Modal,
  cx,
  useConfirm,
  useToast,
} from "../ui";
import { todayKeyOffset } from "../../utils/date";
import { useAuth } from "../../context/AuthContext";

// Stored as the habit's `color` string; rendered through a CSS custom property.
const HABIT_COLORS = ["#2EE6A6", "#FFC93C", "#4D8DFF", "#FF6A3D", "#B26BFF", "#FF5C9E", "#19D3E6", "#A3E635"];

const COLOR_NAMES = ["Mint", "Sun", "Blue", "Blaze", "Violet", "Pink", "Cyan", "Lime"];

const localDay = (offset = 0) => todayKeyOffset(offset);

export const HabitsSection: React.FC = () => {
  const { role, openAuthModal } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [habits, setHabits] = useState<HabitWithHistoryDto[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingHabit, setEditingHabit] = useState<HabitWithHistoryDto | null>(null);
  const [formName, setFormName] = useState<string>("");
  const [formSchedule, setFormSchedule] = useState<string>("daily");
  const [formColor, setFormColor] = useState<string>(HABIT_COLORS[0]);
  const [formFrequency, setFormFrequency] = useState<number>(1);
  const [saving, setSaving] = useState<boolean>(false);

  // Rolling 7 days ending today (UTC day keys, matching the API)
  const last7Days = useMemo(() => {
    const days: string[] = [];
    for (let i = 6; i >= 0; i--) days.push(localDay(-i));
    return days;
  }, []);

  const todayStr = useMemo(() => localDay(), []);

  const loadHabits = async (initial = false) => {
    try {
      if (initial) setLoading(true);
      setError(null);
      const data = await fetchHabitsApi();
      setHabits(data);
    } catch (err: any) {
      setError(err.message || "Failed to load habits");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHabits(true);
  }, []);

  const openCreateModal = () => {
    setEditingHabit(null);
    setFormName("");
    setFormSchedule("daily");
    setFormColor(HABIT_COLORS[0]);
    setFormFrequency(1);
    setIsModalOpen(true);
  };

  const openEditModal = (habit: HabitWithHistoryDto) => {
    setEditingHabit(habit);
    setFormName(habit.name);
    setFormSchedule(habit.schedule_rule);
    setFormColor(habit.color || HABIT_COLORS[0]);
    setFormFrequency(habit.target_frequency || 1);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingHabit(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;

    try {
      setSaving(true);
      if (editingHabit) {
        await updateHabitApi(editingHabit.id, {
          name: formName.trim(),
          schedule_rule: formSchedule,
          color: formColor,
          target_frequency: Number(formFrequency),
        });
      } else {
        const payload: CreateHabitRequestDto = {
          name: formName.trim(),
          schedule_rule: formSchedule,
          color: formColor,
          target_frequency: Number(formFrequency),
        };
        await createHabitApi(payload);
      }
      toast.success(editingHabit ? "Habit updated" : "Habit created");
      closeModal();
      await loadHabits();
    } catch (err: any) {
      toast.error("Could not save habit: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    const habit = habits.find((h) => h.id === id);
    const ok = await confirm({
      title: "Delete this habit?",
      body: habit ? `"${habit.name}" and its streak will be removed.` : undefined,
      confirmLabel: "Delete",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await deleteHabitApi(id);
      toast.success("Habit deleted");
      await loadHabits();
    } catch (err: any) {
      toast.error("Could not delete habit: " + err.message);
    }
  };

  const handleToggleDate = async (habitId: string, date: string) => {
    try {
      await toggleHabitApi(habitId, { date });
      await loadHabits();
    } catch (err: any) {
      toast.error("Could not update habit: " + err.message);
    }
  };

  const activeHabits = habits.filter((h) => h.active);
  const totalHabitsCount = activeHabits.length;
  const todayCompletedCount = activeHabits.filter((h) => h.recent_dates.includes(todayStr)).length;
  const bestStreak = activeHabits.reduce((max, h) => Math.max(max, h.current_streak), 0);

  const totalExpectedChecks = totalHabitsCount * 7;
  const totalActualChecks = activeHabits.reduce(
    (acc, h) => acc + last7Days.filter((d) => h.recent_dates.includes(d)).length,
    0,
  );
  const adherencePercent =
    totalExpectedChecks > 0 ? Math.round((totalActualChecks / totalExpectedChecks) * 100) : 0;

  return (
    <section className="habit-section" aria-label="Habits">
      <SectionHeader
        title="Habits"
        count={loading ? undefined : habits.length}
        action={
          <div className="row row--wrap">
            <Link to="/reviews" className="link-more">
              Reviews <Icon name="arrow-up-right" size={14} />
            </Link>
            <Button variant="primary" pillar="habit" icon="plus" onClick={openCreateModal}>New habit</Button>
          </div>
        }
      />

      <div className="habit-stats stagger">
        <StatTile label="Active habits" value={totalHabitsCount} pillar="habit" />
        <StatTile
          label="Done today"
          value={`${todayCompletedCount}/${totalHabitsCount}`}
          hint={`${totalHabitsCount > 0 ? Math.round((todayCompletedCount / totalHabitsCount) * 100) : 0}% complete`}
          pillar="habit"
        />
        <StatTile label="Best streak" value={`${bestStreak} d`} hint="Longest unbroken run" pillar="habit" />
        <StatTile label="7-day adherence" value={`${adherencePercent}%`} hint="Rolling consistency" pillar="habit" />
      </div>

      {loading ? (
        <div className="stack stack--sm" aria-busy="true" aria-label="Loading habits">
          <Skeleton height={56} />
          <Skeleton height={56} />
          <Skeleton height={56} />
        </div>
      ) : error && role === "guest" ? (
        <EmptyState
          icon="flame"
          title="Habits sync to your account"
          body="Sign in to create habits, check them off and build streaks."
          action={<Button variant="primary" pillar="habit" onClick={() => openAuthModal()}>Sign in</Button>}
        />
      ) : error ? (
        <EmptyState
          icon="cloud-off"
          title="Habits unavailable"
          body={error}
          action={<Button onClick={() => loadHabits(true)}>Try again</Button>}
        />
      ) : habits.length === 0 ? (
        <EmptyState
          icon="flame"
          title="No habits yet"
          body="Create a repeatable routine, such as reading for 20 minutes, and check it off each day to build a streak."
          action={<Button variant="primary" pillar="habit" icon="plus" onClick={openCreateModal}>Create your first habit</Button>}
        />
      ) : (
        <Card flush pillar="habit" className="habit-card">
          <div className="habit-list stagger">
            {habits.map((habit) => (
              <HabitRow
                key={habit.id}
                habit={habit}
                days={last7Days}
                onToggleDate={handleToggleDate}
                onEdit={openEditModal}
                onDelete={handleDelete}
              />
            ))}
          </div>
        </Card>
      )}

      <Modal
        open={isModalOpen}
        onClose={closeModal}
        title={editingHabit ? "Edit habit" : "New habit"}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={closeModal}>Cancel</Button>
            <Button variant="primary" pillar="habit" type="submit" form="habit-form" loading={saving} disabled={!formName.trim()}>
              {editingHabit ? "Save changes" : "Create habit"}
            </Button>
          </>
        }
      >
        <form id="habit-form" className="stack" onSubmit={handleSave}>
          <Field label="Name">
            <Input
              data-autofocus
              required
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="Read for 20 minutes"
              enterKeyHint="done"
              autoCapitalize="sentences"
            />
          </Field>
          <div className="habit-form__pair">
            <Field label="Schedule">
              <Select value={formSchedule} onChange={(e) => setFormSchedule(e.target.value)}>
                <option value="daily">Every day</option>
                <option value="weekdays">Weekdays only</option>
                <option value="weekly">Weekly target</option>
              </Select>
            </Field>
            <Field label="Times per day">
              <Input
                type="number"
                inputMode="numeric"
                enterKeyHint="done"
                min={1}
                max={10}
                value={formFrequency}
                onChange={(e) => setFormFrequency(parseInt(e.target.value, 10) || 1)}
              />
            </Field>
          </div>
          <div className="field">
            <span className="field__label" id="habit-color-label">Color</span>
            <div className="habit-swatches" role="radiogroup" aria-labelledby="habit-color-label">
              {HABIT_COLORS.map((c, i) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={formColor === c}
                  aria-label={COLOR_NAMES[i]}
                  className={cx("habit-swatch", formColor === c && "is-selected")}
                  style={{ "--swatch": c } as React.CSSProperties}
                  onClick={() => setFormColor(c)}
                />
              ))}
            </div>
          </div>
        </form>
      </Modal>
    </section>
  );
};
