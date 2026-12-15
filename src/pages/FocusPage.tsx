import React from "react";
import { PageHeader, useConfirm, useToast } from "../components/ui";
import { TimerStage } from "../components/TimerStage";
import { WorkspaceSection } from "../components/WorkspaceSection";
import { useLedgerContext } from "../context/LedgerContext";
import { useActiveTimer } from "../context/ActiveTimerContext";

/** Isolated so only the clock re-renders every second. */
function LiveTimerStage() {
  const { data, taskActions } = useLedgerContext();
  const { activeTask, activeElapsed, activeIsPaused } = useActiveTimer();
  const confirm = useConfirm();
  const toast = useToast();

  const discard = async () => {
    const ok = await confirm({
      title: "Discard this session?",
      body: "The time tracked so far will not be saved.",
      confirmLabel: "Discard",
      tone: "danger",
    });
    if (!ok) return;
    taskActions.cancelTimer();
    toast.info("Session discarded");
  };

  const log = () => {
    taskActions.logSession();
    toast.success("Session logged");
  };

  return (
    <TimerStage
      activeElapsed={activeElapsed}
      activeIsPaused={activeIsPaused}
      activeTask={activeTask}
      targetSeconds={data.active?.targetSeconds}
      lanes={data.tasks}
      note={taskActions.timerForm.note}
      onStart={taskActions.startTask}
      onLogSession={log}
      onPause={taskActions.pauseTimer}
      onResume={taskActions.resumeTimer}
      onCancel={discard}
      setNote={taskActions.timerForm.setNote}
    />
  );
}

export function FocusPage() {
  const { data, taskActions, recentSessions, stats } = useLedgerContext();
  return (
    <>
      <PageHeader title="Focus" subtitle="One task, one timer, no distractions." />
      <LiveTimerStage />
      <WorkspaceSection
        active={data.active}
        createTask={taskActions.createTask}
        deleteTask={taskActions.deleteTask}
        recentSessions={recentSessions}
        startTask={taskActions.startTask}
        stats={stats}
        taskForm={taskActions.taskForm}
        tasks={data.tasks}
      />
    </>
  );
}
