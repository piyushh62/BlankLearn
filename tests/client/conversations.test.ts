// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { buildFullBackup, parseFullBackup } from '../../src/client/backup';
import { getApiKey, setApiKey } from '../../src/client/ai/keyStore';
import {
  CONVERSATIONS_KEY,
  LEGACY_CHAT_KEY,
  conversationToMarkdown,
  conversationFromCreation,
  loadConversations,
  migrateCreations,
  newConversation,
  parseConversations,
  saveConversations,
  searchConversations,
  type Conversation
} from '../../src/client/ai/conversations';
import { cardsFromReply } from '../../src/client/ai/chat';
import { CREATIONS_KEY, CREATE_KEY, loadCreations, saveCreations, parseCreations } from '../../src/client/ai/create';

const KEY = 'sk-test-never-store-1234567890';

beforeEach(() => {
  localStorage.clear();
  setApiKey('openai', '');
});

function conversation(overrides: Partial<Conversation> = {}): Conversation {
  const now = 1_700_000_000_000;
  return {
    id: 'ctest1',
    title: 'Cells',
    createdAt: now,
    updatedAt: now,
    messages: [{ role: 'user', content: 'What is a cell?', at: now }],
    ...overrides
  };
}

describe('conversation history', () => {
  it('keeps a random set id across a save and reload (#276)', () => {
    const raw = JSON.stringify([conversation({ setId: 'mxjcp000abcde' })]);
    expect(parseConversations(raw, null)[0]?.setId).toBe('mxjcp000abcde');
  });

  it('migrates the v1 thread losslessly and removes v1 only after v2 saves', () => {
    const legacy = [
      { role: 'user', content: 'What is ATP?', at: 10 },
      { role: 'assistant', content: 'Energy currency.\n\n```cards\nATP | energy currency\n```', at: 20, actions: [{ id: 'a', tool: 'get_set', summary: 'Looked up cells', write: false, state: 'done' }] }
    ];
    localStorage.setItem(LEGACY_CHAT_KEY, JSON.stringify(legacy));
    const loaded = loadConversations();
    expect(loaded).toHaveLength(1);
    expect(loaded[0]!.messages).toHaveLength(2);
    expect(loaded[0]!.messages[1]!.content).toContain('```cards');
    expect(loaded[0]!.messages[1]!.actions).toHaveLength(1);
    expect(JSON.parse(localStorage.getItem(CONVERSATIONS_KEY)!)[0].messages).toEqual(loaded[0]!.messages);
    expect(localStorage.getItem(LEGACY_CHAT_KEY)).toBeNull();
  });

  it('keeps v1 when the v2 write is refused, and never silently drops a thread on quota', () => {
    const blocked = {
      data: new Map([[LEGACY_CHAT_KEY, JSON.stringify([{ role: 'user', content: 'Keep me', at: 1 }])]]),
      getItem(key: string) { return this.data.get(key) ?? null; },
      setItem() { throw new Error('quota'); },
      removeItem(key: string) { this.data.delete(key); }
    };
    expect(loadConversations(blocked)).toHaveLength(1);
    expect(blocked.data.get(LEGACY_CHAT_KEY)).toBeTruthy();

    saveConversations([conversation()]);
    const before = localStorage.getItem(CONVERSATIONS_KEY);
    const huge = conversation({ messages: [{ role: 'user', content: 'x'.repeat(1_600_000), at: 1 }] });
    const result = saveConversations([huge]);
    expect(result.ok).toBe(false);
    expect(localStorage.getItem(CONVERSATIONS_KEY)).toBe(before);
  });

  it('creates, renames, searches, reopens and deletes conversations independently', () => {
    const a = newConversation({ id: 'ca', now: 1 });
    const b = newConversation({ id: 'cb', now: 2 });
    const threads = [
      { ...a, title: 'Photosynthesis', messages: [{ role: 'user' as const, content: 'Light reactions', at: 1 }] },
      { ...b, title: 'Cell division', messages: [{ role: 'user' as const, content: 'Mitosis stages', at: 2 }] }
    ];
    expect(saveConversations(threads).ok).toBe(true);
    expect(loadConversations().map((c) => c.id).sort()).toEqual(['ca', 'cb']);
    expect(searchConversations(threads, 'mitosis').map((c) => c.title)).toEqual(['Cell division']);
    expect(searchConversations(threads, 'light reactions').map((c) => c.title)).toEqual(['Photosynthesis']);

    const saved = parseConversations(JSON.stringify([threads[0], { ...threads[1], title: 'Renamed' }]));
    expect(saved.map((c) => c.title)).toEqual(['Renamed', 'Photosynthesis']);
    expect(parseConversations(JSON.stringify([threads[0]]))).toHaveLength(1);
  });

  it('drops malformed action cards instead of carrying them into the chat', () => {
    const raw = JSON.stringify([
      {
        id: 'cbad1',
        title: 'Bad actions',
        createdAt: 1,
        updatedAt: 2,
        messages: [
          { role: 'assistant', content: 'one', at: 3, actions: 'not-an-array' },
          { role: 'assistant', content: 'two', at: 4, actions: [{ bogus: 1 }, { id: 'a1', tool: 'create_set', summary: 'Made a set', write: true, state: 'done' }] }
        ]
      }
    ]);
    const [loaded] = parseConversations(raw);
    expect(loaded?.messages[0]?.actions).toBeUndefined();
    expect(loaded?.messages[1]?.actions).toEqual([
      expect.objectContaining({ id: 'a1', tool: 'create_set', summary: 'Made a set', write: true, state: 'done' })
    ]);
  });

  it('exports Markdown in order with roles and cards fences intact', () => {
    const markdown = conversationToMarkdown(
      conversation({
        title: 'ATP',
        messages: [
          { role: 'user', content: 'Cards for ATP?', at: 1 },
          { role: 'assistant', content: '```cards\nATP | energy currency\n```', at: 2 }
        ]
      }),
      new Date('2026-12-08T00:00:00Z')
    );
    expect(markdown).toContain('# ATP');
    expect(markdown.indexOf('## You')).toBeLessThan(markdown.indexOf('## AI'));
    expect(markdown).toContain('```cards\nATP | energy currency\n```');
  });

  it('backs up v2 conversations without ever including a provider key', () => {
    setApiKey('openai', KEY);
    expect(getApiKey('openai')).toBe(KEY);
    saveConversations([conversation()]);
    const backup = buildFullBackup(new Date('2026-12-08T00:00:00Z'));
    expect(JSON.parse(backup).entries[CONVERSATIONS_KEY]).toContain('What is a cell?');
    expect(backup).not.toContain(KEY);
    expect(JSON.parse(backup).entries).not.toHaveProperty('blanklearn:ai-key');
    expect(parseFullBackup(backup)?.entries).toHaveProperty(CONVERSATIONS_KEY);
  });
});

describe('recent creations', () => {
  it('migrates the one v1 creation into the recent list and keeps its turns', () => {
    const legacy = { kind: 'notes', count: 10, topic: 'Krebs cycle', setId: null, turns: [{ role: 'user', content: 'Make notes' }] };
    localStorage.setItem(CREATE_KEY, JSON.stringify(legacy));
    const loaded = loadCreations();
    expect(loaded).toHaveLength(1);
    expect(loaded[0]!.state.kind).toBe('notes');
    expect(loaded[0]!.state.turns).toEqual([{ role: 'user', content: 'Make notes' }]);
    expect(localStorage.getItem(CREATE_KEY)).toBeNull();
    expect(JSON.parse(localStorage.getItem(CREATIONS_KEY)!)[0].state.topic).toBe('Krebs cycle');
  });

  it('keeps several creations and refuses an oversized save without touching the last good one', () => {
    const one = { id: 'k1', title: 'One', createdAt: 1, updatedAt: 1, state: { kind: 'flashcards' as const, count: 20, topic: 'a', setId: null, turns: [] } };
    const two = { ...one, id: 'k2', title: 'Two', updatedAt: 2, state: { ...one.state, topic: 'b' } };
    expect(saveCreations([one, two]).ok).toBe(true);
    expect(loadCreations().map((c) => c.title)).toEqual(['Two', 'One']);
    expect(parseCreations(JSON.stringify([two, one])).map((c) => c.id)).toEqual(['k2', 'k1']);

    const before = localStorage.getItem(CREATIONS_KEY);
    const huge = { ...one, id: 'k3', state: { ...one.state, topic: 'x'.repeat(1_000_000) } };
    expect(saveCreations([huge]).ok).toBe(false);
    expect(localStorage.getItem(CREATIONS_KEY)).toBe(before);
  });

  it('includes v2 creations in full backups', () => {
    const one = { id: 'k1', title: 'One', createdAt: 1, updatedAt: 1, state: { kind: 'flashcards' as const, count: 20, topic: 'a', setId: null, turns: [] } };
    saveCreations([one]);
    expect(JSON.parse(buildFullBackup()).entries[CREATIONS_KEY]).toContain('One');
  });
});

describe('saved creations migrate into Ask AI chats', () => {
  const creation = (turns: Array<{ role: 'user' | 'assistant'; content: string }>, over: object = {}) => ({
    id: 'k9',
    title: 'Cells',
    createdAt: 1_700_000_000_000,
    updatedAt: 1_700_000_005_000,
    state: { kind: 'complete' as const, count: 20, topic: 'cells', setId: null, turns },
    ...over
  });

  it('keeps the turns, with saveable cards blocks intact', () => {
    const chat = conversationFromCreation(
      creation([
        { role: 'user', content: 'Make notes and cards about cells' },
        { role: 'assistant', content: '# Cells\n\n```cards\nMitochondria | makes ATP\n```' }
      ])
    );
    expect(chat.title).toBe('Made with AI: Cells');
    expect(chat.id).toMatch(/^made-/);
    expect(chat.messages.map((m) => m.role)).toEqual(['user', 'assistant']);
    expect(chat.messages[1]!.content).toContain('```cards\nMitochondria | makes ATP');
    expect(chat.updatedAt).toBeGreaterThanOrEqual(chat.messages[1]!.at);
  });

  it('lays a structured JSON reply out with cards, quiz and transcript readable', () => {
    const reply = JSON.stringify({
      transcript: 'Spoken words.',
      notes: '# Cells',
      cards: [{ term: 'ATP', definition: 'energy' }],
      quiz: { title: 'Cells', questions: [{ prompt: 'Makes ATP?', choices: ['Mitochondria', 'Nucleus'], answer: 0, why: 'It makes ATP.' }] },
      tricks: 'ATP: A Tiny Powerhouse'
    });
    const chat = conversationFromCreation(creation([{ role: 'assistant', content: reply }]));
    const text = chat.messages[0]!.content;
    expect(text).toContain('Spoken words.');
    expect(text).toContain('# Cells');
    expect(text).toContain('```cards\nATP | energy');
    expect(text).toContain('```quiz');
    expect(text).toContain('A Tiny Powerhouse');
    expect(text).not.toContain('"transcript"');
  });

  it('keeps migrated cards whole when a definition spans lines or a term holds a pipe', () => {
    const reply = JSON.stringify({
      cards: [
        { term: 'Absolute value |x|', definition: 'distance from zero\non the number line' },
        { term: 'A | B', definition: 'either one' },
        'Plain line\nsplit'
      ]
    });
    const chat = conversationFromCreation(creation([{ role: 'assistant', content: reply }]));
    expect(cardsFromReply(chat.messages[0]!.content)).toEqual([
      { term: 'Absolute value \u2223x\u2223', definition: 'distance from zero on the number line' },
      { term: 'A \u2223 B', definition: 'either one' }
    ]);
  });

  it('migrates once: a second run adds nothing and the chats survive a save round trip', () => {
    const existing = [conversation()];
    const creations = [creation([{ role: 'user', content: 'hi' }])];
    const once = migrateCreations(existing, creations);
    expect(once).toHaveLength(2);
    const twice = migrateCreations(once, creations);
    expect(twice).toHaveLength(2);
    expect(saveConversations(twice).ok).toBe(true);
    expect(loadConversations().some((c) => c.id === once.find((c) => c.title.startsWith('Made with AI'))!.id)).toBe(true);
    // Empty input is a no-op in content.
    expect(migrateCreations(existing, [])).toEqual(existing);
  });
});
