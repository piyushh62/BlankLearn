import { describe, expect, it } from 'vitest';
import { analyzeCandidates } from '../../src/core/analyze.js';
import { generateCloze } from '../../src/core/generate.js';
import type { GenerateResponse } from '../../src/core/types.js';

/**
 * Follow-ups D6/D7 (decided behaviour, pinned before the fix lands).
 *
 * D6: a one-sentence note whose subject has no determiner still gets a
 * blank. D7: mostly Han/Hiragana/Katakana/Thai prose yields no blank and
 * says why with a SPACELESS_SCRIPT warning that carries no answer text.
 * The regression fixtures below snapshot base (`4cb3359`) blank answers
 * as literals: notes that already have candidates must not change.
 */

const D6_TARGET = 'Chloroplast converts sunlight into chemical energy in plants.';

const D6_SIBLINGS: Array<{ source: string; subject: string; verb: string }> = [
  { source: 'Cytoskeleton supports cell shape.', subject: 'Cytoskeleton', verb: 'supports' },
  { source: 'Virus infects host cells.', subject: 'Virus', verb: 'infects' },
  { source: 'Fungus decomposes dead organisms.', subject: 'Fungus', verb: 'decomposes' },
  { source: 'Cartilage cushions joint surfaces.', subject: 'Cartilage', verb: 'cushions' },
  { source: 'Kidney filters blood plasma.', subject: 'Kidney', verb: 'filters' },
  { source: 'Skull protects vital brain tissue.', subject: 'Skull', verb: 'protects' },
];

const D7_ZH =
  '光合作用是植物通过叶绿体将阳光转化为化学能的过程，线粒体负责呼吸作用，细胞产生能量。';
const D7_JA = '光合成は葉緑体で行われ、ミトコンドリアは呼吸を担当します。';
const D7_TH = 'การสังเคราะห์แสงเกิดขึ้นในคลอโรพลาสต์และไมโทคอนเดรียทำหน้าที่หายใจ';
const D7_MOSTLY_ENGLISH =
  'Photosynthesis is the process plants use to convert sunlight. 光合作用 happens in chloroplasts.';

const SPACELESS_SCRIPT_RE =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/u;

function generate(sourceMarkdown: string, difficulty = 85): {
  response: GenerateResponse;
  answers: string[];
  answerWords: string[];
  codes: string[];
} {
  const response = generateCloze({ sourceMarkdown, difficulty });
  const answers = response.blanks.map((blank) =>
    sourceMarkdown.slice(blank.range.start, blank.range.end),
  );
  return {
    response,
    answers,
    answerWords: answers.flatMap((answer) => answer.toLowerCase().split(/\s+/)),
    codes: response.warnings.map((warning) => warning.code),
  };
}

describe('D6: determiner-less sentence-initial subject gets a blank', () => {
  it('blanks the Chloroplast sentence at difficulty 85 with no NO_USABLE_BLANKS', () => {
    const { response, answers, codes } = generate(D6_TARGET);
    expect(response.blanks.length).toBeGreaterThanOrEqual(1);
    expect(answers.length).toBeGreaterThanOrEqual(1);
    expect(codes).not.toContain('NO_USABLE_BLANKS');
  });

  it('never blanks the verb in the Chloroplast sentence', () => {
    const { answers, answerWords } = generate(D6_TARGET);
    expect(answerWords).not.toContain('converts');
    expect(answers.map((answer) => answer.toLowerCase())).not.toContain('converts');
  });

  it.each(D6_SIBLINGS)(
    'gives a blank to determiner-less subject "$subject"',
    ({ source, verb }) => {
      const { answers, answerWords, codes } = generate(source);
      expect(answers.length).toBeGreaterThanOrEqual(1);
      expect(codes).not.toContain('NO_USABLE_BLANKS');
      expect(answerWords).not.toContain(verb);
    },
  );

  it('proves the sentence-initial subject eligible in analyze', () => {
    const analyzed = analyzeCandidates({ sourceMarkdown: D6_TARGET, difficulty: 85 });
    const subject = analyzed.candidates.find((candidate) => candidate.surface === 'Chloroplast');
    expect(subject).toBeDefined();
    expect(subject?.eligible).toBe(true);
  });

  it('is deterministic for the determiner-less subject sentence', () => {
    const first = generateCloze({ sourceMarkdown: D6_TARGET, difficulty: 85 });
    const second = generateCloze({ sourceMarkdown: D6_TARGET, difficulty: 85 });
    expect(second).toEqual(first);
  });
});

describe('D6 guard rails: function words, verbs and fragments are never blanks', () => {
  it.each([
    {
      source: 'However, chloroplasts absorb light energy in cells.',
      forbidden: 'however',
    },
    {
      source: 'Because sunlight drives photosynthesis in chloroplasts.',
      forbidden: 'because',
    },
    {
      source: 'Because chloroplasts absorb sunlight in leaves.',
      forbidden: 'because',
    },
    {
      source: 'Add the acid slowly.',
      forbidden: 'add',
    },
    {
      source: 'In plants, chloroplasts convert sunlight into energy.',
      forbidden: 'in',
    },
  ])('does not blank "$forbidden" in: $source', ({ source, forbidden }) => {
    const { answers, answerWords } = generate(source);
    expect(answerWords).not.toContain(forbidden);
    expect(answers.map((answer) => answer.toLowerCase())).not.toContain(forbidden);
  });

  it('never blanks the verb of a declarative sentence', () => {
    const { answerWords } = generate('However, chloroplasts absorb light energy in cells.');
    expect(answerWords).not.toContain('absorb');
    expect(answerWords).not.toContain('however');
  });
});

describe('D6 regressions: notes with existing candidates keep base answers', () => {
  // Base answers at difficulty 85, captured from main 4cb3359. Sources are
  // fixtures already used in tests/core (candidates / end-to-end contract).
  it.each([
    {
      source:
        'Photosynthesis converts light energy. Mitochondria produce ATP in aerobic cells.',
      answers: ['Photosynthesis', 'light energy'],
    },
    {
      source: 'The entropy decreases during the process. Glucose stores chemical energy.',
      answers: ['entropy', 'chemical energy'],
    },
    {
      source: 'Fluorescence is defined as the emission of light.',
      answers: ['Fluorescence'],
    },
  ])('keeps base blank answers for: $source', ({ source, answers: expected }) => {
    const { answers } = generate(source);
    expect(answers).toEqual(expected);
  });
});

describe('D7: spaceless scripts explain themselves', () => {
  it.each([
    { label: 'the Chinese note', source: D7_ZH },
    { label: 'the Japanese note', source: D7_JA },
    { label: 'the Thai note', source: D7_TH },
  ])('$label yields no blank and a SPACELESS_SCRIPT warning without answer text', ({
    source,
  }) => {
    const { response, codes } = generate(source);
    expect(response.blanks).toEqual([]);
    expect(codes).toContain('SPACELESS_SCRIPT');
    const warning = response.warnings.find(
      (entry) => (entry.code as string) === 'SPACELESS_SCRIPT',
    );
    expect(warning).toBeDefined();
    // No CJK/Thai answer text may leak through any warning field.
    expect(JSON.stringify(warning)).not.toMatch(SPACELESS_SCRIPT_RE);
    expect(warning?.message).not.toMatch(SPACELESS_SCRIPT_RE);
    for (const entry of response.warnings.filter(
      (w) => (w.code as string) === 'SPACELESS_SCRIPT',
    )) {
      expect(JSON.stringify(entry)).not.toMatch(SPACELESS_SCRIPT_RE);
    }
  });

  it('does not warn SPACELESS_SCRIPT for a mostly-English note with one Chinese word', () => {
    const { answers, codes } = generate(D7_MOSTLY_ENGLISH);
    expect(codes).not.toContain('SPACELESS_SCRIPT');
    expect(answers.length).toBeGreaterThanOrEqual(1);
  });

  it('is deterministic for the Chinese note', () => {
    const first = generateCloze({ sourceMarkdown: D7_ZH, difficulty: 85 });
    const second = generateCloze({ sourceMarkdown: D7_ZH, difficulty: 85 });
    expect(second).toEqual(first);
  });
});
