import {
  BLUEPRINT_LIMITS,
  ChatFilterKind,
  Message,
  TaskItem,
  TaskPriority,
  TaskStatus,
} from '../types/workspace';

export type ParsedComposerCommand =
  | { type: 'chat'; body: string }
  | { type: 'task'; title: string; priority: TaskPriority; body: string }
  | { type: 'decision'; summary: string; context: string; body: string }
  | { type: 'poll'; question: string; options: string[]; body: string }
  | { type: 'error'; message: string };

export interface InlineToken {
  type: 'text' | 'bold' | 'code' | 'link' | 'mention';
  value: string;
  href?: string;
}

export interface PollOptionStat {
  index: number;
  label: string;
  votes: number;
  percentage: number;
  voters: string[];
}

export interface PollSummary {
  totalVotes: number;
  options: PollOptionStat[];
}

export function clampString(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function generateId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  const raw = `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
  return raw.slice(0, BLUEPRINT_LIMITS.idMax);
}

export function generateJoinCode(length = 8): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < length; i++) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return out;
}

export function toChannelSlug(raw: string): string {
  const slug = raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, BLUEPRINT_LIMITS.channelNameMax);
  return slug || 'general';
}

export function parseComposerInput(rawInput: string): ParsedComposerCommand {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { type: 'error', message: 'Enter a message before sending.' };
  }

  if (trimmed.startsWith('/task')) {
    const rest = trimmed.slice(5).trim();
    if (!rest) {
      return {
        type: 'error',
        message: 'Provide a task title after /task (e.g. /task Wire MIDI clock !high).',
      };
    }
    let priority: TaskPriority = 'medium';
    let cleanTitle = rest;
    const priorityMatch = rest.match(/\s*!(high|medium|low)\b/i);
    if (priorityMatch) {
      priority = priorityMatch[1].toLowerCase() as TaskPriority;
      cleanTitle = rest.replace(priorityMatch[0], '').trim();
    }
    if (!cleanTitle) {
      return { type: 'error', message: 'Task title cannot be empty.' };
    }
    const title = clampString(cleanTitle, BLUEPRINT_LIMITS.taskTitleMax);
    return {
      type: 'task',
      title,
      priority,
      body: clampString(`Created task: ${title}`, BLUEPRINT_LIMITS.messageBodyMax),
    };
  }

  if (trimmed.startsWith('/decision')) {
    const rest = trimmed.slice(9).trim();
    if (!rest) {
      return {
        type: 'error',
        message: 'Provide a summary after /decision (e.g. /decision Use RP2040 — lower cost).',
      };
    }
    const separator = rest.includes('—') ? '—' : rest.includes('--') ? '--' : null;
    let summary = rest;
    let context = '';
    if (separator) {
      const idx = rest.indexOf(separator);
      summary = rest.slice(0, idx).trim();
      context = rest.slice(idx + separator.length).trim();
    }
    if (!summary) {
      return { type: 'error', message: 'Decision summary cannot be empty.' };
    }
    const safeSummary = clampString(summary, BLUEPRINT_LIMITS.decisionSummaryMax);
    const safeContext = clampString(context, BLUEPRINT_LIMITS.decisionContextMax);
    return {
      type: 'decision',
      summary: safeSummary,
      context: safeContext,
      body: clampString(
        safeContext ? `${safeSummary} — ${safeContext}` : safeSummary,
        BLUEPRINT_LIMITS.messageBodyMax,
      ),
    };
  }

  if (trimmed.startsWith('/poll')) {
    const rest = trimmed.slice(5).trim();
    const parts = rest
      .split('|')
      .map((p) => p.trim())
      .filter(Boolean);
    if (parts.length < 3) {
      return {
        type: 'error',
        message: 'Use /poll Question | Option 1 | Option 2 (at least 2 options).',
      };
    }
    const question = clampString(parts[0], BLUEPRINT_LIMITS.pollQuestionMax);
    const options = parts
      .slice(1, 1 + BLUEPRINT_LIMITS.pollOptionsMax)
      .map((opt) => clampString(opt, 80))
      .filter(Boolean);
    if (options.length < 2) {
      return { type: 'error', message: 'A poll needs at least 2 non-empty options.' };
    }
    return {
      type: 'poll',
      question,
      options,
      body: clampString(`Poll: ${question}`, BLUEPRINT_LIMITS.messageBodyMax),
    };
  }

  return {
    type: 'chat',
    body: clampString(trimmed, BLUEPRINT_LIMITS.messageBodyMax),
  };
}

export function filterMessages(
  messages: Message[],
  channelId: string,
  filter: ChatFilterKind,
  searchQuery: string,
): Message[] {
  const q = searchQuery.trim().toLowerCase();
  return messages.filter((msg) => {
    if (msg.channelId !== channelId) return false;
    if (filter === 'pinned' && !msg.isPinned) return false;
    if (filter !== 'all' && filter !== 'pinned' && msg.kind !== filter) return false;
    if (!q) return true;
    const inBody = msg.body.toLowerCase().includes(q);
    const inAuthor = msg.authorName.toLowerCase().includes(q);
    const inPoll = msg.pollQuestion.toLowerCase().includes(q);
    return inBody || inAuthor || inPoll;
  });
}

export function computePollSummary(
  options: string[],
  pollVotes: Record<string, number>,
): PollSummary {
  const counts = options.map(() => 0);
  const votersByOption: string[][] = options.map(() => []);
  let totalVotes = 0;

  for (const [uid, optionIdx] of Object.entries(pollVotes)) {
    if (typeof optionIdx === 'number' && optionIdx >= 0 && optionIdx < options.length) {
      counts[optionIdx] += 1;
      votersByOption[optionIdx].push(uid);
      totalVotes += 1;
    }
  }

  return {
    totalVotes,
    options: options.map((label, index) => ({
      index,
      label,
      votes: counts[index],
      percentage: totalVotes === 0 ? 0 : Math.round((counts[index] / totalVotes) * 100),
      voters: votersByOption[index],
    })),
  };
}

export function toggleReactionMap(
  current: Record<string, string[]>,
  emoji: string,
  userId: string,
): Record<string, string[]> {
  const next: Record<string, string[]> = {};
  for (const [key, uids] of Object.entries(current)) {
    if (Array.isArray(uids)) {
      next[key] = [...uids];
    }
  }
  const existingUsers = next[emoji] ?? [];
  if (existingUsers.includes(userId)) {
    const filtered = existingUsers.filter((id) => id !== userId);
    if (filtered.length === 0) {
      delete next[emoji];
    } else {
      next[emoji] = filtered;
    }
  } else {
    if (Object.keys(next).length >= 12 && !next[emoji]) {
      return next;
    }
    next[emoji] = [...existingUsers, userId];
  }
  return next;
}

export function getNextTaskStatus(current: TaskStatus): TaskStatus {
  if (current === 'todo') return 'in_progress';
  if (current === 'in_progress') return 'done';
  if (current === 'done') return 'todo';
  return 'archived';
}

export function computeTaskStats(tasks: TaskItem[]): {
  todo: number;
  inProgress: number;
  done: number;
  totalActive: number;
  completionRate: number;
} {
  let todo = 0;
  let inProgress = 0;
  let done = 0;
  for (const task of tasks) {
    if (task.status === 'todo') todo += 1;
    else if (task.status === 'in_progress') inProgress += 1;
    else if (task.status === 'done') done += 1;
  }
  const totalActive = todo + inProgress + done;
  const completionRate = totalActive === 0 ? 0 : Math.round((done / totalActive) * 100);
  return { todo, inProgress, done, totalActive, completionRate };
}

export function formatShortTime(ms: number): string {
  const date = new Date(ms);
  const hours = String(date.getHours()).padStart(2, '0');
  const mins = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${mins}`;
}

export function parseInlineTokens(text: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|https?:\/\/[^\s]+|@[a-zA-Z0-9_-]+)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: 'text', value: text.slice(lastIndex, match.index) });
    }
    const raw = match[0];
    if (raw.startsWith('**') && raw.endsWith('**')) {
      tokens.push({ type: 'bold', value: raw.slice(2, -2) });
    } else if (raw.startsWith('`') && raw.endsWith('`')) {
      tokens.push({ type: 'code', value: raw.slice(1, -1) });
    } else if (raw.startsWith('http://') || raw.startsWith('https://')) {
      tokens.push({ type: 'link', value: raw, href: raw });
    } else if (raw.startsWith('@')) {
      tokens.push({ type: 'mention', value: raw });
    }
    lastIndex = match.index + raw.length;
  }

  if (lastIndex < text.length) {
    tokens.push({ type: 'text', value: text.slice(lastIndex) });
  }
  return tokens;
}
