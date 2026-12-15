import React, { useState } from "react";
import { Button, PageHeader } from "../components/ui";
import { GoalsSection } from "../components/goals/GoalsSection";

export function GoalsPage() {
  const [createTick, setCreateTick] = useState(0);
  return (
    <>
      <PageHeader
        title="Goals"
        subtitle="Targets worth steering by."
        actions={
          <Button variant="primary" pillar="plan" icon="plus" onClick={() => setCreateTick((n) => n + 1)}>
            New goal
          </Button>
        }
      />
      <GoalsSection createTick={createTick} />
    </>
  );
}
