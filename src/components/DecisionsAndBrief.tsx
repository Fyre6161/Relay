import React, { useEffect, useState } from 'react';
import { Check, Search } from 'lucide-react';
import { BLUEPRINT_LIMITS, DecisionItem, DecisionStatus } from '../types/workspace';
import { formatShortTime } from '../utils/chatCommands';

interface DecisionsAndBriefProps {
  decisions: DecisionItem[];
  scratchpad: string;
  onUpdateDecisionStatus: (decisionId: string, status: DecisionStatus) => Promise<void> | void;
  onSaveScratchpad: (nextText: string) => Promise<void> | void;
}

export function DecisionsAndBrief({
  decisions,
  scratchpad,
  onUpdateDecisionStatus,
  onSaveScratchpad,
}: DecisionsAndBriefProps) {
  const [query, setQuery] = useState('');
  const [padDraft, setPadDraft] = useState(scratchpad);
  const [savingPad, setSavingPad] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setPadDraft(scratchpad);
  }, [scratchpad]);

  const filtered = decisions.filter((d) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      d.summary.toLowerCase().includes(q) ||
      d.context.toLowerCase().includes(q) ||
      d.authorName.toLowerCase().includes(q)
    );
  });

  async function handleSavePad(e: React.FormEvent) {
    e.preventDefault();
    if (savingPad) return;
    setSavingPad(true);
    try {
      await onSaveScratchpad(padDraft);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2000);
    } finally {
      setSavingPad(false);
    }
  }

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 bg-white dark:bg-slate-950">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Decisions Log */}
        <section className="lg:col-span-7 space-y-4" aria-label="Decisions log">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Decisions Log
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Agreements captured from chat using /decision or message actions.
              </p>
            </div>
            <div className="relative w-full sm:w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <label htmlFor="decision-search" className="sr-only">
                Search decisions
              </label>
              <input
                id="decision-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter decisions..."
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              />
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="p-8 rounded-xl border border-slate-200 dark:border-slate-800 text-center space-y-1.5">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No decisions logged yet
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Send <code className="font-mono">/decision Summary — reasoning</code> in chat to record key project choices.
              </p>
            </div>
          ) : (
            <ul className="space-y-3" data-testid="decisions-list">
              {filtered.map((dec) => {
                const superseded = dec.status === 'superseded';
                return (
                  <li
                    key={dec.id}
                    className={`p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2 ${
                      superseded
                        ? 'bg-slate-50/60 dark:bg-slate-900/30 opacity-75'
                        : 'bg-white dark:bg-slate-950'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p
                        className={`text-sm font-semibold text-slate-900 dark:text-slate-100 ${
                          superseded ? 'line-through' : ''
                        }`}
                      >
                        {dec.summary}
                      </p>
                      <span
                        className={`text-xs font-medium shrink-0 ${
                          superseded
                            ? 'text-slate-500 dark:text-slate-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {superseded ? 'Superseded' : 'Active'}
                      </span>
                    </div>
                    {dec.context && (
                      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {dec.context}
                      </p>
                    )}
                    <div className="pt-2 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800/70">
                      <div className="flex items-center gap-2">
                        <span>Logged by {dec.authorName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {formatShortTime(dec.createdAtMs)}
                        </span>
                      </div>
                      {!superseded && (
                        <button
                          type="button"
                          onClick={() => onUpdateDecisionStatus(dec.id, 'superseded')}
                          className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 underline underline-offset-2"
                        >
                          Mark superseded
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Shared Project Brief / Scratchpad */}
        <section className="lg:col-span-5 space-y-3" aria-label="Shared project brief">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Shared Project Brief
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Living spec, hardware pinouts, links, and weekend goals for everyone.
            </p>
          </div>
          <form
            onSubmit={handleSavePad}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3.5 space-y-3"
          >
            <label htmlFor="project-scratchpad" className="sr-only">
              Shared project brief
            </label>
            <textarea
              id="project-scratchpad"
              rows={12}
              maxLength={BLUEPRINT_LIMITS.scratchpadMax}
              value={padDraft}
              onChange={(e) => setPadDraft(e.target.value)}
              className="w-full resize-y rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-3 text-sm leading-relaxed text-slate-900 dark:text-slate-100 font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {padDraft.length} / {BLUEPRINT_LIMITS.scratchpadMax}
              </span>
              <button
                type="submit"
                disabled={savingPad}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 transition-colors"
              >
                {savedNotice && <Check className="w-3.5 h-3.5" />}
                <span>{savedNotice ? 'Saved' : savingPad ? 'Saving...' : 'Save Brief'}</span>
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
