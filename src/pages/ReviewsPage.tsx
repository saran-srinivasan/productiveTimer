import React, { useState } from "react";
import { Button, PageHeader } from "../components/ui";
import { WeeklyReviewView } from "../components/reviews/WeeklyReviewView";
import { DailyReviewModal } from "../components/reviews/DailyReviewModal";
import { todayKey } from "../utils/date";

export function ReviewsPage() {
  const [dailyDate, setDailyDate] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  return (
    <>
      <PageHeader
        title="Reviews"
        subtitle="Look back, then plan forward."
        actions={
          <Button variant="primary" pillar="habit" icon="book" onClick={() => setDailyDate(todayKey())}>
            Write today's review
          </Button>
        }
      />
      <WeeklyReviewView isOpen onEditDay={setDailyDate} refreshKey={refreshKey} />
      <DailyReviewModal
        isOpen={dailyDate !== null}
        onClose={() => setDailyDate(null)}
        initialDate={dailyDate ?? todayKey()}
        onSaved={() => setRefreshKey((n) => n + 1)}
      />
    </>
  );
}
