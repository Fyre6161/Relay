import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  BLUEPRINT_LIMITS,
  Channel,
  DecisionItem,
  DecisionStatus,
  Message,
  Project,
  ProjectMember,
  Reply,
  TaskItem,
  TaskPriority,
  TaskStatus,
  UserIdentity,
} from '../types/workspace';
import {
  clampString,
  generateId,
  generateJoinCode,
  toChannelSlug,
  toggleReactionMap,
} from '../utils/chatCommands';

function tsToMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

export async function syncUserProfileToFirestore(user: UserIdentity): Promise<void> {
  const publicPath = `users/${user.uid}`;
  const privatePath = `users/${user.uid}/private/info`;
  try {
    const batch = writeBatch(db);
    batch.set(
      doc(db, 'users', user.uid),
      {
        uid: user.uid,
        displayName: clampString(user.displayName || 'Friend', BLUEPRINT_LIMITS.displayNameMax),
        photoUrl: (user.photoUrl || '').slice(0, 500),
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
    if (user.email) {
      batch.set(
        doc(db, 'users', user.uid, 'private', 'info'),
        {
          uid: user.uid,
          email: user.email.slice(0, 160),
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `${publicPath} | ${privatePath}`);
  }
}

export function subscribeUserProjects(
  uid: string,
  onProjects: (projects: Project[]) => void,
): Unsubscribe {
  const path = 'projects';
  const q = query(collection(db, path), where('memberUids', 'array-contains', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: Project[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id ?? d.id),
          title: String(data.title ?? ''),
          description: String(data.description ?? ''),
          ownerId: String(data.ownerId ?? ''),
          joinCode: String(data.joinCode ?? ''),
          memberUids: Array.isArray(data.memberUids) ? data.memberUids.map(String) : [],
          scratchpad: String(data.scratchpad ?? ''),
          createdAtMs: tsToMs(data.createdAt),
          updatedAtMs: tsToMs(data.updatedAt),
        };
      });
      list.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onProjects(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path),
  );
}

export function subscribeProjectChannels(
  projectId: string,
  onChannels: (channels: Channel[]) => void,
): Unsubscribe {
  const path = `projects/${projectId}/channels`;
  const q = query(collection(db, path), where('projectId', '==', projectId));
  return onSnapshot(
    q,
    (snap) => {
      const list: Channel[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id ?? d.id),
          projectId: String(data.projectId ?? projectId),
          name: String(data.name ?? 'general'),
          topic: String(data.topic ?? ''),
          createdBy: String(data.createdBy ?? ''),
          createdAtMs: tsToMs(data.createdAt),
        };
      });
      list.sort((a, b) => a.createdAtMs - b.createdAtMs);
      onChannels(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path),
  );
}

export function subscribeProjectMembers(
  projectId: string,
  onMembers: (members: ProjectMember[]) => void,
): Unsubscribe {
  const path = `projects/${projectId}/members`;
  const q = query(collection(db, path), where('projectId', '==', projectId));
  return onSnapshot(
    q,
    (snap) => {
      onMembers(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            userId: String(data.userId ?? d.id),
            projectId: String(data.projectId ?? projectId),
            displayName: String(data.displayName ?? 'Friend'),
            photoUrl: String(data.photoUrl ?? ''),
            role: data.role === 'owner' ? 'owner' : 'member',
            joinCodeUsed: String(data.joinCodeUsed ?? ''),
            joinedAtMs: tsToMs(data.joinedAt),
          };
        }),
      );
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path),
  );
}

export function subscribeProjectMessages(
  projectId: string,
  onMessages: (messages: Message[]) => void,
): Unsubscribe {
  const path = `projects/${projectId}/messages`;
  const q = query(collection(db, path), where('projectId', '==', projectId));
  return onSnapshot(
    q,
    (snap) => {
      const list: Message[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id ?? d.id),
          projectId: String(data.projectId ?? projectId),
          channelId: String(data.channelId ?? ''),
          authorId: String(data.authorId ?? ''),
          authorName: String(data.authorName ?? 'Friend'),
          authorPhoto: String(data.authorPhoto ?? ''),
          kind: (data.kind as Message['kind']) ?? 'chat',
          body: String(data.body ?? ''),
          linkedTaskId: String(data.linkedTaskId ?? ''),
          pollQuestion: String(data.pollQuestion ?? ''),
          pollOptions: Array.isArray(data.pollOptions) ? data.pollOptions.map(String) : [],
          pollVotes: (data.pollVotes as Record<string, number>) ?? {},
          reactions: (data.reactions as Record<string, string[]>) ?? {},
          isPinned: Boolean(data.isPinned),
          replyCount: typeof data.replyCount === 'number' ? data.replyCount : 0,
          createdAtMs: tsToMs(data.createdAt),
          updatedAtMs: tsToMs(data.updatedAt),
        };
      });
      list.sort((a, b) => a.createdAtMs - b.createdAtMs);
      onMessages(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path),
  );
}

export function subscribeMessageReplies(
  projectId: string,
  messageId: string,
  onReplies: (replies: Reply[]) => void,
): Unsubscribe {
  const path = `projects/${projectId}/messages/${messageId}/replies`;
  const q = query(collection(db, path), where('projectId', '==', projectId));
  return onSnapshot(
    q,
    (snap) => {
      const list: Reply[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id ?? d.id),
          projectId: String(data.projectId ?? projectId),
          messageId: String(data.messageId ?? messageId),
          authorId: String(data.authorId ?? ''),
          authorName: String(data.authorName ?? 'Friend'),
          authorPhoto: String(data.authorPhoto ?? ''),
          body: String(data.body ?? ''),
          createdAtMs: tsToMs(data.createdAt),
        };
      });
      list.sort((a, b) => a.createdAtMs - b.createdAtMs);
      onReplies(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path),
  );
}

export function subscribeProjectTasks(
  projectId: string,
  onTasks: (tasks: TaskItem[]) => void,
): Unsubscribe {
  const path = `projects/${projectId}/tasks`;
  const q = query(collection(db, path), where('projectId', '==', projectId));
  return onSnapshot(
    q,
    (snap) => {
      const list: TaskItem[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id ?? d.id),
          projectId: String(data.projectId ?? projectId),
          title: String(data.title ?? ''),
          status: (data.status as TaskStatus) ?? 'todo',
          priority: (data.priority as TaskPriority) ?? 'medium',
          assigneeId: String(data.assigneeId ?? ''),
          assigneeName: String(data.assigneeName ?? 'Unassigned'),
          sourceMessageId: String(data.sourceMessageId ?? ''),
          createdBy: String(data.createdBy ?? ''),
          createdAtMs: tsToMs(data.createdAt),
          updatedAtMs: tsToMs(data.updatedAt),
        };
      });
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onTasks(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path),
  );
}

export function subscribeProjectDecisions(
  projectId: string,
  onDecisions: (decisions: DecisionItem[]) => void,
): Unsubscribe {
  const path = `projects/${projectId}/decisions`;
  const q = query(collection(db, path), where('projectId', '==', projectId));
  return onSnapshot(
    q,
    (snap) => {
      const list: DecisionItem[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id ?? d.id),
          projectId: String(data.projectId ?? projectId),
          summary: String(data.summary ?? ''),
          context: String(data.context ?? ''),
          authorId: String(data.authorId ?? ''),
          authorName: String(data.authorName ?? 'Friend'),
          sourceMessageId: String(data.sourceMessageId ?? ''),
          status: data.status === 'superseded' ? 'superseded' : 'active',
          createdAtMs: tsToMs(data.createdAt),
          updatedAtMs: tsToMs(data.updatedAt),
        };
      });
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onDecisions(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path),
  );
}

export async function cloudCreateProject(
  user: UserIdentity,
  title: string,
  description: string,
): Promise<string> {
  const projectId = generateId('proj');
  const joinCode = generateJoinCode(8);
  const safeTitle = clampString(title, BLUEPRINT_LIMITS.projectTitleMax);
  const safeDesc = clampString(description, BLUEPRINT_LIMITS.projectDescMax);

  try {
    const batch1 = writeBatch(db);
    batch1.set(doc(db, 'projects', projectId), {
      id: projectId,
      title: safeTitle,
      description: safeDesc,
      ownerId: user.uid,
      joinCode,
      memberUids: [user.uid],
      scratchpad: `Project brief for ${safeTitle}\n\n- Outline milestones, links, and decisions here.`,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch1.set(doc(db, 'projects', projectId, 'members', user.uid), {
      userId: user.uid,
      projectId,
      displayName: clampString(user.displayName || 'Friend', BLUEPRINT_LIMITS.displayNameMax),
      photoUrl: (user.photoUrl || '').slice(0, 500),
      role: 'owner',
      joinCodeUsed: joinCode,
      joinedAt: serverTimestamp(),
    });
    batch1.set(doc(db, 'users', user.uid, 'memberships', projectId), {
      userId: user.uid,
      projectId,
      projectTitle: safeTitle,
      role: 'owner',
      joinedAt: serverTimestamp(),
    });
    batch1.set(doc(db, 'invites', joinCode), {
      joinCode,
      projectId,
      projectTitle: safeTitle,
      ownerId: user.uid,
      createdAt: serverTimestamp(),
    });
    await batch1.commit();

    const generalId = generateId('ch');
    const shipId = generateId('ch');
    const batch2 = writeBatch(db);
    batch2.set(doc(db, 'projects', projectId, 'channels', generalId), {
      id: generalId,
      projectId,
      name: 'general',
      topic: `Main coordination channel for ${safeTitle}`,
      createdBy: user.uid,
      createdAt: serverTimestamp(),
    });
    batch2.set(doc(db, 'projects', projectId, 'channels', shipId), {
      id: shipId,
      projectId,
      name: 'ship-log',
      topic: 'Completed milestones and releases',
      createdBy: user.uid,
      createdAt: serverTimestamp(),
    });
    await batch2.commit();

    return projectId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `projects/${projectId}`);
  }
}

export async function cloudJoinProjectByCode(
  user: UserIdentity,
  rawCode: string,
): Promise<{ projectId: string; projectTitle: string }> {
  const code = rawCode.trim().toUpperCase();
  if (!BLUEPRINT_LIMITS.joinCodePattern.test(code)) {
    throw new Error('Invite codes are 6-12 uppercase letters and numbers.');
  }

  let inviteSnap;
  try {
    inviteSnap = await getDoc(doc(db, 'invites', code));
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `invites/${code}`);
  }

  if (!inviteSnap.exists()) {
    throw new Error('No project found for that invite code.');
  }

  const inviteData = inviteSnap.data();
  const projectId = String(inviteData.projectId);
  const projectTitle = String(inviteData.projectTitle);

  const projectSnap = await getDoc(doc(db, 'projects', projectId));
  const currentMembers: string[] =
    projectSnap.exists() && Array.isArray(projectSnap.data().memberUids)
      ? projectSnap.data().memberUids.map(String)
      : [];

  if (currentMembers.includes(user.uid)) {
    return { projectId, projectTitle };
  }

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'projects', projectId, 'members', user.uid), {
      userId: user.uid,
      projectId,
      displayName: clampString(user.displayName || 'Friend', BLUEPRINT_LIMITS.displayNameMax),
      photoUrl: (user.photoUrl || '').slice(0, 500),
      role: 'member',
      joinCodeUsed: code,
      joinedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', user.uid, 'memberships', projectId), {
      userId: user.uid,
      projectId,
      projectTitle,
      role: 'member',
      joinedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'projects', projectId), {
      memberUids: [...currentMembers, user.uid],
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return { projectId, projectTitle };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `projects/${projectId}/members/${user.uid}`);
  }
}

export async function cloudCreateChannel(
  user: UserIdentity,
  projectId: string,
  name: string,
  topic: string,
): Promise<string> {
  const channelId = generateId('ch');
  const path = `projects/${projectId}/channels/${channelId}`;
  try {
    await setDoc(doc(db, 'projects', projectId, 'channels', channelId), {
      id: channelId,
      projectId,
      name: toChannelSlug(name),
      topic: clampString(topic, BLUEPRINT_LIMITS.channelTopicMax),
      createdBy: user.uid,
      createdAt: serverTimestamp(),
    });
    return channelId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function cloudSendMessage(
  user: UserIdentity,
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
): Promise<void> {
  const messageId = generateId('msg');
  const path = `projects/${params.projectId}/messages/${messageId}`;
  try {
    const batch = writeBatch(db);
    let linkedTaskId = '';

    if (params.kind === 'task' && params.taskTitle) {
      linkedTaskId = generateId('task');
      batch.set(doc(db, 'projects', params.projectId, 'tasks', linkedTaskId), {
        id: linkedTaskId,
        projectId: params.projectId,
        title: clampString(params.taskTitle, BLUEPRINT_LIMITS.taskTitleMax),
        status: 'todo',
        priority: params.taskPriority ?? 'medium',
        assigneeId: '',
        assigneeName: 'Unassigned',
        sourceMessageId: messageId,
        createdBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    if (params.kind === 'decision' && params.decisionSummary) {
      const decisionId = generateId('dec');
      batch.set(doc(db, 'projects', params.projectId, 'decisions', decisionId), {
        id: decisionId,
        projectId: params.projectId,
        summary: clampString(params.decisionSummary, BLUEPRINT_LIMITS.decisionSummaryMax),
        context: clampString(params.decisionContext ?? '', BLUEPRINT_LIMITS.decisionContextMax),
        authorId: user.uid,
        authorName: clampString(user.displayName || 'Friend', BLUEPRINT_LIMITS.displayNameMax),
        sourceMessageId: messageId,
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(doc(db, 'projects', params.projectId, 'messages', messageId), {
      id: messageId,
      projectId: params.projectId,
      channelId: params.channelId,
      authorId: user.uid,
      authorName: clampString(user.displayName || 'Friend', BLUEPRINT_LIMITS.displayNameMax),
      authorPhoto: (user.photoUrl || '').slice(0, 500),
      kind: params.kind,
      body: clampString(params.body, BLUEPRINT_LIMITS.messageBodyMax),
      linkedTaskId,
      pollQuestion: params.pollQuestion ?? '',
      pollOptions: params.pollOptions ?? [],
      pollVotes: {},
      reactions: {},
      isPinned: false,
      replyCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function cloudToggleReaction(
  user: UserIdentity,
  projectId: string,
  message: Message,
  emoji: string,
): Promise<void> {
  const path = `projects/${projectId}/messages/${message.id}`;
  try {
    await updateDoc(doc(db, 'projects', projectId, 'messages', message.id), {
      reactions: toggleReactionMap(message.reactions, emoji, user.uid),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function cloudVotePoll(
  user: UserIdentity,
  projectId: string,
  message: Message,
  optionIndex: number,
): Promise<void> {
  const path = `projects/${projectId}/messages/${message.id}`;
  try {
    await updateDoc(doc(db, 'projects', projectId, 'messages', message.id), {
      pollVotes: { ...message.pollVotes, [user.uid]: optionIndex },
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function cloudTogglePin(
  projectId: string,
  message: Message,
): Promise<void> {
  const path = `projects/${projectId}/messages/${message.id}`;
  try {
    await updateDoc(doc(db, 'projects', projectId, 'messages', message.id), {
      isPinned: !message.isPinned,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function cloudPromoteMessageToTask(
  user: UserIdentity,
  projectId: string,
  message: Message,
): Promise<void> {
  if (message.linkedTaskId) return;
  const taskId = generateId('task');
  const path = `projects/${projectId}/tasks/${taskId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'projects', projectId, 'tasks', taskId), {
      id: taskId,
      projectId,
      title: clampString(message.body, BLUEPRINT_LIMITS.taskTitleMax),
      status: 'todo',
      priority: 'medium',
      assigneeId: '',
      assigneeName: 'Unassigned',
      sourceMessageId: message.id,
      createdBy: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'projects', projectId, 'messages', message.id), {
      linkedTaskId: taskId,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function cloudPromoteMessageToDecision(
  user: UserIdentity,
  projectId: string,
  message: Message,
): Promise<void> {
  const decisionId = generateId('dec');
  const path = `projects/${projectId}/decisions/${decisionId}`;
  try {
    await setDoc(doc(db, 'projects', projectId, 'decisions', decisionId), {
      id: decisionId,
      projectId,
      summary: clampString(message.body, BLUEPRINT_LIMITS.decisionSummaryMax),
      context: `Logged from message by ${message.authorName}`,
      authorId: user.uid,
      authorName: clampString(user.displayName || 'Friend', BLUEPRINT_LIMITS.displayNameMax),
      sourceMessageId: message.id,
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function cloudSendReply(
  user: UserIdentity,
  projectId: string,
  message: Message,
  body: string,
): Promise<void> {
  const replyId = generateId('rep');
  const path = `projects/${projectId}/messages/${message.id}/replies/${replyId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'projects', projectId, 'messages', message.id, 'replies', replyId), {
      id: replyId,
      projectId,
      messageId: message.id,
      authorId: user.uid,
      authorName: clampString(user.displayName || 'Friend', BLUEPRINT_LIMITS.displayNameMax),
      authorPhoto: (user.photoUrl || '').slice(0, 500),
      body: clampString(body, BLUEPRINT_LIMITS.messageBodyMax),
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'projects', projectId, 'messages', message.id), {
      replyCount: message.replyCount + 1,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function cloudCreateTask(
  user: UserIdentity,
  projectId: string,
  title: string,
  priority: TaskPriority,
  assigneeId: string,
  assigneeName: string,
): Promise<void> {
  const taskId = generateId('task');
  const path = `projects/${projectId}/tasks/${taskId}`;
  try {
    await setDoc(doc(db, 'projects', projectId, 'tasks', taskId), {
      id: taskId,
      projectId,
      title: clampString(title, BLUEPRINT_LIMITS.taskTitleMax),
      status: 'todo',
      priority,
      assigneeId,
      assigneeName: assigneeName || 'Unassigned',
      sourceMessageId: '',
      createdBy: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function cloudUpdateTaskStatus(
  projectId: string,
  taskId: string,
  status: TaskStatus,
): Promise<void> {
  const path = `projects/${projectId}/tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'projects', projectId, 'tasks', taskId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function cloudUpdateDecisionStatus(
  projectId: string,
  decisionId: string,
  status: DecisionStatus,
): Promise<void> {
  const path = `projects/${projectId}/decisions/${decisionId}`;
  try {
    await updateDoc(doc(db, 'projects', projectId, 'decisions', decisionId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function cloudUpdateScratchpad(
  projectId: string,
  scratchpad: string,
): Promise<void> {
  const path = `projects/${projectId}`;
  try {
    await updateDoc(doc(db, 'projects', projectId), {
      scratchpad: clampString(scratchpad, BLUEPRINT_LIMITS.scratchpadMax),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}
