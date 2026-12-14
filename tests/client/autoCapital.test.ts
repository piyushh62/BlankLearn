import { describe, expect, it } from 'vitest';
import { capitalAt } from '../../src/client/autoCapital';

/** The text after the space or line break at its end was typed. */
const typed = (text: string): string => {
  const at = capitalAt(text, text.length);
  return at === -1 ? text : `${text.slice(0, at)}${text[at].toUpperCase()}${text.slice(at + 1)}`;
};

describe('capitalAt', () => {
  it.each([
    ['light ', 'Light '],
    ['light\n', 'Light\n'],
    ['# light ', '# Light '],
    ['- **glucose**: ', '- **Glucose**: '],
    ['  - nested ', '  - Nested '],
    ['1. first ', '1. First '],
    ['- [ ] revise ', '- [ ] Revise '],
    ['> - quoted ', '> - Quoted '],
    ['One. two ', 'One. Two '],
    ['He said "go!" then ', 'He said "go!" Then '],
    ['Done?\nélan ', 'Done?\nÉlan '],
    ['a ', 'A '],
    ['```\nx\n```\nafter ', '```\nx\n```\nAfter ']
  ])('capitalises %j', (text, expected) => expect(typed(text)).toBe(expected));

  it.each([
    ['mid sentence', 'The cell '],
    ['later words', 'The cell is '],
    ['mixed case', 'pH '],
    ['mixed case', 'mRNA '],
    ['a lone symbol', 'x '],
    ['a label', '- b. '],
    ['an abbreviation', 'Use light, e.g. sun '],
    ['a short form', 'See fig. two '],
    ['an initial', 'Darwin, C. wrote '],
    ['an ellipsis', 'Wait... then '],
    ['a link', 'example.com '],
    ['a code fence', '```\nlet '],
    ['an open code span', 'Run `go. then '],
    ['an indented code block', '    let '],
    ['inline maths', 'So $a. then '],
    ['display maths', '$$\nsin '],
    ['a script without sentence capitals', 'მზე '],
    ['no text', ' ']
  ])('leaves %s alone', (_, text) => expect(typed(text)).toBe(text));

  it('waits for the word to end', () => expect(capitalAt('light', 5)).toBe(-1));
});
