import { createSeedSandboxState, SandboxState } from '../data/seedWorkspace';
import {
  BLUEPRINT_LIMITS,
  DecisionStatus,
  Message,
  Project,
  Reply,
  TaskItem,
  TaskPriority,
  TaskStatus,
} from '../types/workspace';
import {
  clampString,
  generateId,
  generateJoinCode,
  toChannelSlug,
  toggleReactionMap,
} from '../utils/chatCommands';

const STORAGE_KEY = 'relay_sandbox_workspace_v1';

export function loadSandboxState(): SandboxState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createSeedSandboxState();
      saveSandboxState(seed);
      return seed;
    }
    const parsed = JSON.parse(raw) as SandboxState;
    if (!parsed || !Array.isArray(parsed.projects) || parsed.projects.length === 0) {
      const seed = createSeedSandboxState();
      saveSandboxState(seed);
      return seed;
    }
    return parsed;
  } catch {
    return createSeedSandboxState();
  }
}

export function saveSandboxState(state: SandboxState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in restricted frames
  }
}

export function resetSandboxState(): SandboxState {
  const seed = createSeedSandboxState();
  saveSandboxState(seed);
  return seed;
}

export function sandboxCreateProject(
  state: SandboxState,
  title: string,
  description: string,
): { next: SandboxState; projectId: string } {
  const now = Date.now();
  const projectId = generateId('proj');
  const joinCode = generateJoinCode(8);
  const safeTitle = clampString(title, BLUEPRINT_LIMITS.projectTitleMax);
  const safeDesc = clampString(description, BLUEPRINT_LIMITS.projectDescMax);

  const project: Project = {
    id: projectId,
    title: safeTitle,
    description: safeDesc,
    ownerId: state.currentUser.uid,
    joinCode,
    memberUids: [state.currentUser.uid],
    scratchpad: `Project brief for ${safeTitle}\n\n- Add goals, links, and constraints here.`,
    createdAtMs: now,
    updatedAtMs: now,
  };

  const generalId = generateId('ch');
  const shipId = generateId('ch');

  const next: SandboxState = {
    ...state,
    projects: [project, ...state.projects],
    membersByProject: {
      ...state.membersByProject,
      [projectId]: [
        {
          userId: state.currentUser.uid,
          projectId,
          displayName: state.currentUser.displayName,
          photoUrl: state.currentUser.photoUrl,
          role: 'owner',
          joinCodeUsed: joinCode,
          joinedAtMs: now,
        },
      ],
    },
    channelsByProject: {
      ...state.channelsByProject,
      [projectId]: [
        {
          id: generalId,
          projectId,
          name: 'general',
          topic: `Main coordination channel for ${safeTitle}`,
          createdBy: state.currentUser.uid,
          createdAtMs: now,
        },
        {
          id: shipId,
          projectId,
          name: 'ship-log',
          topic: 'Completed milestones and wins',
          createdBy: state.currentUser.uid,
          createdAtMs: now + 1,
        },
      ],
    },
    messagesByProject: {
      ...state.messagesByProject,
      [projectId]: [
        {
          id: generateId('msg'),
          projectId,
          channelId: generalId,
          authorId: state.currentUser.uid,
          authorName: state.currentUser.displayName,
          authorPhoto: state.currentUser.photoUrl,
          kind: 'chat',
          body: `Started **${safeTitle}**. Invite friends with code \`${joinCode}\` or type \`/task\`, \`/decision\`, or \`/poll\`.`,
          linkedTaskId: '',
          pollQuestion: '',
          pollOptions: [],
          pollVotes: {},
          reactions: {},
          isPinned: true,
          replyCount: 0,
          createdAtMs: now,
          updatedAtMs: now,
        },
      ],
    },
    tasksByProject: {
      ...state.tasksByProject,
      [projectId]: [],
    },
    decisionsByProject: {
      ...state.decisionsByProject,
      [projectId]: [],
    },
  };
  saveSandboxState(next);
  return { next, projectId };
}

export function sandboxCreateChannel(
  state: SandboxState,
  projectId: string,
  name: string,
  topic: string,
): { next: SandboxState; channelId: string } {
  const now = Date.now();
  const channelId = generateId('ch');
  const slug = toChannelSlug(name);
  const existing = state.channelsByProject[projectId] ?? [];
  const next: SandboxState = {
    ...state,
    channelsByProject: {
      ...state.channelsByProject,
      [projectId]: [
        ...existing,
        {
          id: channelId,
          projectId,
          name: slug,
          topic: clampString(topic, BLUEPRINT_LIMITS.channelTopicMax),
          createdBy: state.currentUser.uid,
          createdAtMs: now,
        },
      ],
    },
  };
  saveSandboxState(next);
  return { next, channelId };
}

export function sandboxSendMessage(
  state: SandboxState,
  params: {
    projectId: string;
    channelId: string;
    kind: Message['kind'];
    body: string;
    pollQuestion?: string;
    pollOptions?: string[];
    taskTitle?: string;
    taskPriority?: TaskPriority;
    decisionSummary?: string;
    decisionContext?: string;
  },
): SandboxState {
  const now = Date.now();
  const messageId = generateId('msg');
  let linkedTaskId = '';

  const currentTasks = state.tasksByProject[params.projectId] ?? [];
  const currentDecisions = state.decisionsByProject[params.projectId] ?? [];
  let nextTasks = currentTasks;
  let nextDecisions = currentDecisions;

  if (params.kind === 'task' && params.taskTitle) {
    const taskId = generateId('task');
    linkedTaskId = taskId;
    nextTasks = [
      {
        id: taskId,
        projectId: params.projectId,
        title: clampString(params.taskTitle, BLUEPRINT_LIMITS.taskTitleMax),
        status: 'todo',
        priority: params.taskPriority ?? 'medium',
        assigneeId: '',
        assigneeName: 'Unassigned',
        sourceMessageId: messageId,
        createdBy: state.currentUser.uid,
        createdAtMs: now,
        updatedAtMs: now,
      },
      ...currentTasks,
    ];
  }

  if (params.kind === 'decision' && params.decisionSummary) {
    nextDecisions = [
      {
        id: generateId('dec'),
        projectId: params.projectId,
        summary: clampString(params.decisionSummary, BLUEPRINT_LIMITS.decisionSummaryMax),
        context: clampString(params.decisionContext ?? '', BLUEPRINT_LIMITS.decisionContextMax),
        authorId: state.currentUser.uid,
        authorName: state.currentUser.displayName,
        sourceMessageId: messageId,
        status: 'active',
        createdAtMs: now,
        updatedAtMs: now,
      },
      ...currentDecisions,
    ];
  }

  const msg: Message = {
    id: messageId,
    projectId: params.projectId,
    channelId: params.channelId,
    authorId: state.currentUser.uid,
    authorName: state.currentUser.displayName,
    authorPhoto: state.currentUser.photoUrl,
    kind: params.kind,
    body: clampString(params.body, BLUEPRINT_LIMITS.messageBodyMax),
    linkedTaskId,
    pollQuestion: params.pollQuestion ?? '',
    pollOptions: params.pollOptions ?? [],
    pollVotes: {},
    reactions: {},
    isPinned: false,
    replyCount: 0,
    createdAtMs: now,
    updatedAtMs: now,
  };

  const currentMsgs = state.messagesByProject[params.projectId] ?? [];
  const next: SandboxState = {
    ...state,
    messagesByProject: {
      ...state.messagesByProject,
      [params.projectId]: [...currentMsgs, msg],
    },
    tasksByProject: {
      ...state.tasksByProject,
      [params.projectId]: nextTasks,
    },
    decisionsByProject: {
      ...state.decisionsByProject,
      [params.projectId]: nextDecisions,
    },
  };
  saveSandboxState(next);
  return next;
}

export function sandboxToggleReaction(
  state: SandboxState,
  projectId: string,
  messageId: string,
  emoji: string,
): SandboxState {
  const msgs = state.messagesByProject[projectId] ?? [];
  const nextMsgs = msgs.map((m) =>
    m.id === messageId
      ? {
          ...m,
          reactions: toggleReactionMap(m.reactions, emoji, state.currentUser.uid),
          updatedAtMs: Date.now(),
        }
      : m,
  );
  const next = {
    ...state,
    messagesByProject: { ...state.messagesByProject, [projectId]: nextMsgs },
  };
  saveSandboxState(next);
  return next;
}

export function sandboxVotePoll(
  state: SandboxState,
  projectId: string,
  messageId: string,
  optionIndex: number,
): SandboxState {
  const msgs = state.messagesByProject[projectId] ?? [];
  const nextMsgs = msgs.map((m) =>
    m.id === messageId
      ? {
          ...m,
          pollVotes: { ...m.pollVotes, [state.currentUser.uid]: optionIndex },
          updatedAtMs: Date.now(),
        }
      : m,
  );
  const next = {
    ...state,
    messagesByProject: { ...state.messagesByProject, [projectId]: nextMsgs },
  };
  saveSandboxState(next);
  return next;
}

export function sandboxTogglePin(
  state: SandboxState,
  projectId: string,
  messageId: string,
): SandboxState {
  const msgs = state.messagesByProject[projectId] ?? [];
  const nextMsgs = msgs.map((m) =>
    m.id === messageId ? { ...m, isPinned: !m.isPinned, updatedAtMs: Date.now() } : m,
  );
  const next = {
    ...state,
    messagesByProject: { ...state.messagesByProject, [projectId]: nextMsgs },
  };
  saveSandboxState(next);
  return next;
}

export function sandboxPromoteMessageToTask(
  state: SandboxState,
  projectId: string,
  message: Message,
): SandboxState {
  if (message.linkedTaskId) return state;
  const now = Date.now();
  const taskId = generateId('task');
  const title = clampString(message.body, BLUEPRINT_LIMITS.taskTitleMax);
  const newTask: TaskItem = {
    id: taskId,
    projectId,
    title,
    status: 'todo',
    priority: 'medium',
    assigneeId: '',
    assigneeName: 'Unassigned',
    sourceMessageId: message.id,
    createdBy: state.currentUser.uid,
    createdAtMs: now,
    updatedAtMs: now,
  };
  const msgs = state.messagesByProject[projectId] ?? [];
  const nextMsgs = msgs.map((m) =>
    m.id === message.id ? { ...m, linkedTaskId: taskId, updatedAtMs: now } : m,
  );
  const next: SandboxState = {
    ...state,
    messagesByProject: { ...state.messagesByProject, [projectId]: nextMsgs },
    tasksByProject: {
      ...state.tasksByProject,
      [projectId]: [newTask, ...(state.tasksByProject[projectId] ?? [])],
    },
  };
  saveSandboxState(next);
  return next;
}

export function sandboxPromoteMessageToDecision(
  state: SandboxState,
  projectId: string,
  message: Message,
): SandboxState {
  const now = Date.now();
  const nextDecision = {
    id: generateId('dec'),
    projectId,
    summary: clampString(message.body, BLUEPRINT_LIMITS.decisionSummaryMax),
    context: `Logged from message by ${message.authorName}`,
    authorId: state.currentUser.uid,
    authorName: state.currentUser.displayName,
    sourceMessageId: message.id,
    status: 'active' as DecisionStatus,
    createdAtMs: now,
    updatedAtMs: now,
  };
  const next: SandboxState = {
    ...state,
    decisionsByProject: {
      ...state.decisionsByProject,
      [projectId]: [nextDecision, ...(state.decisionsByProject[projectId] ?? [])],
    },
  };
  saveSandboxState(next);
  return next;
}

export function sandboxSendReply(
  state: SandboxState,
  projectId: string,
  messageId: string,
  body: string,
): SandboxState {
  const now = Date.now();
  const reply: Reply = {
    id: generateId('rep'),
    projectId,
    messageId,
    authorId: state.currentUser.uid,
    authorName: state.currentUser.displayName,
    authorPhoto: state.currentUser.photoUrl,
    body: clampString(body, BLUEPRINT_LIMITS.messageBodyMax),
    createdAtMs: now,
  };
  const existingReplies = state.repliesByMessage[messageId] ?? [];
  const msgs = state.messagesByProject[projectId] ?? [];
  const nextMsgs = msgs.map((m) =>
    m.id === messageId ? { ...m, replyCount: m.replyCount + 1, updatedAtMs: now } : m,
  );
  const next: SandboxState = {
    ...state,
    messagesByProject: { ...state.messagesByProject, [projectId]: nextMsgs },
    repliesByMessage: {
      ...state.repliesByMessage,
      [messageId]: [...existingReplies, reply],
    },
  };
  saveSandboxState(next);
  return next;
}

export function sandboxCreateTask(
  state: SandboxState,
  projectId: string,
  title: string,
  priority: TaskPriority,
  assigneeId: string,
  assigneeName: string,
): SandboxState {
  const now = Date.now();
  const task: TaskItem = {
    id: generateId('task'),
    projectId,
    title: clampString(title, BLUEPRINT_LIMITS.taskTitleMax),
    status: 'todo',
    priority,
    assigneeId,
    assigneeName: assigneeName || 'Unassigned',
    sourceMessageId: '',
    createdBy: state.currentUser.uid,
    createdAtMs: now,
    updatedAtMs: now,
  };
  const next: SandboxState = {
    ...state,
    tasksByProject: {
      ...state.tasksByProject,
      [projectId]: [task, ...(state.tasksByProject[projectId] ?? [])],
    },
  };
  saveSandboxState(next);
  return next;
}

export function sandboxUpdateTaskStatus(
  state: SandboxState,
  projectId: string,
  taskId: string,
  status: TaskStatus,
): SandboxState {
  const tasks = state.tasksByProject[projectId] ?? [];
  const nextTasks = tasks.map((t) =>
    t.id === taskId ? { ...t, status, updatedAtMs: Date.now() } : t,
  );
  const next: SandboxState = {
    ...state,
    tasksByProject: { ...state.tasksByProject, [projectId]: nextTasks },
  };
  saveSandboxState(next);
  return next;
}

export function sandboxUpdateDecisionStatus(
  state: SandboxState,
  projectId: string,
  decisionId: string,
  status: DecisionStatus,
): SandboxState {
  const decisions = state.decisionsByProject[projectId] ?? [];
  const nextDecisions = decisions.map((d) =>
    d.id === decisionId ? { ...d, status, updatedAtMs: Date.now() } : d,
  );
  const next: SandboxState = {
    ...state,
    decisionsByProject: { ...state.decisionsByProject, [projectId]: nextDecisions },
  };
  saveSandboxState(next);
  return next;
}

export function sandboxUpdateScratchpad(
  state: SandboxState,
  projectId: string,
  scratchpad: string,
): SandboxState {
  const safe = clampString(scratchpad, BLUEPRINT_LIMITS.scratchpadMax);
  const next: SandboxState = {
    ...state,
    projects: state.projects.map((p) =>
      p.id === projectId ? { ...p, scratchpad: safe, updatedAtMs: Date.now() } : p,
    ),
  };
  saveSandboxState(next);
  return next;
}
