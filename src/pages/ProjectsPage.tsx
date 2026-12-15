import React, { useState } from "react";
import { Button, PageHeader } from "../components/ui";
import { ProjectsSection } from "../components/projects/ProjectsSection";

export function ProjectsPage() {
  const [createTick, setCreateTick] = useState(0);
  return (
    <>
      <PageHeader
        title="Projects"
        subtitle="Bigger efforts that tie your tasks and focus time together."
        actions={
          <Button variant="primary" pillar="plan" icon="plus" onClick={() => setCreateTick((n) => n + 1)}>
            New project
          </Button>
        }
      />
      <ProjectsSection createTick={createTick} />
    </>
  );
}
