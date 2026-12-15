import React from "react";
import { ProjectSummaryDto } from "../../types/api";
import { ActivityRings, Badge, Button, Card, Icon, Tone } from "../ui";

interface ProjectCardProps {
  project: ProjectSummaryDto;
  onEdit: (project: ProjectSummaryDto) => void;
  onArchive: (id: string) => void;
  onStatusChange: (id: string, newStatus: "active" | "paused" | "completed" | "archived") => void;
}

const STATUS_TONE: Record<string, Tone> = {
  active: "train",
  paused: "habit",
  completed: "plan",
  archived: "neutral",
};

const formatSeconds = (sec: number) => {
  if (sec <= 0) return "0m";
  const hours = Math.floor(sec / 3600);
  const minutes = Math.floor((sec % 3600) / 60);
  return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
};

/** Share of the start-to-target window that has elapsed (null without both dates). */
const elapsedPct = (start?: string | null, target?: string | null): number | null => {
  if (!start || !target) return null;
  const s = new Date(`${start}T00:00:00`).getTime();
  const t = new Date(`${target}T00:00:00`).getTime();
  if (Number.isNaN(s) || Number.isNaN(t) || t <= s) return null;
  return Math.max(0, Math.min(100, Math.round(((Date.now() - s) / (t - s)) * 100)));
};

export const ProjectCard: React.FC<ProjectCardProps> = ({ project, onEdit, onArchive, onStatusChange }) => {
  const elapsed = elapsedPct(project.start_date, project.target_date);
  const accent = project.color ? ({ "--c": project.color } as React.CSSProperties) : undefined;

  return (
    <Card as="article" className="proj-card" style={accent}>
      <div className="proj-card__head">
        <span className="proj-card__swatch" aria-hidden="true" />
        <h3 className="proj-card__name">{project.name}</h3>
        <Badge tone={STATUS_TONE[project.status] ?? "neutral"} dot>
          {project.status.charAt(0).toUpperCase() + project.status.slice(1)}
        </Badge>
      </div>
      {project.description && <p className="proj-card__desc">{project.description}</p>}

      <dl className="proj-card__stats">
        <div>
          <dt>Focus time</dt>
          <dd className="num">{formatSeconds(project.total_focus_seconds || 0)}</dd>
        </div>
        <div>
          <dt>Linked tasks</dt>
          <dd className="num">{project.task_count || 0}</dd>
        </div>
      </dl>

      {(project.start_date || project.target_date) && (
        <div className="proj-card__timeline">
          {elapsed !== null && (
            <div className="proj-card__elapsed" role="img" aria-label={`${elapsed}% of the time to target date has elapsed`}>
              <div aria-hidden="true">
                <ActivityRings size={72} stroke={9} rings={[{ value: elapsed, max: 100, pillar: "plan", label: "Time elapsed" }]}>
                  <span className="proj-card__elapsed-pct num">{elapsed}<small>%</small></span>
                </ActivityRings>
              </div>
              <span className="proj-card__elapsed-label">of the timeline used</span>
            </div>
          )}
          <div className="proj-card__dates mono">
            <span>{project.start_date || "No start"}</span>
            <Icon name="arrow-right" size={12} />
            <span>{project.target_date || "No target"}</span>
          </div>
        </div>
      )}

      <div className="proj-card__actions">
        <div className="row row--wrap">
          {project.status !== "active" && (
            <Button size="sm" onClick={() => onStatusChange(project.id, "active")}>
              Resume
            </Button>
          )}
          {project.status === "active" && (
            <Button size="sm" icon="pause" onClick={() => onStatusChange(project.id, "paused")}>
              Pause
            </Button>
          )}
          {project.status !== "completed" && (
            <Button size="sm" icon="check" onClick={() => onStatusChange(project.id, "completed")}>
              Complete
            </Button>
          )}
        </div>
        <div className="row row--wrap">
          <Button size="sm" variant="ghost" icon="edit" onClick={() => onEdit(project)}>
            Edit
          </Button>
          {project.status !== "archived" && (
            <Button size="sm" variant="ghost" icon="trash" onClick={() => onArchive(project.id)}>
              Archive
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
};
