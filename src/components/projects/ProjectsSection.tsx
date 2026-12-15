import React, { useState, useEffect } from "react";
import {
  fetchProjectsApi,
  createProjectApi,
  updateProjectApi,
  deleteProjectApi,
} from "../../apiClient";
import { ProjectSummaryDto, CreateProjectRequestDto } from "../../types/api";
import { ProjectCard } from "./ProjectCard";
import { Button, EmptyState, Field, Input, Modal, Select, Skeleton, StatTile, Tabs, Textarea, cx, useConfirm, useToast } from "../ui";
import { todayKey } from "../../utils/date";

const COLOR_PRESETS = [
  "#3b82f6", // Blue
  "#10b981", // Emerald
  "#ccff00", // Volt Lime
  "#00e5ff", // Chrono Cyan
  "#f59e0b", // Amber
  "#ff5722", // Hazard Orange
  "#8b5cf6", // Purple
  "#ec4899", // Pink
];

export const ProjectsSection: React.FC<{ createTick?: number }> = ({ createTick = 0 }) => {
  const toast = useToast();
  const confirm = useConfirm();
  const [projects, setProjects] = useState<ProjectSummaryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("all");

  // Form modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<ProjectSummaryDto | null>(null);
  const [formName, setFormName] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formColor, setFormColor] = useState(COLOR_PRESETS[0]);
  const [formStatus, setFormStatus] = useState<"active" | "paused" | "completed" | "archived">("active");
  const [formStartDate, setFormStartDate] = useState("");
  const [formTargetDate, setFormTargetDate] = useState("");
  const [saving, setSaving] = useState(false);

  const loadProjects = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await fetchProjectsApi();
      setProjects(data);
    } catch (err: any) {
      setError(err.message || "Failed to load projects");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProjects();
  }, []);

  const openCreateModal = () => {
    setEditingProject(null);
    setFormName("");
    setFormDescription("");
    setFormColor(COLOR_PRESETS[0]);
    setFormStatus("active");
    setFormStartDate(todayKey());
    setFormTargetDate("");
    setIsModalOpen(true);
  };

  // Header button in ProjectsPage bumps createTick.
  useEffect(() => {
    if (createTick > 0) openCreateModal();
  }, [createTick]);

  const openEditModal = (project: ProjectSummaryDto) => {
    setEditingProject(project);
    setFormName(project.name);
    setFormDescription(project.description || "");
    setFormColor(project.color || COLOR_PRESETS[0]);
    setFormStatus(project.status as any);
    setFormStartDate(project.start_date || "");
    setFormTargetDate(project.target_date || "");
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingProject(null);
  };

  const handleSave = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!formName.trim()) return;

    try {
      setSaving(true);
      if (editingProject) {
        await updateProjectApi(editingProject.id, {
          name: formName.trim(),
          description: formDescription.trim(),
          color: formColor,
          status: formStatus,
          start_date: formStartDate || null,
          target_date: formTargetDate || null,
        });
      } else {
        const payload: CreateProjectRequestDto = {
          name: formName.trim(),
          description: formDescription.trim(),
          color: formColor,
          status: formStatus,
          start_date: formStartDate || null,
          target_date: formTargetDate || null,
        };
        await createProjectApi(payload);
      }
      toast.success(editingProject ? "Project updated" : "Project created");
      closeModal();
      await loadProjects();
    } catch (err: any) {
      toast.error("Could not save project: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async (id: string) => {
    const proj = projects.find((p) => p.id === id);
    const ok = await confirm({
      title: "Archive this project?",
      body: proj ? `"${proj.name}" will move to the archived list.` : undefined,
      confirmLabel: "Archive",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await deleteProjectApi(id);
      toast.success("Project archived");
      await loadProjects();
    } catch (err: any) {
      toast.error("Could not archive project: " + err.message);
    }
  };

  const handleStatusChange = async (
    id: string,
    newStatus: "active" | "paused" | "completed" | "archived"
  ) => {
    try {
      await updateProjectApi(id, { status: newStatus });
      toast.success(`Project marked ${newStatus}`);
      await loadProjects();
    } catch (err: any) {
      toast.error("Could not update status: " + err.message);
    }
  };

  const filteredProjects = projects.filter((p) => {
    if (statusFilter === "all") return p.status !== "archived";
    return p.status === statusFilter;
  });

  const totalFocusSeconds = projects.reduce(
    (acc, p) => acc + (p.total_focus_seconds || 0),
    0
  );
  const totalTasks = projects.reduce((acc, p) => acc + (p.task_count || 0), 0);
  const activeCount = projects.filter((p) => p.status === "active").length;

  const formatHours = (seconds: number) => `${(seconds / 3600).toFixed(1)}h`;

  const tabCount = (st: string) => (st === "all" ? projects.filter((p) => p.status !== "archived").length : projects.filter((p) => p.status === st).length);

  const modalFooter = (
    <>
      <Button variant="ghost" onClick={closeModal} disabled={saving}>
        Cancel
      </Button>
      <Button variant="primary" pillar="plan" loading={saving} onClick={() => handleSave()}>
        {editingProject ? "Save project" : "Create project"}
      </Button>
    </>
  );

  return (
    <div className="proj-page stack stack--lg">
      <div className="proj-stats">
        <StatTile pillar="plan" label="Active projects" value={activeCount} />
        <StatTile pillar="plan" label="Total focus time" value={formatHours(totalFocusSeconds)} />
        <StatTile pillar="plan" label="Linked tasks" value={totalTasks} />
      </div>

      <Tabs<string>
        label="Project status"
        value={statusFilter}
        onChange={setStatusFilter}
        items={["all", "active", "paused", "completed", "archived"].map((st) => ({
          value: st,
          label: st.charAt(0).toUpperCase() + st.slice(1),
          count: tabCount(st),
        }))}
      />

      {loading ? (
        <div className="proj-grid" aria-busy="true" aria-label="Loading projects">
          <Skeleton height={200} />
          <Skeleton height={200} />
          <Skeleton height={200} />
        </div>
      ) : error ? (
        <EmptyState icon="alert" title="Could not load projects" body={error} action={<Button onClick={loadProjects}>Try again</Button>} />
      ) : filteredProjects.length === 0 ? (
        <EmptyState
          icon="folder"
          title={projects.length === 0 ? "No projects yet" : `No ${statusFilter === "all" ? "" : statusFilter + " "}projects`}
          body="Projects group related tasks, goals and focus time under one roof."
          action={
            <Button variant="primary" pillar="plan" icon="plus" onClick={openCreateModal}>
              Create a project
            </Button>
          }
        />
      ) : (
        <div className="proj-grid">
          {filteredProjects.map((p) => (
            <ProjectCard key={p.id} project={p} onEdit={openEditModal} onArchive={handleArchive} onStatusChange={handleStatusChange} />
          ))}
        </div>
      )}

      <Modal open={isModalOpen} onClose={closeModal} title={editingProject ? "Edit project" : "New project"} footer={modalFooter}>
        <form className="stack" onSubmit={handleSave}>
          <Field label="Name">
            <Input required data-autofocus value={formName} onChange={(e) => setFormName(e.target.value)} placeholder="e.g. Website relaunch" />
          </Field>
          <Field label="Description">
            <Textarea value={formDescription} onChange={(e) => setFormDescription(e.target.value)} placeholder="Scope and definition of done" />
          </Field>
          <div className="proj-color" role="group" aria-label="Project color">
            <span className="proj-color__label">Color</span>
            <div className="proj-color__swatches">
              {COLOR_PRESETS.map((color) => (
                <button
                  key={color}
                  type="button"
                  className={cx("proj-color__swatch", formColor === color && "is-selected")}
                  style={{ "--c": color } as React.CSSProperties}
                  aria-label={`Color ${color}`}
                  aria-pressed={formColor === color}
                  onClick={() => setFormColor(color)}
                />
              ))}
            </div>
          </div>
          <div className="proj-form-row">
            <Field label="Status">
              <Select value={formStatus} onChange={(e) => setFormStatus(e.target.value as any)}>
                <option value="active">Active</option>
                <option value="paused">Paused</option>
                <option value="completed">Completed</option>
                <option value="archived">Archived</option>
              </Select>
            </Field>
            <Field label="Target date">
              <Input type="date" value={formTargetDate} onChange={(e) => setFormTargetDate(e.target.value)} />
            </Field>
          </div>
          <button type="submit" hidden />
        </form>
      </Modal>
    </div>
  );
};
