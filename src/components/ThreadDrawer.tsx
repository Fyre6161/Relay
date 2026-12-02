import React, { useState } from 'react';
import { Send, X } from 'lucide-react';
import { Message, Reply } from '../types/workspace';
import { formatShortTime } from '../utils/chatCommands';

interface ThreadDrawerProps {
  parentMessage: Message | undefined;
  replies: Reply[];
  onClose: () => void;
  onSendReply: (message: Message, body: string) => Promise<void> | void;
}

export function ThreadDrawer({
  parentMessage,
  replies,
  onClose,
  onSendReply,
}: ThreadDrawerProps) {
  const [replyDraft, setReplyDraft] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  if (!parentMessage) return null;

  async function handleReplySubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!parentMessage || sending) return;
    const trimmed = replyDraft.trim();
    if (!trimmed) {
      setError('Enter a reply before sending.');
      return;
    }
    setError('');
    setSending(true);
    try {
      await onSendReply(parentMessage, trimmed);
      setReplyDraft('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send reply.');
    } finally {
      setSending(false);
    }
  }

  return (
    <aside
      aria-label="Message thread"
      className="fixed inset-y-0 right-0 z-40 w-full max-w-[360px] lg:static lg:w-[340px] shrink-0 flex flex-col bg-slate-50 dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800"
    >
      <div className="h-12 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Thread ({replies.length})
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close thread"
          className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Parent Message */}
        <div className="p-3 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {parentMessage.authorName}
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
              ·
            </span>
            <time className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
              {formatShortTime(parentMessage.createdAtMs)}
            </time>
          </div>
          <p className="mt-1.5 text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-words">
            {parentMessage.body}
          </p>
        </div>

        {/* Replies */}
        {replies.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-4">
            No replies yet. Start a focused discussion here.
          </p>
        ) : (
          <div className="space-y-2.5" data-testid="thread-replies-list">
            {replies.map((rep) => (
              <div
                key={rep.id}
                className="px-3 py-2.5 rounded-xl bg-white/80 dark:bg-slate-950/70 border border-slate-200/70 dark:border-slate-800"
              >
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {rep.authorName}
                  </span>
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                    ·
                  </span>
                  <time className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                    {formatShortTime(rep.createdAtMs)}
                  </time>
                </div>
                <p className="mt-1 text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap break-words">
                  {rep.body}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      <form
        onSubmit={handleReplySubmit}
        className="p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 space-y-2"
      >
        <div className="flex items-end gap-2">
          <label htmlFor="thread-reply-input" className="sr-only">
            Reply in thread
          </label>
          <textarea
            id="thread-reply-input"
            rows={2}
            value={replyDraft}
            onChange={(e) => {
              setReplyDraft(e.target.value);
              if (error) setError('');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void handleReplySubmit(e);
              }
            }}
            placeholder="Write a thread reply..."
            className="flex-1 resize-none rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          />
          <button
            type="submit"
            disabled={sending}
            aria-label="Send thread reply"
            className="p-2.5 rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 transition-colors shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </div>
        {error && (
          <p role="alert" className="text-xs text-red-600 dark:text-red-400">
            {error}
          </p>
        )}
      </form>
    </aside>
  );
}
