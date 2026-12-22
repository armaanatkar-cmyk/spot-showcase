import { ArrowLeft, ChevronRight, MessageSquarePlus, Plus, Trash2 } from 'lucide-react';
import { SpotAvatar } from '../SpotAvatar';
import { BrandContextCard } from './BrandContextCard';
import { Button } from '../ui/button';
import { EditableTitleInput } from '../ui/editable-title-input';
import { ProductionChat, SpotProject } from '../../types';
import { formatRelative } from '../../lib/formatRelative';
import { DEFAULT_CHAT_TITLE, DEFAULT_PROJECT_TITLE } from '../../lib/titleEditing';
import { cn } from '../../lib/utils';

type ProjectHubProps = {
  project: SpotProject;
  onBackToBoard: () => void;
  onTitleChange: (title: string) => void;
  onChatTitleChange: (chatId: string, title: string) => void;
  onOpenBrand: () => void;
  onOpenChat: (chatId: string) => void;
  onCreateChat: () => void;
  onDeleteChat: (chatId: string) => void;
};

export function ProjectHub({
  project,
  onBackToBoard,
  onTitleChange,
  onChatTitleChange,
  onOpenBrand,
  onOpenChat,
  onCreateChat,
  onDeleteChat,
}: ProjectHubProps) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="spot-projects-header-glow border-b border-white/10 px-8 py-6">
        <button
          type="button"
          onClick={onBackToBoard}
          className="mb-4 flex items-center gap-2 text-sm text-white/50 transition hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          All projects
        </button>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex items-center gap-3">
            <SpotAvatar size="sidebar" />
            <div>
              <EditableTitleInput
                value={project.title}
                onCommit={onTitleChange}
                fallbackTitle={DEFAULT_PROJECT_TITLE}
                sizing="content"
                aria-label="Project name"
                inputClassName="text-2xl font-semibold text-white"
              />
              <p className="text-sm text-white/45">Video ideas for this brand</p>
            </div>
          </div>
          <Button
            type="button"
            onClick={onCreateChat}
            className="spot-projects-primary-btn gap-2 text-[#171717] hover:bg-white/90"
          >
            <MessageSquarePlus className="h-4 w-4" />
            New chat
          </Button>
        </div>
      </header>

      <main className="flex-1 px-8 py-10">
        <div className="mx-auto max-w-2xl space-y-8">
          <section>
            <BrandContextCard project={project} onOpen={onOpenBrand} />
          </section>

          <section>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-sm font-medium text-white/50">Video ideas</h2>
              {project.chats.length > 0 ? (
                <span className="text-xs text-white/30">
                  {project.chats.length} chat{project.chats.length === 1 ? '' : 's'}
                </span>
              ) : null}
            </div>
            {project.chats.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/15 bg-white/[0.02] px-6 py-10 text-center">
                <p className="text-white/55">No video chats yet</p>
                <p className="mt-1 text-sm text-white/35">
                  Each chat is one video idea or bundle. Spot uses your brand context for all of them.
                </p>
                <Button
                  type="button"
                  onClick={onCreateChat}
                  className="spot-projects-primary-btn mt-5 gap-2 text-[#171717] hover:bg-white/90"
                >
                  <Plus className="h-4 w-4" />
                  Add your first chat
                </Button>
              </div>
            ) : (
              <ul className="w-full space-y-2">
                {project.chats.map((chat, index) => (
                  <ChatRow
                    key={chat.id}
                    staggerIndex={index}
                    chat={chat}
                    onOpen={() => onOpenChat(chat.id)}
                    onTitleChange={(title) => onChatTitleChange(chat.id, title)}
                    onDelete={() => onDeleteChat(chat.id)}
                  />
                ))}
              </ul>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}

function ChatRow({
  chat,
  staggerIndex,
  onOpen,
  onTitleChange,
  onDelete,
}: {
  chat: ProductionChat;
  staggerIndex: number;
  onOpen: () => void;
  onTitleChange: (title: string) => void;
  onDelete: () => void;
}) {
  return (
    <li
      className={cn(
        'spot-chat-row spot-stagger-item group flex w-full items-center gap-2 rounded-xl border border-white/10',
        'hover:border-white/20',
      )}
      style={{ animationDelay: `${Math.min(staggerIndex, 14) * 40}ms` }}
    >
      <div
        role="button"
        tabIndex={0}
        onClick={onOpen}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpen();
          }
        }}
        className={cn(
          'flex min-w-0 flex-1 cursor-pointer flex-col gap-1 px-5 py-4 text-left',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/20',
        )}
      >
        <div
          className="-ml-0.5 w-fit max-w-full"
          onClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <EditableTitleInput
            value={chat.title}
            onCommit={onTitleChange}
            fallbackTitle={DEFAULT_CHAT_TITLE}
            sizing="content"
            aria-label="Chat name"
            inputClassName="text-base font-medium text-white"
          />
        </div>
        <span className="flex items-center gap-1.5 text-sm text-white/40 transition group-hover:text-white/60">
          <span>{formatRelative(chat.updatedAt)}</span>
          <span aria-hidden>·</span>
          <span className="font-medium">Open chat</span>
          <ChevronRight className="h-4 w-4 shrink-0 opacity-70 transition group-hover:translate-x-0.5" />
        </span>
      </div>
      <button
        type="button"
        onClick={() => {
          if (window.confirm(`Delete "${chat.title}"?`)) onDelete();
        }}
        className="mr-2 rounded-lg p-2 text-white/30 opacity-0 transition hover:bg-white/10 hover:text-red-300 group-hover:opacity-100"
        aria-label={`Delete ${chat.title}`}
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </li>
  );
}
