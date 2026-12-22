import { Plug, Plus, Trash2 } from 'lucide-react';
import { SpotAvatar } from '../SpotAvatar';
import { Button } from '../ui/button';
import { EditableTitleInput } from '../ui/editable-title-input';
import { DEFAULT_PROJECT_TITLE } from '../../lib/titleEditing';
import { SpotProject } from '../../types';
import { cn } from '../../lib/utils';

type ProjectBoardProps = {
  projects: SpotProject[];
  onOpenOpenClawSettings?: () => void;
  onCreateProject: () => void;
  onOpenProject: (projectId: string) => void;
  onRenameProject: (projectId: string, title: string) => void;
  onDeleteProject: (projectId: string) => void;
};

export function ProjectBoard({
  projects,
  onOpenOpenClawSettings,
  onCreateProject,
  onOpenProject,
  onRenameProject,
  onDeleteProject,
}: ProjectBoardProps) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="spot-projects-header-glow flex items-center justify-between border-b border-white/10 px-8 py-6">
        <div className="flex items-center gap-3">
          <SpotAvatar size="sidebar" />
          <div>
            <h1 className="text-xl font-semibold tracking-tight">Spot</h1>
            <p className="text-sm text-white/50">Your projects</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {onOpenOpenClawSettings ? (
            <Button
              type="button"
              variant="secondary"
              onClick={onOpenOpenClawSettings}
              className="gap-2 border-white/15 bg-white/5 text-white hover:bg-white/10"
            >
              <Plug className="h-4 w-4" />
              OpenClaw
            </Button>
          ) : null}
          <Button
            type="button"
            onClick={onCreateProject}
            className="spot-projects-primary-btn gap-2 text-[#171717] hover:bg-white/90"
          >
            <Plus className="h-4 w-4" />
            New project
          </Button>
        </div>
      </header>

      <main className="flex-1 px-8 py-10">
        {projects.length === 0 ? (
          <div className="flex min-h-[50vh] flex-col items-center justify-center text-center">
            <h2 className="font-serif text-3xl text-white">Create your first project</h2>
            <p className="mt-3 max-w-md text-base text-white/55">
              Each project is a business Spot learns once. Inside, you&apos;ll add chats for individual video ideas.
            </p>
            <Button
              type="button"
              onClick={onCreateProject}
              className="spot-projects-primary-btn mt-8 gap-2 text-[#171717] hover:bg-white/90"
            >
              <Plus className="h-4 w-4" />
              New project
            </Button>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {projects.map((project, index) => (
              <ProjectCard
                key={project.id}
                staggerIndex={index}
                project={project}
                onOpen={() => onOpenProject(project.id)}
                onTitleChange={(title) => onRenameProject(project.id, title)}
                onDelete={() => onDeleteProject(project.id)}
              />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

function ProjectCard({
  project,
  staggerIndex,
  onOpen,
  onTitleChange,
  onDelete,
}: {
  project: SpotProject;
  staggerIndex: number;
  onOpen: () => void;
  onTitleChange: (title: string) => void;
  onDelete: () => void;
}) {
  const ready = project.onboardingStatus === 'complete';
  const chatCount = project.chats.length;

  return (
    <article
      className="spot-projects-card spot-stagger-item group relative flex flex-col rounded-2xl border border-white/10 p-5"
      style={{ animationDelay: `${Math.min(staggerIndex, 12) * 45}ms` }}
    >
      <EditableTitleInput
        value={project.title}
        onCommit={onTitleChange}
        fallbackTitle={DEFAULT_PROJECT_TITLE}
        aria-label="Project name"
        inputClassName="h-auto w-full border-0 bg-transparent p-0 text-lg font-semibold text-white shadow-none focus-visible:ring-1 focus-visible:ring-white/30"
      />
      <button type="button" onClick={onOpen} className="mt-1 flex flex-1 flex-col text-left">
        <p className="text-sm text-white/45">
          {ready
            ? `${chatCount} chat${chatCount === 1 ? '' : 's'}`
            : `Updated ${formatRelative(project.updatedAt)}`}
        </p>
        <span
          className={cn(
            'mt-4 inline-flex w-fit rounded-full px-2.5 py-0.5 text-xs font-medium',
            ready ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-200',
          )}
        >
          {ready ? 'Ready' : 'Setup needed'}
        </span>
      </button>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          if (window.confirm(`Delete "${project.title}" and all its chats?`)) {
            onDelete();
          }
        }}
        className="absolute right-3 top-3 rounded-lg p-2 text-white/30 opacity-0 transition hover:bg-white/10 hover:text-red-300 group-hover:opacity-100"
        aria-label="Delete project"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </article>
  );
}

function formatRelative(iso: string) {
  const date = new Date(iso);
  const diff = Date.now() - date.getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  if (days === 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days} days ago`;
  return date.toLocaleDateString();
}