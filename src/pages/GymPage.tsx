import React from "react";
import { PageHeader } from "../components/ui";
import { WorkoutSection } from "../components/WorkoutSection";
import { useLedgerContext } from "../context/LedgerContext";

export function GymPage() {
  const { workoutActions, recentWorkouts, workoutStats } = useLedgerContext();
  return (
    <>
      <PageHeader title="Training" subtitle="Log sessions, plan routines and track records." />
      <WorkoutSection
        addWorkout={workoutActions.addWorkout}
        addWorkoutEntries={workoutActions.addWorkoutEntries}
        deleteWorkout={workoutActions.deleteWorkout}
        recentWorkouts={recentWorkouts}
        workoutForm={workoutActions.workoutForm}
        workoutStats={workoutStats}
      />
    </>
  );
}
