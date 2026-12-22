import { ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { SpotAvatar } from '../SpotAvatar';
import { BrandContextCard } from './BrandContextCard';
import { ScrollArea } from '../ui/scroll-area';
import { EditableTitleInput } from '../ui/editable-title-input';
import { ProductionChat, SpotProject } from '../../types';
import { formatRelative } from '../../lib/formatRelative';
import { DEFAULT_CHAT_TITLE, DEFAULT_PROJECT_TITLE } from '../../lib/titleEditing';
import { cn } from '../../lib/utils';

export function getChatInitials(title: string): string {
  const words = title.trim().split(/\s+/).filter(Boolean).slice(0, 2);
  if (!words.length) return 'V';
  return words.map((word) => word[0]?.toUpperCase() ?? '').join('');
}

type StudioSidebarProps = {
  project: SpotProject;
  activeChatId: string;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  onBackToBoard: () => void;
  onBackToHub: () => void;
  onOpenBrand: () => void;
  onCreateChat: () => void;
  onOpenChat: (chatId: string) => void;
  onRenameChat: (chatId: string, title: string) => void;
  onRenameProject: (projectId: string, title: string) => void;
  onDeleteChat: (chatId: string) => void;
};

export function StudioSidebar({
  project,
  activeChatId,
  collapsed,
  onToggleCollapsed,
  onBackToBoard,
  onBackToHub,
  onOpenBrand,
  onCreateChat,
  onOpenChat,
  onRenameChat,
  onRenameProject,
  onDeleteChat,
}: StudioSidebarProps) {
  const activeChat = project.chats.find((chat) => chat.id === activeChatId);

  return (
    <aside
      className={cn(
        'spot-studio-sidebar flex h-screen shrink-0 flex-col overflow-hidden border-r border-white/8 text-white transition-[width] duration-300 ease-out',
        collapsed ? 'w-[76px]' : 'w-[268px]',
      )}
    >
      <div
        className={cn(
          'flex shrink-0 items-center border-b border-white/8 px-3 py-4',
          collapsed ? 'flex-col gap-3' : 'justify-between gap-2',
        )}
      >
        <div className={cn('flex items-center gap-2.5', collapsed && 'flex-col')}>
          <SpotAvatar size="sidebar" />
          {!collapsed ? (
            <div className="min-w-0 flex-1">
              <span className="block text-base font-semibold tracking-tight">Spot</span>
              <EditableTitleInput
                value={project.title}
                onCommit={(title) => onRenameProject(project.id, title)}
                fallbackTitle={DEFAULT_PROJECT_TITLE}
                aria-label="Project name"
                inputClassName="mt-0.5 h-auto border-0 bg-transparent p-0 text-xs text-white/40 shadow-none focus-visible:ring-1 focus-visible:ring-accent/50"
              />
            </div>
          ) : null}
        </div>
        <button
          type="button"
          onClick={onToggleCollapsed}
          className="shrink-0 rounded-lg p-2 text-white/50 transition hover:bg-white/10 hover:text-white"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <div className={cn('w-full space-y-2 pb-3', collapsed ? 'px-2 pt-3' : 'px-3 pt-3')}>
          <button
            type="button"
            onClick={onBackToBoard}
            className={cn(
              'w-full rounded-lg text-sm text-white/55 transition hover:bg-white/8 hover:text-white',
              collapsed ? 'flex h-9 items-center justify-center px-0' : 'px-3 py-2 text-left',
            )}
            title="All projects"
          >
            {collapsed ? '⌂' : '← All projects'}
          </button>
          <button
            type="button"
            onClick={onBackToHub}
            className={cn(
              'w-full rounded-lg text-sm text-white/45 transition hover:bg-white/8 hover:text-white/80',
              collapsed ? 'flex h-9 items-center justify-center px-0' : 'px-3 py-2 text-left',
            )}
            title="All chats"
          >
            {collapsed ? '←' : '← All chats'}
          </button>

          {!collapsed ? (
            <div className="pb-1">
              <BrandContextCard project={project} onOpen={onOpenBrand} compact />
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenBrand}
              className="mx-auto flex h-10 w-10 items-center justify-center rounded-2xl border border-amber-500/35 bg-amber-500/15 text-sm font-semibold text-amber-200 transition hover:bg-amber-500/25"
              title="Brand context"
              aria-label="Brand context"
            >
              B
            </button>
          )}

          {!collapsed ? (
            <div className="flex items-center justify-between px-1 pt-1">
              <p className="text-[0.65rem] font-semibold uppercase tracking-[0.16em] text-white/40">
                Video ideas
              </p>
              <span className="text-[0.65rem] text-white/30">{project.chats.length}</span>
            </div>
          ) : null}

          {project.chats.length === 0 ? (
            !collapsed ? (
              <p className="rounded-lg border border-dashed border-white/15 px-3 py-4 text-center text-xs leading-5 text-white/40">
                No chats yet — add one below.
              </p>
            ) : null
          ) : collapsed ? (
            <ul className="flex flex-col items-center gap-1.5">
              {project.chats.map((chat) => (
                <CollapsedChatButton
                  key={chat.id}
                  chat={chat}
                  active={chat.id === activeChatId}
                  onOpen={() => onOpenChat(chat.id)}
                />
              ))}
            </ul>
          ) : (
            <ul className="relative w-full space-y-1.5">
              {project.chats.map((chat) => (
                <ExpandedChatRow
                  key={chat.id}
                  chat={chat}
                  active={chat.id === activeChatId}
                  onOpen={() => onOpenChat(chat.id)}
                  onRename={(title) => onRenameChat(chat.id, title)}
                  onDelete={() => {
                    if (window.confirm(`Delete "${chat.title}"?`)) onDeleteChat(chat.id);
                  }}
                />
              ))}
            </ul>
          )}
        </div>
      </ScrollArea>

      <div
        className={cn(
          'shrink-0 border-t border-white/8 p-3',
          collapsed ? 'flex flex-col items-center gap-2' : 'space-y-2',
        )}
      >
        <button
          type="button"
          onClick={onCreateChat}
          className={cn(
            'flex items-center justify-center gap-2 rounded-lg bg-white/10 text-sm font-medium text-white transition hover:bg-white/16',
            collapsed ? 'h-10 w-10' : 'w-full px-3 py-2.5',
          )}
          title="New chat"
          aria-label="New chat"
        >
          <Plus className="h-4 w-4 shrink-0" />
          {!collapsed ? <span>New chat</span> : null}
        </button>
        {collapsed && activeChat ? (
          <button
            type="button"
            onClick={() => {
              if (window.confirm(`Delete "${activeChat.title}"?`)) onDeleteChat(activeChat.id);
            }}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-white/40 transition hover:bg-red-500/15 hover:text-red-300"
            title="Delete current chat"
            aria-label="Delete current chat"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        ) : null}
      </div>
    </aside>
  );
}

function CollapsedChatButton({
  chat,
  active,
  onOpen,
}: {
  chat: ProductionChat;
  active: boolean;
  onOpen: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        title={chat.title}
        className={cn(
          'flex h-10 w-10 items-center justify-center rounded-2xl border text-xs font-semibold transition',
          active
            ? 'border-accent/50 bg-accent/25 text-white shadow-[0_0_0_1px_rgba(217,119,87,0.35)]'
            : 'border-white/10 bg-white/6 text-white/80 hover:border-white/20 hover:bg-white/10',
        )}
      >
        {getChatInitials(chat.title)}
      </button>
    </li>
  );
}

function ExpandedChatRow({
  chat,
  active,
  onOpen,
  onRename,
  onDelete,
}: {
  chat: ProductionChat;
  active: boolean;
  onOpen: () => void;
  onRename: (title: string) => void;
  onDelete: () => void;
}) {
  return (
    <li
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
        'group relative w-full cursor-pointer rounded-xl border transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40',
        active
          ? 'border-accent/35 bg-gradient-to-br from-accent/20 via-accent/10 to-amber-500/5 shadow-[inset_3px_0_0_0_rgba(217,119,87,0.85)]'
          : 'border-transparent hover:border-white/10 hover:bg-white/6',
      )}
    >
      <div
        className="w-full px-3 py-2.5 pr-9"
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <EditableTitleInput
          value={chat.title}
          onCommit={onRename}
          fallbackTitle={DEFAULT_CHAT_TITLE}
          aria-label="Chat name"
          className="w-full"
          inputClassName={cn(
            'h-auto w-full border-0 bg-transparent p-0 text-sm font-medium shadow-none focus-visible:ring-0 focus-visible:border-transparent',
            active ? 'text-white' : 'text-white/85',
          )}
        />
      </div>
      <p className="pointer-events-none px-3 pb-2.5 pt-0 text-[0.65rem] leading-4 text-white/35">
        {formatRelative(chat.updatedAt)}
        {active ? ' · current' : ' · click to open'}
      </p>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onDelete();
        }}
        onPointerDown={(e) => e.stopPropagation()}
        className="absolute right-1.5 top-2 rounded-lg p-2 text-white/30 opacity-0 transition hover:bg-white/10 hover:text-red-300 group-hover:opacity-100"
        aria-label={`Delete ${chat.title}`}
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </li>
  );
}
