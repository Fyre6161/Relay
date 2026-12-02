import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Clock,
  Gavel,
  ListTodo,
  MessageSquare,
  Pin,
  Search,
  Send,
  Vote,
} from 'lucide-react';
import {
  Channel,
  ChatFilterKind,
  Message,
  TaskItem,
  TaskPriority,
  TaskStatus,
} from '../types/workspace';
import {
  computePollSummary,
  filterMessages,
  formatShortTime,
  getNextTaskStatus,
  parseComposerInput,
  parseInlineTokens,
} from '../utils/chatCommands';

interface ChatFeedProps {
  channel: Channel | undefined;
  messages: Message[];
  tasks: TaskItem[];
  currentUserId: string;
  activeThreadId: string | null;
  onSendComposer: (parsed: {
    kind: Message['kind'];
    body: string;
    pollQuestion?: string;
    pollOptions?: string[];
    taskTitle?: string;
    taskPriority?: TaskPriority;
    decisionSummary?: string;
    decisionContext?: string;
  }) => Promise<void> | void;
  onToggleReaction: (message: Message, emoji: string) => void;
  onVotePoll: (message: Message, optionIndex: number) => void;
  onTogglePin: (message: Message) => void;
  onPromoteToTask: (message: Message) => void;
  onPromoteToDecision: (message: Message) => void;
  onCycleTaskStatus: (taskId: string, nextStatus: TaskStatus) => void;
  onOpenThread: (messageId: string) => void;
}

const QUICK_EMOJIS = ['👍', '🔥', '🚀', '👀', '✅'];

const FILTER_OPTIONS: { id: ChatFilterKind; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'task', label: 'Tasks' },
  { id: 'decision', label: 'Decisions' },
  { id: 'poll', label: 'Polls' },
  { id: 'pinned', label: 'Pinned' },
];

function renderFormattedBody(text: string) {
  const tokens = parseInlineTokens(text);
  return tokens.map((tok, idx) => {
    if (tok.type === 'bold') {
      return (
        <strong key={idx} className="font-semibold text-slate-900 dark:text-slate-100">
          {tok.value}
        </strong>
      );
    }
    if (tok.type === 'code') {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-mono text-[13px]"
        >
          {tok.value}
        </code>
      );
    }
    if (tok.type === 'mention') {
      return (
        <span key={idx} className="font-medium text-blue-600 dark:text-blue-400">
          {tok.value}
        </span>
      );
    }
    if (tok.type === 'link' && tok.href) {
      return (
        <a
          key={idx}
          href={tok.href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-blue-600 dark:text-blue-400 underline underline-offset-2 hover:text-blue-700"
        >
          {tok.value}
        </a>
      );
    }
    return <span key={idx}>{tok.value}</span>;
  });
}

function TaskStatusIcon({ status }: { status: TaskStatus }) {
  if (status === 'done') {
    return <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />;
  }
  if (status === 'in_progress') {
    return <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />;
  }
  return <Circle className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0" />;
}

function statusLabel(status: TaskStatus): string {
  if (status === 'done') return 'Done';
  if (status === 'in_progress') return 'In Progress';
  if (status === 'archived') return 'Archived';
  return 'To Do';
}

export function ChatFeed({
  channel,
  messages,
  tasks,
  currentUserId,
  activeThreadId,
  onSendComposer,
  onToggleReaction,
  onVotePoll,
  onTogglePin,
  onPromoteToTask,
  onPromoteToDecision,
  onCycleTaskStatus,
  onOpenThread,
}: ChatFeedProps) {
  const [filter, setFilter] = useState<ChatFilterKind>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [draft, setDraft] = useState('');
  const [composerError, setComposerError] = useState('');
  const [sending, setSending] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const taskMap = useMemo(() => {
    const map = new Map<string, TaskItem>();
    for (const t of tasks) map.set(t.id, t);
    return map;
  }, [tasks]);

  const visibleMessages = useMemo(() => {
    if (!channel) return [];
    return filterMessages(messages, channel.id, filter, searchQuery);
  }, [messages, channel, filter, searchQuery]);

  const pinnedCount = useMemo(() => {
    if (!channel) return 0;
    return messages.filter((m) => m.channelId === channel.id && m.isPinned).length;
  }, [messages, channel]);

  async function handleSubmit(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (!channel || sending) return;
    const parsed = parseComposerInput(draft);
    if (parsed.type === 'error') {
      setComposerError(parsed.message);
      return;
    }
    setComposerError('');
    setSending(true);
    try {
      if (parsed.type === 'task') {
        await onSendComposer({
          kind: 'task',
          body: parsed.body,
          taskTitle: parsed.title,
          taskPriority: parsed.priority,
        });
      } else if (parsed.type === 'decision') {
        await onSendComposer({
          kind: 'decision',
          body: parsed.body,
          decisionSummary: parsed.summary,
          decisionContext: parsed.context,
        });
      } else if (parsed.type === 'poll') {
        await onSendComposer({
          kind: 'poll',
          body: parsed.body,
          pollQuestion: parsed.question,
          pollOptions: parsed.options,
        });
      } else {
        await onSendComposer({
          kind: 'chat',
          body: parsed.body,
        });
      }
      setDraft('');
    } catch (err) {
      setComposerError(err instanceof Error ? err.message : 'Could not send message.');
    } finally {
      setSending(false);
    }
  }

  function insertTemplate(prefix: string) {
    setDraft(prefix);
    setComposerError('');
    inputRef.current?.focus();
  }

  if (!channel) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 text-sm text-slate-500 dark:text-slate-400">
        Select or create a channel to start collaborating.
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-white dark:bg-slate-950">
      {/* Sub-toolbar: Filter tabs + live search */}
      <div className="px-4 sm:px-6 py-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-900/50">
        <div
          className="flex items-center gap-1 p-0.5 bg-slate-200/70 dark:bg-slate-800 rounded-lg"
          role="tablist"
          aria-label="Filter channel messages"
        >
          {FILTER_OPTIONS.map((opt) => {
            const active = filter === opt.id;
            const label =
              opt.id === 'pinned' && pinnedCount > 0 ? `Pinned (${pinnedCount})` : opt.label;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(opt.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="relative flex-1 max-w-xs min-w-[180px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <label htmlFor="channel-search" className="sr-only">
            Search channel messages
          </label>
          <input
            id="channel-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`Search #${channel.name}...`}
            className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          />
        </div>
      </div>

      {/* Message Stream */}
      <div
        className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-1"
        data-testid="chat-message-stream"
      >
        {visibleMessages.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              {searchQuery || filter !== 'all'
                ? 'No messages match this filter.'
                : `Start the conversation in #${channel.name}`}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              {searchQuery || filter !== 'all'
                ? 'Try clearing your search or switching back to All messages.'
                : 'Share an update, or use /task, /decision, or /poll to structure work right inside chat.'}
            </p>
            {(searchQuery || filter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setFilter('all');
                  setSearchQuery('');
                }}
                className="mt-2 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          visibleMessages.map((msg) => {
            const linkedTask = msg.linkedTaskId ? taskMap.get(msg.linkedTaskId) : undefined;
            const pollSummary =
              msg.kind === 'poll'
                ? computePollSummary(msg.pollOptions, msg.pollVotes)
                : null;
            const userVote = msg.pollVotes[currentUserId];
            const isThreadOpen = activeThreadId === msg.id;

            return (
              <article
                key={msg.id}
                className={`group rounded-xl px-3.5 py-3 transition-colors border ${
                  isThreadOpen
                    ? 'bg-blue-50/40 dark:bg-blue-950/20 border-blue-200 dark:border-blue-900'
                    : 'border-transparent hover:bg-slate-50 dark:hover:bg-slate-900/60 hover:border-slate-200/70 dark:hover:border-slate-800'
                }`}
              >
                {/* Header Metadata — Unboxed text with typographic separators */}
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs min-w-0">
                    <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {msg.authorName}
                    </span>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                      ·
                    </span>
                    <time className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                      {formatShortTime(msg.createdAtMs)}
                    </time>
                    {msg.kind !== 'chat' && (
                      <>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                          ·
                        </span>
                        <span className="text-[11px] font-medium text-blue-700 dark:text-blue-400 shrink-0 capitalize">
                          {msg.kind}
                        </span>
                      </>
                    )}
                    {msg.isPinned && (
                      <>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                          ·
                        </span>
                        <span className="text-[11px] font-medium text-amber-700 dark:text-amber-400 shrink-0">
                          Pinned
                        </span>
                      </>
                    )}
                  </div>

                  {/* Quick Hover / Focus Actions */}
                  <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity shrink-0">
                    {!msg.linkedTaskId && msg.kind !== 'poll' && (
                      <button
                        type="button"
                        onClick={() => onPromoteToTask(msg)}
                        aria-label={`Turn message by ${msg.authorName} into task`}
                        title="Turn into task"
                        className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800"
                      >
                        <ListTodo className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {msg.kind === 'chat' && (
                      <button
                        type="button"
                        onClick={() => onPromoteToDecision(msg)}
                        aria-label={`Log message by ${msg.authorName} as decision`}
                        title="Log as decision"
                        className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800"
                      >
                        <Gavel className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onTogglePin(msg)}
                      aria-label={
                        msg.isPinned
                          ? `Unpin message by ${msg.authorName}`
                          : `Pin message by ${msg.authorName}`
                      }
                      title={msg.isPinned ? 'Unpin' : 'Pin message'}
                      className={`p-1.5 rounded-md transition-colors ${
                        msg.isPinned
                          ? 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50'
                          : 'text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Pin className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenThread(msg.id)}
                      aria-label={`Open thread for message by ${msg.authorName}`}
                      title="Reply in thread"
                      className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Message Body */}
                {msg.kind !== 'poll' && !(msg.kind === 'task' && linkedTask) && (
                  <p className="mt-1.5 text-[15px] leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-words">
                    {renderFormattedBody(msg.body)}
                  </p>
                )}

                {/* Inline Linked Task Block */}
                {linkedTask && (
                  <div className="mt-2.5 flex items-center justify-between gap-3 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900">
                    <button
                      type="button"
                      onClick={() =>
                        onCycleTaskStatus(linkedTask.id, getNextTaskStatus(linkedTask.status))
                      }
                      className="flex items-center gap-2.5 text-left min-w-0 flex-1 group/task"
                    >
                      <TaskStatusIcon status={linkedTask.status} />
                      <span
                        className={`text-sm font-medium truncate ${
                          linkedTask.status === 'done'
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {linkedTask.title}
                      </span>
                    </button>
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 shrink-0">
                      <span>{linkedTask.assigneeName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium">{statusLabel(linkedTask.status)}</span>
                    </div>
                  </div>
                )}

                {/* Inline Interactive Poll Block */}
                {msg.kind === 'poll' && pollSummary && (
                  <div className="mt-2.5 p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {msg.pollQuestion}
                      </p>
                      <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                        {pollSummary.totalVotes} {pollSummary.totalVotes === 1 ? 'vote' : 'votes'}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {pollSummary.options.map((opt) => {
                        const selected = userVote === opt.index;
                        return (
                          <button
                            key={opt.index}
                            type="button"
                            onClick={() => onVotePoll(msg, opt.index)}
                            className={`w-full relative overflow-hidden text-left px-3 py-2 rounded-lg border text-xs transition-colors flex items-center justify-between gap-3 ${
                              selected
                                ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/40 text-slate-900 dark:text-slate-100 font-medium'
                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
                            }`}
                          >
                            <span
                              className="absolute inset-y-0 left-0 bg-blue-500/10 dark:bg-blue-400/15 pointer-events-none"
                              style={{ width: `${opt.percentage}%` }}
                            />
                            <span className="relative z-10 truncate">{opt.label}</span>
                            <span className="relative z-10 font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                              {opt.votes} ({opt.percentage}%)
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Reaction Bar + Thread Reply Count */}
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {Object.entries(msg.reactions).map(([emoji, uids]) => {
                    if (!Array.isArray(uids) || uids.length === 0) return null;
                    const reacted = uids.includes(currentUserId);
                    return (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => onToggleReaction(msg, emoji)}
                        aria-label={`Toggle ${emoji} reaction (${uids.length})`}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs border transition-colors tabular-nums ${
                          reacted
                            ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300'
                            : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span>{emoji}</span>
                        <span className="font-mono text-[11px]">{uids.length}</span>
                      </button>
                    );
                  })}

                  <div className="flex items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity">
                    {QUICK_EMOJIS.filter((e) => !(msg.reactions[e]?.length > 0)).map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => onToggleReaction(msg, emoji)}
                        aria-label={`React with ${emoji}`}
                        className="px-1.5 py-0.5 text-xs rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>

                  {msg.replyCount > 0 && (
                    <button
                      type="button"
                      onClick={() => onOpenThread(msg.id)}
                      className="ml-1 inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline underline-offset-2"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span className="tabular-nums">
                        {msg.replyCount} {msg.replyCount === 1 ? 'reply' : 'replies'}
                      </span>
                    </button>
                  )}
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* High-Signal Composer */}
      <form
        onSubmit={handleSubmit}
        className="px-4 sm:px-6 pb-4 pt-2 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
      >
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/70 focus-within:border-blue-500 dark:focus-within:border-blue-500 transition-colors">
          <div className="px-3 pt-2 pb-1 flex flex-wrap items-center gap-2 border-b border-slate-200/70 dark:border-slate-800/70">
            <button
              type="button"
              onClick={() => insertTemplate('/task ')}
              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <ListTodo className="w-3.5 h-3.5" />
              <span>/task</span>
            </button>
            <button
              type="button"
              onClick={() => insertTemplate('/decision ')}
              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <Gavel className="w-3.5 h-3.5" />
              <span>/decision</span>
            </button>
            <button
              type="button"
              onClick={() => insertTemplate('/poll Question | Option A | Option B')}
              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <Vote className="w-3.5 h-3.5" />
              <span>/poll</span>
            </button>
            <span className="hidden sm:inline text-[11px] text-slate-400 dark:text-slate-500 ml-auto">
              Supports **bold**, `code`, @mentions, and Enter to send
            </span>
          </div>

          <div className="flex items-end gap-2 p-2.5">
            <label htmlFor="chat-composer" className="sr-only">
              Message #{channel.name}
            </label>
            <textarea
              id="chat-composer"
              ref={inputRef}
              rows={2}
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                if (composerError) setComposerError('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSubmit();
                }
              }}
              placeholder={`Message #${channel.name} — or start with /task, /decision, /poll`}
              className="flex-1 resize-none bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none leading-relaxed"
            />
            <button
              type="submit"
              disabled={sending}
              aria-label="Send message"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send</span>
            </button>
          </div>
        </div>
        {composerError && (
          <p role="alert" className="mt-1.5 text-xs text-red-600 dark:text-red-400">
            {composerError}
          </p>
        )}
      </form>
    </div>
  );
}
