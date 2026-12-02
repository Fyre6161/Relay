export const BLUEPRINT_LIMITS = {
  idMax: 128,
  idPattern: /^[a-zA-Z0-9_-]+$/,
  joinCodeMin: 6,
  joinCodeMax: 12,
  joinCodePattern: /^[A-Z0-9]+$/,
  displayNameMax: 60,
  projectTitleMax: 80,
  projectDescMax: 300,
  scratchpadMax: 8000,
  channelNameMax: 36,
  channelNamePattern: /^[a-z0-9-]+$/,
  channelTopicMax: 160,
  messageBodyMax: 2000,
  pollQuestionMax: 200,
  pollOptionsMax: 6,
  taskTitleMax: 140,
  decisionSummaryMax: 240,
  decisionContextMax: 1000,
  maxMembers: 25,
} as const;

export type DataMode = 'sandbox' | 'cloud';
export type WorkspaceTab = 'chat' | 'tasks' | 'decisions';
export type ChatFilterKind = 'all' | 'task' | 'decision' | 'poll' | 'pinned';
export type MessageKind = 'chat' | 'task' | 'decision' | 'poll';
export type TaskStatus = 'todo' | 'in_progress' | 'done' | 'archived';
export type TaskPriority = 'low' | 'medium' | 'high';
export type DecisionStatus = 'active' | 'superseded';

export interface UserIdentity {
  uid: string;
  displayName: string;
  photoUrl: string;
  email?: string;
}

export interface ProjectMember {
  userId: string;
  projectId: string;
  displayName: string;
  photoUrl: string;
  role: 'owner' | 'member';
  joinCodeUsed: string;
  joinedAtMs: number;
}

export interface Project {
  id: string;
  title: string;
  description: string;
  ownerId: string;
  joinCode: string;
  memberUids: string[];
  scratchpad: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface Channel {
  id: string;
  projectId: string;
  name: string;
  topic: string;
  createdBy: string;
  createdAtMs: number;
}

export interface Message {
  id: string;
  projectId: string;
  channelId: string;
  authorId: string;
  authorName: string;
  authorPhoto: string;
  kind: MessageKind;
  body: string;
  linkedTaskId: string;
  pollQuestion: string;
  pollOptions: string[];
  pollVotes: Record<string, number>;
  reactions: Record<string, string[]>;
  isPinned: boolean;
  replyCount: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface Reply {
  id: string;
  projectId: string;
  messageId: string;
  authorId: string;
  authorName: string;
  authorPhoto: string;
  body: string;
  createdAtMs: number;
}

export interface TaskItem {
  id: string;
  projectId: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  assigneeId: string;
  assigneeName: string;
  sourceMessageId: string;
  createdBy: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface DecisionItem {
  id: string;
  projectId: string;
  summary: string;
  context: string;
  authorId: string;
  authorName: string;
  sourceMessageId: string;
  status: DecisionStatus;
  createdAtMs: number;
  updatedAtMs: number;
}
