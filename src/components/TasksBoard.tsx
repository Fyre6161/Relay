import React, { useMemo, useState } from 'react';
import { Archive, CheckCircle2, Circle, Clock, Plus } from 'lucide-react';
import {
  ProjectMember,
  TaskItem,
  TaskPriority,
  TaskStatus,
} from '../types/workspace';
import { computeTaskStats } from '../utils/chatCommands';

interface TasksBoardProps {
  tasks: TaskItem[];
  members: ProjectMember[];
  onCreateTask: (
    title: string,
    priority: TaskPriority,
    assigneeId: string,
    assigneeName: string,
  ) => Promise<void> | void;
  onUpdateStatus: (taskId: string, status: TaskStatus) => Promise<void> | void;
}

const COLUMNS: { status: TaskStatus; label: string }[] = [
  { status: 'todo', label: 'To Do' },
  { status: 'in_progress', label: 'In Progress' },
  { status: 'done', label: 'Done' },
];

export function TasksBoard({
  tasks,
  members,
  onCreateTask,
  onUpdateStatus,
}: TasksBoardProps) {
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [assigneeId, setAssigneeId] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const stats = useMemo(() => computeTaskStats(tasks), [tasks]);

  async function handleAddTask(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    const trimmed = title.trim();
    if (!trimmed) {
      setError('Enter a task title.');
      return;
    }
    setError('');
    setSaving(true);
    try {
      const member = members.find((m) => m.userId === assigneeId);
      await onCreateTask(
        trimmed,
        priority,
        member ? member.userId : '',
        member ? member.displayName : 'Unassigned',
      );
      setTitle('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create task.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-5 bg-white dark:bg-slate-950">
      {/* Top KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60">
          <p className="text-xs text-slate-500 dark:text-slate-400">To Do</p>
          <p className="mt-1 text-xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {stats.todo}
          </p>
        </div>
        <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60">
          <p className="text-xs text-slate-500 dark:text-slate-400">In Progress</p>
          <p className="mt-1 text-xl font-semibold font-mono tabular-nums text-amber-600 dark:text-amber-400">
            {stats.inProgress}
          </p>
        </div>
        <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60">
          <p className="text-xs text-slate-500 dark:text-slate-400">Completed</p>
          <p className="mt-1 text-xl font-semibold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
            {stats.done}
          </p>
        </div>
        <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60">
          <p className="text-xs text-slate-500 dark:text-slate-400">Completion</p>
          <p className="mt-1 text-xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {stats.completionRate}%
          </p>
        </div>
      </div>

      {/* Add Task Form */}
      <form
        onSubmit={handleAddTask}
        className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 space-y-2"
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex-1 min-w-[200px]">
            <label htmlFor="new-task-title" className="sr-only">
              New task title
            </label>
            <input
              id="new-task-title"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError('');
              }}
              placeholder="Add a project task..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </div>

          <div>
            <label htmlFor="new-task-priority" className="sr-only">
              Task priority
            </label>
            <select
              id="new-task-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            >
              <option value="low">Low priority</option>
              <option value="medium">Medium priority</option>
              <option value="high">High priority</option>
            </select>
          </div>

          <div>
            <label htmlFor="new-task-assignee" className="sr-only">
              Task assignee
            </label>
            <select
              id="new-task-assignee"
              value={assigneeId}
              onChange={(e) => setAssigneeId(e.target.value)}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            >
              <option value="">Unassigned</option>
              {members.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.displayName}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Task</span>
          </button>
        </div>
        {error && (
          <p role="alert" className="text-xs text-red-600 dark:text-red-400">
            {error}
          </p>
        )}
      </form>

      {/* 3-Column Board */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4" data-testid="tasks-kanban-board">
        {COLUMNS.map((col) => {
          const colTasks = tasks.filter((t) => t.status === col.status);
          return (
            <section
              key={col.status}
              aria-label={col.label}
              className="rounded-xl bg-slate-100/70 dark:bg-slate-900/50 p-3.5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  {col.status === 'todo' && <Circle className="w-3.5 h-3.5 text-slate-400" />}
                  {col.status === 'in_progress' && (
                    <Clock className="w-3.5 h-3.5 text-amber-500" />
                  )}
                  {col.status === 'done' && (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                  )}
                  <span>{col.label}</span>
                </h3>
                <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {colTasks.length}
                </span>
              </div>

              {colTasks.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400 dark:text-slate-500">
                  No tasks in {col.label}
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {colTasks.map((task) => (
                    <li
                      key={task.id}
                      className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 space-y-2.5"
                    >
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 leading-snug">
                        {task.title}
                      </p>

                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span>{task.assigneeName || 'Unassigned'}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            task.priority === 'high'
                              ? 'text-red-600 dark:text-red-400 font-medium'
                              : task.priority === 'medium'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-slate-500 dark:text-slate-400'
                          }
                        >
                          {task.priority}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100 dark:border-slate-800/70">
                        {task.status !== 'todo' && (
                          <button
                            type="button"
                            onClick={() => onUpdateStatus(task.id, 'todo')}
                            className="px-2 py-1 text-[11px] font-medium rounded border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900 whitespace-nowrap"
                          >
                            Move to To Do
                          </button>
                        )}
                        {task.status !== 'in_progress' && (
                          <button
                            type="button"
                            onClick={() => onUpdateStatus(task.id, 'in_progress')}
                            className="px-2 py-1 text-[11px] font-medium rounded border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900 whitespace-nowrap"
                          >
                            Start
                          </button>
                        )}
                        {task.status !== 'done' && (
                          <button
                            type="button"
                            onClick={() => onUpdateStatus(task.id, 'done')}
                            className="px-2 py-1 text-[11px] font-medium rounded border border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 whitespace-nowrap"
                          >
                            Complete
                          </button>
                        )}
                        {task.status === 'done' && (
                          <button
                            type="button"
                            onClick={() => onUpdateStatus(task.id, 'archived')}
                            aria-label={`Archive task ${task.title}`}
                            className="ml-auto inline-flex items-center gap-1 px-2 py-1 text-[11px] text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 whitespace-nowrap"
                          >
                            <Archive className="w-3 h-3" />
                            <span>Archive</span>
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
