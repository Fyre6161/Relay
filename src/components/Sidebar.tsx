import {
  FolderPlus,
  Hash,
  KeyRound,
  LogIn,
  LogOut,
  Plus,
  RotateCcw,
  Users,
  X,
} from 'lucide-react';
import {
  Channel,
  DataMode,
  Project,
  ProjectMember,
  UserIdentity,
} from '../types/workspace';

interface SidebarProps {
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  mode: DataMode;
  currentUser: UserIdentity;
  projects: Project[];
  activeProjectId: string;
  channels: Channel[];
  activeChannelId: string;
  members: ProjectMember[];
  onSelectProject: (projectId: string) => void;
  onSelectChannel: (channelId: string) => void;
  onOpenNewProject: () => void;
  onOpenJoinProject: () => void;
  onOpenNewChannel: () => void;
  onSwitchToCloud: () => void;
  onSwitchToSandbox: () => void;
  onResetSandbox: () => void;
  authLoading: boolean;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'F';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function Sidebar({
  isOpenMobile,
  onCloseMobile,
  mode,
  currentUser,
  projects,
  activeProjectId,
  channels,
  activeChannelId,
  members,
  onSelectProject,
  onSelectChannel,
  onOpenNewProject,
  onOpenJoinProject,
  onOpenNewChannel,
  onSwitchToCloud,
  onSwitchToSandbox,
  onResetSandbox,
  authLoading,
}: SidebarProps) {
  return (
    <>
      {isOpenMobile && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 md:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-[268px] shrink-0 flex flex-col bg-slate-100 dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 transition-transform duration-200 md:static md:translate-x-0 ${
          isOpenMobile ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-label="Workspace navigation"
      >
        {/* Brand Row */}
        <div className="h-14 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
          <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
            Relay
          </span>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="md:hidden p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          {/* Projects Section */}
          <section aria-label="Projects">
            <div className="px-2 mb-2 flex items-center justify-between">
              <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Projects
              </h2>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={onOpenJoinProject}
                  aria-label="Join project by code"
                  title="Join with invite code"
                  className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onOpenNewProject}
                  aria-label="Create new project"
                  title="New project"
                  className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {projects.length === 0 ? (
              <div className="px-2 py-3 text-xs text-slate-500 dark:text-slate-400 space-y-2">
                <p>No projects yet.</p>
                <button
                  type="button"
                  onClick={onOpenNewProject}
                  className="w-full py-2 px-3 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors"
                >
                  Create First Project
                </button>
              </div>
            ) : (
              <ul className="space-y-0.5">
                {projects.map((proj) => {
                  const active = proj.id === activeProjectId;
                  return (
                    <li key={proj.id}>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectProject(proj.id);
                          onCloseMobile();
                        }}
                        className={`w-full text-left px-2.5 py-2 rounded-lg text-sm font-medium transition-colors flex items-center justify-between gap-2 ${
                          active
                            ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs border border-slate-200/80 dark:border-slate-700'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <span className="truncate">{proj.title}</span>
                        <span className="text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500 shrink-0">
                          {proj.memberUids.length}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Channels Section */}
          {activeProjectId && (
            <section aria-label="Channels">
              <div className="px-2 mb-2 flex items-center justify-between">
                <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Channels
                </h2>
                <button
                  type="button"
                  onClick={onOpenNewChannel}
                  aria-label="Create new channel"
                  title="New channel"
                  className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
              <ul className="space-y-0.5">
                {channels.map((ch) => {
                  const active = ch.id === activeChannelId;
                  return (
                    <li key={ch.id}>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectChannel(ch.id);
                          onCloseMobile();
                        }}
                        className={`w-full text-left px-2.5 py-1.5 rounded-lg text-sm transition-colors flex items-center gap-2 ${
                          active
                            ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-medium'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <Hash className="w-3.5 h-3.5 shrink-0 opacity-75" />
                        <span className="truncate">{ch.name}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {/* Collaborators Section */}
          {members.length > 0 && (
            <section aria-label="Collaborators">
              <div className="px-2 mb-2 flex items-center justify-between">
                <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" />
                  <span>Friends ({members.length})</span>
                </h2>
              </div>
              <ul className="space-y-1.5 px-2">
                {members.map((member) => (
                  <li
                    key={member.userId}
                    className="flex items-center justify-between gap-2 text-xs text-slate-700 dark:text-slate-300"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-6 h-6 rounded-md bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-medium text-[11px] flex items-center justify-center shrink-0">
                        {getInitials(member.displayName)}
                      </span>
                      <span className="truncate">{member.displayName}</span>
                    </div>
                    <span className="text-[11px] text-slate-400 dark:text-slate-500 shrink-0">
                      {member.role === 'owner' ? 'Lead' : 'Friend'}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        {/* Account & Sync Footer */}
        <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5 bg-slate-100/80 dark:bg-slate-900">
          <div className="flex items-center gap-2.5">
            {currentUser.photoUrl ? (
              <img
                src={currentUser.photoUrl}
                alt={currentUser.displayName}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-lg object-cover shrink-0 border border-slate-200 dark:border-slate-700"
              />
            ) : (
              <span className="w-8 h-8 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center justify-center shrink-0">
                {getInitials(currentUser.displayName)}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                {currentUser.displayName}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {mode === 'cloud' ? 'Cloud Sync Active' : 'Local Sandbox'}
              </p>
            </div>
          </div>

          {mode === 'sandbox' ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={authLoading}
                onClick={onSwitchToCloud}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{authLoading ? 'Signing in...' : 'Sign in to Sync'}</span>
              </button>
              <button
                type="button"
                onClick={onResetSandbox}
                aria-label="Reset sandbox demo data"
                title="Reset demo data"
                className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onSwitchToSandbox}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign out to Sandbox</span>
            </button>
          )}
        </div>
      </aside>
    </>
  );
}
