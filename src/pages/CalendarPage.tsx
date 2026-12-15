import React from "react";
import { PageHeader } from "../components/ui";
import { HabitsSection } from "../components/habits/HabitsSection";
import { CalendarSection } from "../components/CalendarSection";
import { useLedgerContext } from "../context/LedgerContext";

export function CalendarPage() {
  const {
    manualSession,
    calendarTask,
    calendarTaskId,
    calendar,
    changeMonth,
    completionDialogDate,
    workoutActions,
    completionActions,
    monthDate,
    setCompletionDialogDate,
    selectedDate,
    selectedSessions,
    selectedTaskTotals,
    selectedWorkouts,
    setCalendarTaskId,
    setMonthDate,
    setSelectedDate,
    stats,
    data,
    taskActions,
    workoutStats,
  } = useLedgerContext();

  return (
    <>
      <PageHeader title="Habits & calendar" subtitle="Consistency over time." />
      <div className="stack stack--lg">
        <HabitsSection />
      <CalendarSection
        addDirectSession={manualSession.addDirectSession}
        addManualSession={manualSession.addManualSession}
        calendarTask={calendarTask}
        calendarTaskId={calendarTaskId}
        calendar={calendar}
        changeMonth={changeMonth}
        completionDialogDate={completionDialogDate}
        deleteSession={taskActions.deleteSession}
        deleteWorkout={workoutActions.deleteWorkout}
        manualSession={manualSession}
        markCompletion={completionActions.markCompletion}
        monthDate={monthDate}
        onOpenCompletionDialog={setCompletionDialogDate}
        removeCompletion={completionActions.removeCompletion}
        selectedDate={selectedDate}
        selectedSessions={selectedSessions}
        selectedTaskTotals={selectedTaskTotals}
        selectedWorkouts={selectedWorkouts}
        sessions={data.sessions}
        setCalendarTaskId={setCalendarTaskId}
        setCompletionDialogDate={setCompletionDialogDate}
        setMonthDate={setMonthDate}
        setSelectedDate={setSelectedDate}
        stats={stats}
        tasks={data.tasks}
        workoutStats={workoutStats}
      />
      </div>
    </>
  );
}
