import React, { useState } from "react";
import { InsightItemDto } from "../../types/api";
import { Badge, Button, Icon, Modal, Tone } from "../ui";

interface InsightCardProps {
  insight: InsightItemDto;
}

const SEVERITY: Record<InsightItemDto["severity"], { icon: "alert" | "info" | "check"; tone: Tone; label: string }> = {
  alert: { icon: "alert", tone: "danger", label: "Needs attention" },
  warning: { icon: "alert", tone: "habit", label: "Worth a look" },
  success: { icon: "check", tone: "train", label: "Going well" },
  info: { icon: "info", tone: "focus", label: "Note" },
};

export const InsightCard: React.FC<InsightCardProps> = ({ insight }) => {
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const sev = SEVERITY[insight.severity] ?? SEVERITY.info;

  return (
    <>
      <article className={`insight-item insight-item--${insight.severity}`}>
        <span className="insight-item__icon" aria-hidden="true">
          <Icon name={sev.icon} size={18} />
        </span>
        <div className="insight-item__body">
          <div className="insight-item__meta">
            <Badge tone={sev.tone}>{sev.label}</Badge>
            <span className="muted">{insight.category}</span>
          </div>
          <h4 className="insight-item__title">{insight.title}</h4>
          <p className="insight-item__text">{insight.message}</p>
          <p className="insight-item__foot muted">
            Based on {insight.metric_name} across {insight.supporting_record_ids.length} records
          </p>
        </div>
        <Button size="sm" variant="ghost" onClick={() => setEvidenceOpen(true)}>
          View evidence
        </Button>
      </article>

      <Modal
        open={evidenceOpen}
        onClose={() => setEvidenceOpen(false)}
        title={insight.title}
        description="How this insight was calculated."
        size="md"
        footer={<Button onClick={() => setEvidenceOpen(false)}>Close</Button>}
      >
        <div className="stack">
          <div>
            <h4 className="insight-subhead">Formula</h4>
            <code className="insight-code">{insight.formula}</code>
          </div>
          <div>
            <h4 className="insight-subhead">Data points</h4>
            <pre className="insight-code insight-code--block">{JSON.stringify(insight.data_points, null, 2)}</pre>
          </div>
          <div>
            <h4 className="insight-subhead">Supporting record ids</h4>
            {insight.supporting_record_ids.length > 0 ? (
              <div className="row row--wrap">
                {insight.supporting_record_ids.map((id) => (
                  <Badge key={id} className="mono">{id}</Badge>
                ))}
              </div>
            ) : (
              <p className="muted insight-note">Aggregate distribution, no single record.</p>
            )}
          </div>
        </div>
      </Modal>
    </>
  );
};
