import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { Menu, Moon, Sun, UserPlus } from 'lucide-react';
import { ChatFeed } from './components/ChatFeed';
import { DecisionsAndBrief } from './components/DecisionsAndBrief';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  InviteModal,
  JoinProjectModal,
  NewChannelModal,
  NewProjectModal,
} from './components/Modals';
import { Sidebar } from './components/Sidebar';
import { TasksBoard } from './components/TasksBoard';
import { ThreadDrawer } from './components/ThreadDrawer';
import { SandboxState } from './data/seedWorkspace';
import { auth, googleProvider } from './lib/firebase';
import {
  cloudCreateChannel,
  cloudCreateProject,
  cloudCreateTask,
  cloudJoinProjectByCode,
  cloudPromoteMessageToDecision,
  cloudPromoteMessageToTask,
  cloudSendMessage,
  cloudSendReply,
  cloudTogglePin,
  cloudToggleReaction,
  cloudUpdateDecisionStatus,
  cloudUpdateScratchpad,
  cloudUpdateTaskStatus,
  cloudVotePoll,
  subscribeMessageReplies,
  subscribeProjectChannels,
  subscribeProjectDecisions,
  subscribeProjectMembers,
  subscribeProjectMessages,
  subscribeProjectTasks,
  subscribeUserProjects,
  syncUserProfileToFirestore,
} from './services/firestoreWorkspace';
import {
  loadSandboxState,
  resetSandboxState,
  sandboxCreateChannel,
  sandboxCreateProject,
  sandboxCreateTask,
  sandboxPromoteMessageToDecision,
  sandboxPromoteMessageToTask,
  sandboxSendMessage,
  sandboxSendReply,
  sandboxTogglePin,
  sandboxToggleReaction,
  sandboxUpdateDecisionStatus,
  sandboxUpdateScratchpad,
  sandboxUpdateTaskStatus,
  sandboxVotePoll,
} from './services/sandboxWorkspace';
import {
  Channel,
  DataMode,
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
  WorkspaceTab,
} from './types/workspace';

function WorkspaceApp() {
  const [mode, setMode] = useState<DataMode>('sandbox');
  const [authLoading, setAuthLoading] = useState(false);
  const [authBannerError, setAuthBannerError] = useState('');
  const [cloudUser, setCloudUser] = useState<UserIdentity | null>(null);

  const [sandbox, setSandbox] = useState<SandboxState>(() => loadSandboxState());

  // Cloud state
  const [cloudProjects, setCloudProjects] = useState<Project[]>([]);
  const [cloudChannels, setCloudChannels] = useState<Channel[]>([]);
  const [cloudMembers, setCloudMembers] = useState<ProjectMember[]>([]);
  const [cloudMessages, setCloudMessages] = useState<Message[]>([]);
  const [cloudReplies, setCloudReplies] = useState<Reply[]>([]);
  const [cloudTasks, setCloudTasks] = useState<TaskItem[]>([]);
  const [cloudDecisions, setCloudDecisions] = useState<DecisionItem[]>([]);

  // Navigation & UI state
  const [activeProjectId, setActiveProjectId] = useState<string>(
    () => sandbox.projects[0]?.id ?? '',
  );
  const [activeChannelId, setActiveChannelId] = useState<string>(
    () => sandbox.channelsByProject[sandbox.projects[0]?.id ?? '']?.[0]?.id ?? '',
  );
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('chat');
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Modals
  const [showNewProject, setShowNewProject] = useState(false);
  const [showNewChannel, setShowNewChannel] = useState(false);
  const [showInvite, setShowInvite] = useState(false);
  const [joinCodeFromUrl, setJoinCodeFromUrl] = useState('');
  const [showJoinProject, setShowJoinProject] = useState(false);

  // Dark mode
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('relay_theme') === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      window.localStorage.setItem('relay_theme', darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [darkMode]);

  // Check ?invite=CODE query param on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const inviteParam = params.get('invite');
    if (inviteParam) {
      setJoinCodeFromUrl(inviteParam.toUpperCase());
      setShowJoinProject(true);
    }
  }, []);

  // Auth listener for Cloud Sync
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      if (fbUser && fbUser.emailVerified) {
        const identity: UserIdentity = {
          uid: fbUser.uid,
          displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'Friend',
          photoUrl: fbUser.photoURL || '',
          email: fbUser.email || undefined,
        };
        setCloudUser(identity);
        setMode('cloud');
        setActiveProjectId('');
        setActiveChannelId('');
        setActiveThreadId(null);
        void syncUserProfileToFirestore(identity);
      } else {
        setCloudUser(null);
        setMode('sandbox');
        setCloudProjects([]);
        setCloudChannels([]);
        setCloudMembers([]);
        setCloudMessages([]);
        setCloudReplies([]);
        setCloudTasks([]);
        setCloudDecisions([]);
      }
    });
    return () => unsub();
  }, []);

  // Subscribe to cloud projects when in cloud mode
  useEffect(() => {
    if (mode !== 'cloud' || !cloudUser) return;
    const unsub = subscribeUserProjects(cloudUser.uid, (list) => {
      setCloudProjects(list);
      setActiveProjectId((prev) => {
        if (prev && list.some((p) => p.id === prev)) return prev;
        return list[0]?.id ?? '';
      });
    });
    return () => unsub();
  }, [mode, cloudUser]);

  const activeCloudProjectId = useMemo(
    () =>
      mode === 'cloud' && cloudUser && cloudProjects.some((p) => p.id === activeProjectId)
        ? activeProjectId
        : '',
    [mode, cloudUser, cloudProjects, activeProjectId],
  );

  // Subscribe to active project subcollections in cloud mode
  useEffect(() => {
    if (!activeCloudProjectId) {
      setCloudChannels([]);
      setCloudMembers([]);
      setCloudMessages([]);
      setCloudTasks([]);
      setCloudDecisions([]);
      return;
    }
    const unsubCh = subscribeProjectChannels(activeCloudProjectId, (list) => {
      setCloudChannels(list);
      setActiveChannelId((prev) => {
        if (prev && list.some((c) => c.id === prev)) return prev;
        return list[0]?.id ?? '';
      });
    });
    const unsubMem = subscribeProjectMembers(activeCloudProjectId, setCloudMembers);
    const unsubMsg = subscribeProjectMessages(activeCloudProjectId, setCloudMessages);
    const unsubTasks = subscribeProjectTasks(activeCloudProjectId, setCloudTasks);
    const unsubDec = subscribeProjectDecisions(activeCloudProjectId, setCloudDecisions);
    return () => {
      unsubCh();
      unsubMem();
      unsubMsg();
      unsubTasks();
      unsubDec();
    };
  }, [activeCloudProjectId]);

  // Subscribe to active thread replies in cloud mode
  useEffect(() => {
    if (!activeCloudProjectId || !activeThreadId) {
      setCloudReplies([]);
      return;
    }
    const unsub = subscribeMessageReplies(activeCloudProjectId, activeThreadId, setCloudReplies);
    return () => unsub();
  }, [activeCloudProjectId, activeThreadId]);

  // Derived active dataset (Cloud vs Sandbox)
  const currentUser: UserIdentity =
    mode === 'cloud' && cloudUser ? cloudUser : sandbox.currentUser;
  const projects = mode === 'cloud' ? cloudProjects : sandbox.projects;
  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? projects[0],
    [projects, activeProjectId],
  );
  const resolvedProjectId = activeProject?.id ?? '';

  const channels = useMemo(
    () =>
      mode === 'cloud'
        ? cloudChannels
        : sandbox.channelsByProject[resolvedProjectId] ?? [],
    [mode, cloudChannels, sandbox.channelsByProject, resolvedProjectId],
  );
  const activeChannel = useMemo(
    () => channels.find((c) => c.id === activeChannelId) ?? channels[0],
    [channels, activeChannelId],
  );
  const members = useMemo(
    () =>
      mode === 'cloud'
        ? cloudMembers
        : sandbox.membersByProject[resolvedProjectId] ?? [],
    [mode, cloudMembers, sandbox.membersByProject, resolvedProjectId],
  );
  const messages = useMemo(
    () =>
      mode === 'cloud'
        ? cloudMessages
        : sandbox.messagesByProject[resolvedProjectId] ?? [],
    [mode, cloudMessages, sandbox.messagesByProject, resolvedProjectId],
  );
  const tasks = useMemo(
    () =>
      mode === 'cloud'
        ? cloudTasks
        : sandbox.tasksByProject[resolvedProjectId] ?? [],
    [mode, cloudTasks, sandbox.tasksByProject, resolvedProjectId],
  );
  const decisions = useMemo(
    () =>
      mode === 'cloud'
        ? cloudDecisions
        : sandbox.decisionsByProject[resolvedProjectId] ?? [],
    [mode, cloudDecisions, sandbox.decisionsByProject, resolvedProjectId],
  );

  const threadParent = useMemo(
    () => messages.find((m) => m.id === activeThreadId),
    [messages, activeThreadId],
  );
  const threadReplies = useMemo(
    () =>
      activeThreadId
        ? mode === 'cloud'
          ? cloudReplies
          : sandbox.repliesByMessage[activeThreadId] ?? []
        : [],
    [activeThreadId, mode, cloudReplies, sandbox.repliesByMessage],
  );

  function handleSelectProject(projectId: string) {
    setActiveProjectId(projectId);
    setActiveThreadId(null);
    if (mode === 'sandbox') {
      const firstCh = sandbox.channelsByProject[projectId]?.[0]?.id ?? '';
      setActiveChannelId(firstCh);
    }
  }

  async function handleSignInCloud() {
    setAuthBannerError('');
    setAuthLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthBannerError(
        err instanceof Error ? err.message : 'Google sign-in was cancelled or blocked.',
      );
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleSignOutSandbox() {
    await signOut(auth);
    setMode('sandbox');
    setActiveThreadId(null);
    const firstProj = sandbox.projects[0]?.id ?? '';
    setActiveProjectId(firstProj);
    setActiveChannelId(sandbox.channelsByProject[firstProj]?.[0]?.id ?? '');
  }

  function handleResetSandbox() {
    const fresh = resetSandboxState();
    setSandbox(fresh);
    const firstProj = fresh.projects[0]?.id ?? '';
    setActiveProjectId(firstProj);
    setActiveChannelId(fresh.channelsByProject[firstProj]?.[0]?.id ?? '');
    setActiveThreadId(null);
  }

  async function handleCreateProject(title: string, description: string) {
    if (mode === 'cloud' && cloudUser) {
      const newId = await cloudCreateProject(cloudUser, title, description);
      setActiveProjectId(newId);
      setActiveThreadId(null);
      return;
    }
    const { next, projectId } = sandboxCreateProject(sandbox, title, description);
    setSandbox(next);
    setActiveProjectId(projectId);
    setActiveChannelId(next.channelsByProject[projectId]?.[0]?.id ?? '');
    setActiveThreadId(null);
  }

  async function handleJoinProject(code: string) {
    if (mode === 'cloud' && cloudUser) {
      const { projectId } = await cloudJoinProjectByCode(cloudUser, code);
      setActiveProjectId(projectId);
      setActiveThreadId(null);
    }
  }

  async function handleCreateChannel(name: string, topic: string) {
    if (!resolvedProjectId) {
      throw new Error('Create or select a project before adding a channel.');
    }
    if (mode === 'cloud' && cloudUser) {
      const chId = await cloudCreateChannel(cloudUser, resolvedProjectId, name, topic);
      setActiveChannelId(chId);
      setActiveTab('chat');
      return;
    }
    const { next, channelId } = sandboxCreateChannel(sandbox, resolvedProjectId, name, topic);
    setSandbox(next);
    setActiveChannelId(channelId);
    setActiveTab('chat');
  }

  return (
    <div className="h-screen w-full flex overflow-hidden bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <Sidebar
        isOpenMobile={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        mode={mode}
        currentUser={currentUser}
        projects={projects}
        activeProjectId={resolvedProjectId}
        channels={channels}
        activeChannelId={activeChannel?.id ?? ''}
        members={members}
        onSelectProject={handleSelectProject}
        onSelectChannel={(chId) => {
          setActiveChannelId(chId);
          setActiveTab('chat');
          setActiveThreadId(null);
        }}
        onOpenNewProject={() => {
          setMobileMenuOpen(false);
          setShowNewProject(true);
        }}
        onOpenJoinProject={() => {
          setMobileMenuOpen(false);
          setShowJoinProject(true);
        }}
        onOpenNewChannel={() => {
          setMobileMenuOpen(false);
          setShowNewChannel(true);
        }}
        onSwitchToCloud={() => void handleSignInCloud()}
        onSwitchToSandbox={() => void handleSignOutSandbox()}
        onResetSandbox={handleResetSandbox}
        authLoading={authLoading}
      />

      {/* Main Workspace Viewport */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        {/* Top Bar Contract: Breadcrumb Zone — View Switcher Zone — Primary Action Zone */}
        <header className="h-14 px-4 sm:px-6 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 sm:gap-8 bg-white dark:bg-slate-950 shrink-0">
          {/* Zone 1: Mobile Menu + Breadcrumb */}
          <div className="flex items-center gap-2.5 min-w-0 flex-1 sm:flex-initial">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="md:hidden p-2 -ml-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 min-w-0 text-sm">
              <span className="font-display font-semibold text-slate-900 dark:text-slate-100 truncate">
                {activeProject?.title || 'Select a project'}
              </span>
              {activeChannel && activeTab === 'chat' && (
                <>
                  <span aria-hidden="true" className="hidden sm:inline text-slate-300 dark:text-slate-700">
                    /
                  </span>
                  <span className="hidden sm:inline font-mono text-xs text-slate-600 dark:text-slate-300 truncate">
                    #{activeChannel.name}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Zone 2: Desktop Workspace View Links */}
          <nav
            className="hidden sm:flex items-center gap-6"
            aria-label="Workspace sections"
          >
            {(
              [
                { id: 'chat', label: 'Chat' },
                { id: 'tasks', label: `Tasks (${tasks.filter((t) => t.status !== 'archived').length})` },
                { id: 'decisions', label: `Decisions (${decisions.length})` },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-4 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                    active
                      ? 'border-blue-600 text-slate-900 dark:text-slate-100'
                      : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Theme + Invite CTA */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            {activeProject && (
              <button
                type="button"
                onClick={() => setShowInvite(true)}
                aria-label="Invite Friends"
                className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 text-xs font-medium rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Invite Friends</span>
              </button>
            )}
          </div>
        </header>

        {/* Mobile Secondary Section Switcher */}
        <nav
          className="sm:hidden px-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-5 bg-white dark:bg-slate-950 shrink-0"
          aria-label="Mobile workspace sections"
        >
          {(
            [
              { id: 'chat', label: 'Chat' },
              { id: 'tasks', label: `Tasks (${tasks.filter((t) => t.status !== 'archived').length})` },
              { id: 'decisions', label: `Decisions (${decisions.length})` },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  active
                    ? 'border-blue-600 text-slate-900 dark:text-slate-100'
                    : 'border-transparent text-slate-500 dark:text-slate-400'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        {authBannerError && (
          <div
            role="alert"
            className="px-6 py-2 bg-red-50 dark:bg-red-950/60 border-b border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-center justify-between"
          >
            <span>{authBannerError}</span>
            <button
              type="button"
              onClick={() => setAuthBannerError('')}
              className="underline font-medium"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Channel Topic Strip */}
        {activeTab === 'chat' && activeChannel && activeChannel.topic && (
          <div className="px-4 sm:px-6 py-2 border-b border-slate-100 dark:border-slate-900 text-xs text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-950 truncate shrink-0">
            {activeChannel.topic}
          </div>
        )}

        {/* Active View Content */}
        {!activeProject ? (
          <main className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4">
            <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
              Start your first shared project
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md">
              Create a space for your friend group or enter an 8-character invite code to jump into an existing workspace.
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setShowNewProject(true)}
                className="px-4 py-2 text-sm font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700"
              >
                Create Project
              </button>
              <button
                type="button"
                onClick={() => setShowJoinProject(true)}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Join with Code
              </button>
            </div>
          </main>
        ) : (
          <main className="flex-1 flex min-h-0 min-w-0">
            {activeTab === 'chat' && (
              <>
                <ChatFeed
                  channel={activeChannel}
                  messages={messages}
                  tasks={tasks}
                  currentUserId={currentUser.uid}
                  activeThreadId={activeThreadId}
                  onSendComposer={async (parsed) => {
                    if (!activeChannel) return;
                    if (mode === 'cloud' && cloudUser) {
                      await cloudSendMessage(cloudUser, {
                        projectId: resolvedProjectId,
                        channelId: activeChannel.id,
                        ...parsed,
                      });
                    } else {
                      setSandbox((prev) =>
                        sandboxSendMessage(prev, {
                          projectId: resolvedProjectId,
                          channelId: activeChannel.id,
                          ...parsed,
                        }),
                      );
                    }
                  }}
                  onToggleReaction={(msg, emoji) => {
                    if (mode === 'cloud' && cloudUser) {
                      void cloudToggleReaction(cloudUser, resolvedProjectId, msg, emoji);
                    } else {
                      setSandbox((prev) =>
                        sandboxToggleReaction(prev, resolvedProjectId, msg.id, emoji),
                      );
                    }
                  }}
                  onVotePoll={(msg, idx) => {
                    if (mode === 'cloud' && cloudUser) {
                      void cloudVotePoll(cloudUser, resolvedProjectId, msg, idx);
                    } else {
                      setSandbox((prev) =>
                        sandboxVotePoll(prev, resolvedProjectId, msg.id, idx),
                      );
                    }
                  }}
                  onTogglePin={(msg) => {
                    if (mode === 'cloud') {
                      void cloudTogglePin(resolvedProjectId, msg);
                    } else {
                      setSandbox((prev) => sandboxTogglePin(prev, resolvedProjectId, msg.id));
                    }
                  }}
                  onPromoteToTask={(msg) => {
                    if (mode === 'cloud' && cloudUser) {
                      void cloudPromoteMessageToTask(cloudUser, resolvedProjectId, msg);
                    } else {
                      setSandbox((prev) =>
                        sandboxPromoteMessageToTask(prev, resolvedProjectId, msg),
                      );
                    }
                  }}
                  onPromoteToDecision={(msg) => {
                    if (mode === 'cloud' && cloudUser) {
                      void cloudPromoteMessageToDecision(cloudUser, resolvedProjectId, msg);
                    } else {
                      setSandbox((prev) =>
                        sandboxPromoteMessageToDecision(prev, resolvedProjectId, msg),
                      );
                    }
                  }}
                  onCycleTaskStatus={(taskId, nextStatus) => {
                    if (mode === 'cloud') {
                      void cloudUpdateTaskStatus(resolvedProjectId, taskId, nextStatus);
                    } else {
                      setSandbox((prev) =>
                        sandboxUpdateTaskStatus(prev, resolvedProjectId, taskId, nextStatus),
                      );
                    }
                  }}
                  onOpenThread={(messageId) => setActiveThreadId(messageId)}
                />

                {threadParent && (
                  <ThreadDrawer
                    parentMessage={threadParent}
                    replies={threadReplies}
                    onClose={() => setActiveThreadId(null)}
                    onSendReply={async (parent, body) => {
                      if (mode === 'cloud' && cloudUser) {
                        await cloudSendReply(cloudUser, resolvedProjectId, parent, body);
                      } else {
                        setSandbox((prev) =>
                          sandboxSendReply(prev, resolvedProjectId, parent.id, body),
                        );
                      }
                    }}
                  />
                )}
              </>
            )}

            {activeTab === 'tasks' && (
              <TasksBoard
                tasks={tasks}
                members={members}
                onCreateTask={async (title, priority, assigneeId, assigneeName) => {
                  if (mode === 'cloud' && cloudUser) {
                    await cloudCreateTask(
                      cloudUser,
                      resolvedProjectId,
                      title,
                      priority,
                      assigneeId,
                      assigneeName,
                    );
                  } else {
                    setSandbox((prev) =>
                      sandboxCreateTask(
                        prev,
                        resolvedProjectId,
                        title,
                        priority,
                        assigneeId,
                        assigneeName,
                      ),
                    );
                  }
                }}
                onUpdateStatus={async (taskId, status) => {
                  if (mode === 'cloud') {
                    await cloudUpdateTaskStatus(resolvedProjectId, taskId, status);
                  } else {
                    setSandbox((prev) =>
                      sandboxUpdateTaskStatus(prev, resolvedProjectId, taskId, status),
                    );
                  }
                }}
              />
            )}

            {activeTab === 'decisions' && (
              <DecisionsAndBrief
                decisions={decisions}
                scratchpad={activeProject.scratchpad}
                onUpdateDecisionStatus={async (decId, status: DecisionStatus) => {
                  if (mode === 'cloud') {
                    await cloudUpdateDecisionStatus(resolvedProjectId, decId, status);
                  } else {
                    setSandbox((prev) =>
                      sandboxUpdateDecisionStatus(prev, resolvedProjectId, decId, status),
                    );
                  }
                }}
                onSaveScratchpad={async (text) => {
                  if (mode === 'cloud') {
                    await cloudUpdateScratchpad(resolvedProjectId, text);
                  } else {
                    setSandbox((prev) =>
                      sandboxUpdateScratchpad(prev, resolvedProjectId, text),
                    );
                  }
                }}
              />
            )}
          </main>
        )}
      </div>

      {/* Modals */}
      <NewProjectModal
        open={showNewProject}
        onClose={() => setShowNewProject(false)}
        onCreate={handleCreateProject}
      />
      <NewChannelModal
        open={showNewChannel}
        existingChannelNames={channels.map((c) => c.name)}
        onClose={() => setShowNewChannel(false)}
        onCreate={handleCreateChannel}
      />
      <InviteModal
        open={showInvite}
        project={activeProject}
        mode={mode}
        onClose={() => setShowInvite(false)}
        onSignInForCloud={() => void handleSignInCloud()}
      />
      <JoinProjectModal
        open={showJoinProject}
        initialCode={joinCodeFromUrl}
        mode={mode}
        onClose={() => setShowJoinProject(false)}
        onJoin={handleJoinProject}
        onSignInForCloud={() => void handleSignInCloud()}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceApp />
    </ErrorBoundary>
  );
}
