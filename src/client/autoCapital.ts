import { LEAD, fencedLines } from './noteMarks';

/** A plain lowercase word, inside any opening and closing marks. Mixed case (pH, mRNA), code and links do not match. */
const WORD = /^([*_~"“'‘([¿¡]*)(\p{Ll}[\p{Ll}'’-]*)([*_~"”'’),.:;!?]*)$/u;
/** Scripts with sentence capitals; others (Georgian) have uppercase forms that are not used this way. */
const CASED = /^[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}]$/u;
const SENTENCE_END = /(\S*[.!?])[*_~"”'’)\]]*$/;
const SHORT_FORM = /^(?:approx|ca|cf|dr|eq|esp|etc|fig|figs|incl|jr|mr|mrs|ms|no|pp|prof|sr|st|vol|vs)\.$/i;

const odd = (text: string, mark: RegExp): boolean => (text.match(mark)?.length ?? 0) % 2 === 1;

/**
 * Where a capital belongs, given that a space or line break was just typed
 * before `caret`: the first letter of the word it ended, when that word starts
 * a line, list item, heading or sentence. -1 when nothing should change, which
 * is always the case in code and maths.
 */
export function capitalAt(text: string, caret: number): number {
  const end = caret - 1;
  if (end < 1 || !/\s/.test(text[end])) return -1;
  const lineStart = text.lastIndexOf('\n', end - 1) + 1;
  const line = text.slice(lineStart, end);

  let lead = 0;
  for (let mark = LEAD.exec(line); mark; mark = LEAD.exec(line.slice(lead))) lead += mark[0].length;
  if (lead === 0 && /^(?: {4}|\t)/.test(line)) return -1;

  const wordStart = line.search(/\S+$/);
  if (wordStart < lead) return -1;
  const match = WORD.exec(line.slice(wordStart));
  if (!match) return -1;
  const [, open, word, close] = match;
  // A lone letter is usually a symbol or a label (x = 2, b. second), except "a" and "i".
  if (word.length === 1 && (close || !/[ai]/.test(word))) return -1;
  if (!CASED.test(word[0]) || word[0].toUpperCase().length !== 1) return -1;

  const before = line.slice(lead, wordStart).trimEnd();
  if (before) {
    const last = SENTENCE_END.exec(before)?.[1];
    if (!last || SHORT_FORM.test(last) || /\.\S*\.$/.test(last) || /^\W*\p{L}\.$/u.test(last)) return -1;
  }
  if (odd(before, /`/g) || odd(before, /\$/g)) return -1;

  const above = text.slice(0, lineStart + line.length).split('\n');
  const fenced = fencedLines(above);
  if (fenced[above.length - 1]) return -1;
  if (odd(above.slice(0, -1).filter((_, i) => !fenced[i]).join('\n'), /\$\$/g)) return -1;

  return lineStart + wordStart + open.length;
}
