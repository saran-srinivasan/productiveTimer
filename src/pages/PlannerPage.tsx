import React, { useState } from "react";
import { Button, IconButton, PageHeader } from "../components/ui";
import { DayPlannerSection } from "../components/planner/DayPlannerSection";
import { addDaysKey, todayKey } from "../utils/date";

// The planner keys its data by the local calendar day, matching habits.
const shiftDay = addDaysKey;

export function PlannerPage() {
  const [date, setDate] = useState<string>(todayKey);
  const isToday = date === todayKey();

  return (
    <>
      <PageHeader
        title="Planner"
        subtitle="Time-block your day."
        actions={
          <div className="plan-datenav">
            <IconButton label="Previous day" icon="chevron-left" variant="secondary" onClick={() => setDate(shiftDay(date, -1))} />
            <input
              type="date"
              className="input plan-datenav__input mono"
              aria-label="Selected day"
              value={date}
              onChange={(e) => e.target.value && setDate(e.target.value)}
            />
            <IconButton label="Next day" icon="chevron-right" variant="secondary" onClick={() => setDate(shiftDay(date, 1))} />
            <Button variant="secondary" className="plan-datenav__today" disabled={isToday} onClick={() => setDate(todayKey())}>
              Today
            </Button>
          </div>
        }
      />
      <DayPlannerSection date={date} />
    </>
  );
}
