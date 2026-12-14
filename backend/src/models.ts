export interface FocusTask {
  id: string;
  name: string;
  target_minutes: number;
  color: string;
  created_at?: string | null;
}

export interface FocusSession {
  id: string;
  task_id: string;
  seconds: number;
  note: string;
  work_date: string;
  ended_at: string;
  action_task_id?: string | null;
  started_at?: string | null;
  created_at?: string | null;
}

export interface ActiveSession {
  id: string;
  task_id: string;
  started_at: string;
  last_resumed_at: string | null;
  accumulated_seconds: number;
  target_seconds: number | null;
  is_paused: boolean;
  client_version: number;
  updated_at: string;
}

export interface WorkoutEntry {
  id: string;
  work_date: string;
  kind: string;
  exercise: string;
  sets: number | null;
  reps: number | null;
  weight: number | null;
  duration_minutes: number | null;
  distance: number | null;
  intensity: string;
  note: string;
  created_at?: string | null;
}

export interface TaskCompletion {
  id: string;
  task_id: string;
  completion_date: string;
  created_at?: string | null;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  color: string;
  status: string;
  start_date: string | null;
  target_date: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface ProjectSummary extends Project {
  task_count: number;
  total_focus_seconds: number;
}

export interface ActionTask {
  id: string;
  project_id: string | null;
  goal_id: string | null;
  focus_task_id: string | null;
  title: string;
  description: string;
  status: string;
  priority: string;
  estimate_minutes: number | null;
  due_at: string | null;
  completed_at: string | null;
  completion_notes: string;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface GoalMilestone {
  id: string;
  goal_id: string;
  title: string;
  target_date: string | null;
  status: string;
  completed_at: string | null;
}

export interface Goal {
  id: string;
  project_id: string | null;
  title: string;
  goal_type: string;
  target_value: number;
  current_value: number;
  unit: string;
  start_date: string;
  target_date: string;
  status: string;
  created_at?: string | null;
}

export interface GoalWithMilestones extends Goal {
  milestones: GoalMilestone[];
  progress_percentage: number;
}

export interface PlannedBlockWithTask {
  id: string;
  action_task_id: string | null;
  plan_date: string;
  start_at: string;
  end_at: string;
  status: string;
  notes: string;
  created_at: string | null;
  task_title: string | null;
  task_priority: string | null;
  project_name: string | null;
  project_color: string | null;
}

export interface HabitDefinition {
  id: string;
  name: string;
  schedule_rule: string;
  target_frequency: number;
  color: string;
  active: boolean;
  created_at?: string | null;
}

export interface HabitWithHistory extends HabitDefinition {
  current_streak: number;
  recent_dates: string[];
}

export interface DailyReview {
  id: string;
  review_date: string;
  accomplishments: string;
  blockers: string;
  reflection: string;
  energy_rating: number | null;
  focus_rating: number | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface WeeklyReviewSummary {
  start_date: string;
  end_date: string;
  total_focus_seconds: number;
  completed_tasks_count: number;
  workout_count: number;
  total_workout_volume: number;
  habit_completion_rate: number;
  daily_reviews: DailyReview[];
}

export interface InsightItem {
  id: string;
  rule_id: string;
  title: string;
  message: string;
  severity: string;
  category: string;
  metric_name: string;
  formula: string;
  data_points: Record<string, unknown>;
  supporting_record_ids: string[];
  created_at: string;
}

export interface InsightsResponse {
  insights: InsightItem[];
  days_logged: number;
  total_focus_seconds: number;
  has_sufficient_data: boolean;
}

export interface RoutineExercise {
  id: string;
  routine_id: string;
  exercise_name: string;
  target_sets: number;
  target_reps: number;
  target_rpe: number | null;
  rest_seconds: number;
  order_index: number;
}

export interface WorkoutRoutineWithExercises {
  id: string;
  name: string;
  description: string;
  created_at: string;
  exercises: RoutineExercise[];
}

export interface WorkoutSetRow {
  id: string;
  workout_exercise_id: string;
  set_number: number;
  weight: number | null;
  reps: number | null;
  rpe: number | null;
  is_warmup: boolean;
  completed: boolean;
}

export interface WorkoutExerciseWithSets {
  id: string;
  session_id: string;
  exercise_name: string;
  order_index: number;
  sets: WorkoutSetRow[];
}

export interface WorkoutSessionDetail {
  id: string;
  routine_id: string | null;
  routine_name: string | null;
  work_date: string;
  started_at: string;
  ended_at: string | null;
  notes: string;
  energy_rating: number | null;
  created_at: string;
  exercises: WorkoutExerciseWithSets[];
  total_volume: number;
  total_completed_sets: number;
}

export interface PersonalRecordItem {
  exercise_name: string;
  heaviest_weight: number | null;
  max_reps: number | null;
  estimated_1rm: number | null;
  max_volume_set: number | null;
}

export interface ExerciseHistoryPoint {
  work_date: string;
  set_number: number;
  weight: number;
  reps: number;
  estimated_1rm: number;
  volume: number;
}

export interface ExerciseProgressionData {
  exercise_name: string;
  records: PersonalRecordItem;
  history: ExerciseHistoryPoint[];
}
