import { describe, expect, it } from 'vitest';
import { createAnswerVisibility, type AnswerLeakEntry } from '../../src/core/leaks.js';
import { buildRangeIndex } from '../../src/core/ranges.js';

/**
 * `keyLeaked` must agree with `leakedKeys` for the checked key: refill
 * relies on it to skip candidates whose answer stays visible.
 */
function entry(source: string, key: string, surface: string, occurrence = 0): AnswerLeakEntry {
  let from = 0;
  let start = -1;
  for (let i = 0; i <= occurrence; i += 1) {
    start = source.toLowerCase().indexOf(surface.toLowerCase(), from);
    if (start < 0) throw new Error(`missing ${surface}`);
    from = start + surface.length;
  }
  return { key, surface: source.slice(start, start + surface.length), range: { start, end: start + surface.length } };
}

function expectAgreement(source: string, finalEntries: AnswerLeakEntry[], candidate: AnswerLeakEntry, ignored: { start: number; end: number }[] = []) {
  const visibility = createAnswerVisibility(source, ignored);
  const expected = visibility.leakedKeys([...finalEntries, candidate]).has(candidate.key);
  const cover = buildRangeIndex(finalEntries.map((e) => e.range));
  const surfaces = [
    ...finalEntries.filter((e) => e.key === candidate.key).map((e) => e.surface),
    candidate.surface,
  ];
  expect(visibility.keyLeaked(candidate.key, surfaces, cover, candidate.range)).toBe(expected);
}

describe('keyLeaked agrees with leakedKeys', () => {
  it('accepts when every occurrence is blanked across the final set', () => {
    const source = 'cell grows and cell divides';
    expectAgreement(source, [entry(source, 'cell', 'cell', 1)], entry(source, 'cell', 'cell', 0));
  });

  it('rejects when another occurrence stays visible', () => {
    const source = 'Entropy rises. Entropy is a state function. Entropy matters.';
    expectAgreement(source, [entry(source, 'entropy', 'Entropy', 1)], entry(source, 'entropy', 'Entropy', 0));
  });

  it('covers an occurrence bridged by the candidate and a touching final range', () => {
    // Source words: "alpha beta" at 0, candidate "beta" joins final "alpha"
    // so the merged cover hides the first "alpha beta" phrase occurrence
    // only when both sides are blanked; here the phrase starts visible.
    const source = 'alpha beta gamma. alpha beta delta.';
    const alpha = entry(source, 'alpha', 'alpha', 0);
    const beta = entry(source, 'beta', 'beta', 0);
    // "alpha" occurs again at the second sentence: still visible either way.
    expectAgreement(source, [alpha], beta);
    const alpha2 = entry(source, 'alpha', 'alpha', 1);
    const beta2 = entry(source, 'beta', 'beta', 1);
    // Covering occurrences 0 and 1 of both words hides every occurrence.
    expectAgreement(source, [alpha, alpha2, beta], beta2);
  });

  it('checks every surface of the same key in the final set', () => {
    const source = 'Buffer the solution. A buffer resists change. Buffering capacity varies.';
    const lower = entry(source, 'buffer', 'buffer', 0);
    const upper = entry(source, 'buffer', 'Buffer', 0);
    expectAgreement(source, [upper], lower);
    expectAgreement(source, [upper, lower], entry(source, 'buffer', 'Buffering', 0));
  });

  it('honours ignored ranges the same way', () => {
    const source = 'cell grows and cell divides';
    const first = entry(source, 'cell', 'cell', 0);
    const second = entry(source, 'cell', 'cell', 1);
    expectAgreement(source, [first], second, [second.range]);
    expectAgreement(source, [], first, [second.range]);
  });

  it('ignores other keys when deciding the checked key', () => {
    const source = 'entropy and cell. entropy and cell.';
    const cell1 = entry(source, 'cell', 'cell', 0);
    const cell2 = entry(source, 'cell', 'cell', 1);
    const entropy1 = entry(source, 'entropy', 'entropy', 0);
    expectAgreement(source, [entropy1, cell1], cell2);
    expectAgreement(source, [entropy1], cell2);
  });
});
