import { describe, expect, it } from 'vitest';
import { filterCommands, type Command } from '../../src/client/components/CommandPalette';

const run = () => {};
const commands: Command[] = [
  { id: 'go-games', label: 'Games', group: 'Go to', keywords: 'play match memory arcade', run },
  { id: 'go-study', label: 'Study', group: 'Go to', keywords: 'flashcards learn', run },
  { id: 'mode-match', label: 'Play Match', group: 'Study', run },
  { id: 'mode-memory', label: 'Play Memory', group: 'Study', run },
  { id: 'set-memory', label: 'Botany · memory', group: 'Sets', typed: true, run },
];

const ids = (query: string) => filterCommands(commands, query).map((c) => c.id);

describe('command palette ranking', () => {
  it('puts an exact label match first, even when an earlier command matches by keyword', () => {
    expect(ids('Play Memory')[0]).toBe('mode-memory');
    expect(ids('play memory')).toContain('go-games');
  });

  it('puts labels that start with the query before keyword-only matches', () => {
    expect(ids('play m').slice(0, 2)).toEqual(['mode-match', 'mode-memory']);
  });

  it('ranks labels holding every word above keyword matches, keeping given order within a rank', () => {
    expect(ids('memory')).toEqual(['mode-memory', 'set-memory', 'go-games']);
  });

  it('keeps the given order and hides typed commands when nothing is typed', () => {
    expect(ids('')).toEqual(['go-games', 'go-study', 'mode-match', 'mode-memory']);
  });

  it('folds accents and case in the ranking too', () => {
    expect(ids('  GAMES ')[0]).toBe('go-games');
  });
});
