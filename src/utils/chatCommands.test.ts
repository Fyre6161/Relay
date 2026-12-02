import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computePollSummary,
  computeTaskStats,
  filterMessages,
  generateJoinCode,
  getNextTaskStatus,
  parseComposerInput,
  parseInlineTokens,
  toChannelSlug,
  toggleReactionMap,
} from './chatCommands';
import { Message, TaskItem } from '../types/workspace';

test('parseComposerInput handles /task with optional priority', () => {
  const parsed = parseComposerInput('/task Solder encoder header !high');
  assert.equal(parsed.type, 'task');
  if (parsed.type === 'task') {
    assert.equal(parsed.title, 'Solder encoder header');
    assert.equal(parsed.priority, 'high');
  }
});

test('parseComposerInput handles /decision with em-dash context', () => {
  const parsed = parseComposerInput('/decision Use RP2040 MCU — Dual PIO simplifies MIDI clock');
  assert.equal(parsed.type, 'decision');
  if (parsed.type === 'decision') {
    assert.equal(parsed.summary, 'Use RP2040 MCU');
    assert.equal(parsed.context, 'Dual PIO simplifies MIDI clock');
  }
});

test('parseComposerInput handles /poll and rejects fewer than 2 options', () => {
  const bad = parseComposerInput('/poll Pick colorway | Matte black');
  assert.equal(bad.type, 'error');

  const good = parseComposerInput('/poll Pick colorway | Matte black | Raw aluminum | Cobalt');
  assert.equal(good.type, 'poll');
  if (good.type === 'poll') {
    assert.equal(good.question, 'Pick colorway');
    assert.deepEqual(good.options, ['Matte black', 'Raw aluminum', 'Cobalt']);
  }
});

test('toChannelSlug normalizes channel names safely', () => {
  assert.equal(toChannelSlug('  Hardware Notes!! '), 'hardware-notes');
  assert.equal(toChannelSlug('---'), 'general');
});

test('generateJoinCode produces uppercase alphanumeric codes', () => {
  const code = generateJoinCode(8);
  assert.equal(code.length, 8);
  assert.match(code, /^[A-Z0-9]{8}$/);
});

test('computePollSummary calculates counts and percentages accurately', () => {
  const summary = computePollSummary(['Alpha', 'Beta'], { u1: 0, u2: 0, u3: 1 });
  assert.equal(summary.totalVotes, 3);
  assert.equal(summary.options[0].votes, 2);
  assert.equal(summary.options[0].percentage, 67);
  assert.equal(summary.options[1].votes, 1);
  assert.equal(summary.options[1].percentage, 33);
});

test('toggleReactionMap adds and removes user emoji cleanly', () => {
  const step1 = toggleReactionMap({}, '🚀', 'u1');
  assert.deepEqual(step1, { '🚀': ['u1'] });
  const step2 = toggleReactionMap(step1, '🚀', 'u2');
  assert.deepEqual(step2, { '🚀': ['u1', 'u2'] });
  const step3 = toggleReactionMap(step2, '🚀', 'u1');
  assert.deepEqual(step3, { '🚀': ['u2'] });
  const step4 = toggleReactionMap(step3, '🚀', 'u2');
  assert.deepEqual(step4, {});
});

test('filterMessages filters by channel, kind, pinned, and search query', () => {
  const base: Message = {
    id: 'm1',
    projectId: 'p1',
    channelId: 'c1',
    authorId: 'u1',
    authorName: 'Maya',
    authorPhoto: '',
    kind: 'chat',
    body: 'Check the enclosure CAD file',
    linkedTaskId: '',
    pollQuestion: '',
    pollOptions: [],
    pollVotes: {},
    reactions: {},
    isPinned: false,
    replyCount: 0,
    createdAtMs: 1000,
    updatedAtMs: 1000,
  };
  const messages: Message[] = [
    base,
    { ...base, id: 'm2', kind: 'decision', body: 'Use aluminum faceplate', isPinned: true },
    { ...base, id: 'm3', channelId: 'c2', body: 'Other channel' },
  ];

  assert.equal(filterMessages(messages, 'c1', 'all', '').length, 2);
  assert.equal(filterMessages(messages, 'c1', 'decision', '').length, 1);
  assert.equal(filterMessages(messages, 'c1', 'pinned', '').length, 1);
  assert.equal(filterMessages(messages, 'c1', 'all', 'CAD').length, 1);
});

test('getNextTaskStatus and computeTaskStats track progress', () => {
  assert.equal(getNextTaskStatus('todo'), 'in_progress');
  assert.equal(getNextTaskStatus('in_progress'), 'done');
  assert.equal(getNextTaskStatus('done'), 'todo');

  const tasks: TaskItem[] = [
    {
      id: 't1',
      projectId: 'p1',
      title: 'One',
      status: 'done',
      priority: 'high',
      assigneeId: 'u1',
      assigneeName: 'Maya',
      sourceMessageId: '',
      createdBy: 'u1',
      createdAtMs: 1,
      updatedAtMs: 1,
    },
    {
      id: 't2',
      projectId: 'p1',
      title: 'Two',
      status: 'todo',
      priority: 'medium',
      assigneeId: '',
      assigneeName: '',
      sourceMessageId: '',
      createdBy: 'u1',
      createdAtMs: 2,
      updatedAtMs: 2,
    },
  ];
  const stats = computeTaskStats(tasks);
  assert.equal(stats.done, 1);
  assert.equal(stats.todo, 1);
  assert.equal(stats.completionRate, 50);
});

test('parseInlineTokens splits bold, code, links, and mentions without HTML injection', () => {
  const tokens = parseInlineTokens('Hey @leo check **PCB** in `main.c` at https://example.com');
  assert.equal(tokens.some((t) => t.type === 'mention' && t.value === '@leo'), true);
  assert.equal(tokens.some((t) => t.type === 'bold' && t.value === 'PCB'), true);
  assert.equal(tokens.some((t) => t.type === 'code' && t.value === 'main.c'), true);
  assert.equal(tokens.some((t) => t.type === 'link' && t.href === 'https://example.com'), true);
});
