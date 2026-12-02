import React, { useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import { BLUEPRINT_LIMITS, DataMode, Project } from '../types/workspace';
import { toChannelSlug } from '../utils/chatCommands';

function formatActionError(err: unknown, fallback: string): string {
  if (!(err instanceof Error) || !err.message) return fallback;
  try {
    const parsed = JSON.parse(err.message) as { error?: unknown; path?: unknown };
    if (parsed && typeof parsed.error === 'string' && parsed.error.trim()) {
      return parsed.error;
    }
  } catch {
    // Plain error message
  }
  return err.message;
}

interface NewProjectModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (title: string, description: string) => Promise<void>;
}

export function NewProjectModal({ open, onClose, onCreate }: NewProjectModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    if (!title.trim()) {
      setError('Project name is required.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await onCreate(title.trim(), description.trim());
      setTitle('');
      setDescription('');
      onClose();
    } catch (err) {
      setError(formatActionError(err, 'Could not create project.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-project-title"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 id="new-project-title" className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Create Project
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close create project dialog"
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="project-name-input" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Project Name
            </label>
            <input
              id="project-name-input"
              type="text"
              maxLength={BLUEPRINT_LIMITS.projectTitleMax}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError('');
              }}
              placeholder="e.g. Modular Bike Light"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="project-desc-input" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Description
            </label>
            <textarea
              id="project-desc-input"
              rows={3}
              maxLength={BLUEPRINT_LIMITS.projectDescMax}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What are you building together?"
              className="w-full resize-none px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs text-red-600 dark:text-red-400">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {submitting ? 'Creating...' : 'Create Project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface NewChannelModalProps {
  open: boolean;
  existingChannelNames?: string[];
  onClose: () => void;
  onCreate: (name: string, topic: string) => Promise<void>;
}

export function NewChannelModal({
  open,
  existingChannelNames = [],
  onClose,
  onCreate,
}: NewChannelModalProps) {
  const [name, setName] = useState('');
  const [topic, setTopic] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const hasAlphanumeric = /[a-z0-9]/i.test(name);
  const previewSlug = hasAlphanumeric ? toChannelSlug(name) : '';

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    if (!name.trim()) {
      setError('Channel name is required.');
      return;
    }
    if (!hasAlphanumeric) {
      setError('Use at least one letter or number for the channel name.');
      return;
    }
    const slug = toChannelSlug(name);
    if (existingChannelNames.includes(slug)) {
      setError(`Channel #${slug} already exists in this project.`);
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await onCreate(slug, topic.trim());
      setName('');
      setTopic('');
      onClose();
    } catch (err) {
      setError(formatActionError(err, 'Could not create channel.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-channel-title"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 id="new-channel-title" className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Create Channel
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close create channel dialog"
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="channel-name-input" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Channel Name
            </label>
            <input
              id="channel-name-input"
              type="text"
              maxLength={BLUEPRINT_LIMITS.channelNameMax}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              placeholder="e.g. design-crit"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
            {previewSlug && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Channel URL slug: <span className="font-mono">#{previewSlug}</span>
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="channel-topic-input" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Topic (optional)
            </label>
            <input
              id="channel-topic-input"
              type="text"
              maxLength={BLUEPRINT_LIMITS.channelTopicMax}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="What belongs in this channel?"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs text-red-600 dark:text-red-400">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {submitting ? 'Creating...' : 'Create Channel'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface InviteModalProps {
  open: boolean;
  project: Project | undefined;
  mode: DataMode;
  onClose: () => void;
  onSignInForCloud: () => void;
}

export function InviteModal({
  open,
  project,
  mode,
  onClose,
  onSignInForCloud,
}: InviteModalProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  if (!open || !project) return null;

  const inviteUrl = `${window.location.origin}${window.location.pathname}?invite=${project.joinCode}`;

  async function copyText(val: string, kind: 'code' | 'link') {
    try {
      await navigator.clipboard.writeText(val);
      if (kind === 'code') {
        setCopiedCode(true);
        setTimeout(() => setCopiedCode(false), 1800);
      } else {
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 1800);
      }
    } catch {
      // Clipboard blocked in restricted headless frames
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="invite-modal-title"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 id="invite-modal-title" className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Invite Friends to {project.title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close invite dialog"
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {mode === 'sandbox' && (
          <div className="p-3 rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 text-xs text-amber-800 dark:text-amber-300 space-y-2">
            <p>
              You are in Local Sandbox mode. Sign in with Google to create a cloud-synced project that friends can join live from their own browsers.
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onSignInForCloud();
              }}
              className="px-3 py-1.5 rounded-md bg-amber-700 text-white font-medium hover:bg-amber-800"
            >
              Sign in with Google
            </button>
          </div>
        )}

        <div className="space-y-3">
          <div className="space-y-1">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Invite Code
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-sm font-semibold tracking-wider text-slate-900 dark:text-slate-100">
                {project.joinCode}
              </code>
              <button
                type="button"
                onClick={() => copyText(project.joinCode, 'code')}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedCode ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Shareable Link
            </p>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                aria-label="Shareable invite link"
                value={inviteUrl}
                className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs text-slate-700 dark:text-slate-300"
              />
              <button
                type="button"
                onClick={() => copyText(inviteUrl, 'link')}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedLink ? 'Copied' : 'Copy Link'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface JoinProjectModalProps {
  open: boolean;
  initialCode?: string;
  mode: DataMode;
  onClose: () => void;
  onJoin: (code: string) => Promise<void>;
  onSignInForCloud: () => void;
}

export function JoinProjectModal({
  open,
  initialCode = '',
  mode,
  onClose,
  onJoin,
  onSignInForCloud,
}: JoinProjectModalProps) {
  const [code, setCode] = useState(initialCode);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    if (mode === 'sandbox') {
      setError('Sign in with Google first to join a live cloud project by code.');
      return;
    }
    if (!code.trim()) {
      setError('Enter an invite code.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await onJoin(code.trim().toUpperCase());
      setCode('');
      onClose();
    } catch (err) {
      setError(formatActionError(err, 'Could not join project.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="join-project-title"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 id="join-project-title" className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Join Friend&apos;s Project
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close join project dialog"
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="join-code-input" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              8-Character Invite Code
            </label>
            <input
              id="join-code-input"
              type="text"
              value={code}
              onChange={(e) => {
                setCode(e.target.value.toUpperCase());
                if (error) setError('');
              }}
              placeholder="e.g. SYNTH842"
              className="w-full px-3 py-2 text-sm font-mono uppercase tracking-wider rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </div>

          {mode === 'sandbox' && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onSignInForCloud();
              }}
              className="w-full px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90"
            >
              Sign in with Google to Join Cloud Projects
            </button>
          )}

          {error && (
            <p role="alert" className="text-xs text-red-600 dark:text-red-400">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {submitting ? 'Joining...' : 'Join Project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
