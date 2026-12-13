import { describe, expect, it } from 'vitest';
import { generateCloze } from '../../src/core/generate.js';
import { analyzeCandidates } from '../../src/core/analyze.js';

/**
 * D6 (A4-10): a one-sentence note whose subject has no determiner still gets
 * its subject blanked. D7 (A4-5): a block written mostly in a spaceless
 * script explains itself with SPACELESS_SCRIPT instead of a bare
 * NO_USABLE_BLANKS.
 */

const BARE_SUBJECT = 'Chloroplast converts sunlight into chemical energy in plants.';
const SPACELESS_MESSAGE =
  "Blanks need spaces between words, so Chinese, Japanese and Thai text can't be blanked automatically yet.";
const CHINESE =
  '光合作用是植物通过叶绿体将阳光转化为化学能的过程，线粒体负责呼吸作用，细胞产生能量。';

function surfaces(source: string, difficulty = 85): string[] {
  return generateCloze({ sourceMarkdown: source, difficulty }).blanks.map((blank) =>
    source.slice(blank.range.start, blank.range.end),
  );
}

describe('D6: determiner-less capitalised subject', () => {
  it('blanks the single subject word in the repro sentence', () => {
    const result = generateCloze({ sourceMarkdown: BARE_SUBJECT, difficulty: 85 });
    expect(result.blanks.length).toBeGreaterThanOrEqual(1);
    expect(surfaces(BARE_SUBJECT)).toContain('Chloroplast');
    expect(result.clozeMarkdown).toContain('⟦BL000001⟧ converts sunlight');
    expect(result.warnings.map((w) => w.code)).not.toContain('NO_USABLE_BLANKS');
  });

  it('keeps the determiner form behaviour unchanged', () => {
    const source = 'The chloroplast converts sunlight into energy in plant cells.';
    expect(surfaces(source).length).toBeGreaterThanOrEqual(1);
    expect(surfaces(source)).not.toContain('chloroplast converts');
  });

  it('does not promote when the block already has an eligible candidate', () => {
    const source = 'Chloroplast converts sunlight. The mitochondria produce ATP in plant cells.';
    expect(surfaces(source)).not.toContain('Chloroplast');
  });

  it('promotes per block: a bare subject in a candidate-less block still blanks', () => {
    const source =
      'The mitochondria produce ATP in plant cells.\n\nChloroplast converts sunlight into chemical energy in plants.';
    expect(surfaces(source)).toContain('Chloroplast');
  });

  it('never blanks fragments, verb-initial lines, or function-word starts', () => {
    // No sentence terminator: a fragment, not a declarative sentence.
    expect(surfaces('Chloroplast converts sunlight into chemical energy in plants')).not.toContain(
      'Chloroplast',
    );
    // Verb-initial: the word that looks like a subject is the predicate.
    expect(surfaces('Converts sunlight into chemical energy in plants.')).not.toContain('Converts');
    // Pronoun and adjective starts are not subjects to promote.
    expect(surfaces('It converts sunlight into chemical energy in plant cells.')).not.toContain('It');
    expect(
      surfaces('Chemical energy converts sunlight into glucose in cells.'),
    ).not.toContain('Chemical');
    // Generic structural labels keep their ineligibility.
    expect(surfaces('Process converts sunlight into chemical energy in plants.')).not.toContain(
      'Process',
    );
    // Lowercase subject: the rule is for capitalised sentence subjects.
    expect(surfaces('chloroplast converts sunlight into chemical energy in plants.')).not.toEqual([
      'chloroplast',
    ]);
    // Modifier + plural head: the `-s` word after the capital is the subject
    // head, not a predicate, so its modifier half must not be promoted.
    expect(surfaces('Spindle fibers function during mitosis.')).not.toContain('Spindle');
    expect(surfaces('Protein kinases phosphorylate substrates.')).not.toContain('Protein');
    expect(surfaces('Spindle fibers are dynamic.')).not.toContain('Spindle');
  });

  it('takes everyday science verbs, but not a noun head followed by its verb', () => {
    expect(surfaces('Kidney filters blood plasma.')).toContain('Kidney');
    expect(surfaces('Virus infects host cells.')).toContain('Virus');
    // `filters` is the plural head here (`remove` is the verb), so `Coffee` is a modifier.
    expect(surfaces('Coffee filters remove grounds.')).not.toContain('Coffee');
  });

  it('does not blank the modifier of a compound subject whose predicate is off-list', () => {
    // `filters` is noun-or-verb and `clog` is on neither verb list: the head
    // is the compound `Coffee filters`, so `Coffee` is only its modifier.
    expect(surfaces('Coffee filters clog drains very quickly.')).not.toContain('Coffee');
    expect(surfaces('Coffee filters clog drains.')).not.toContain('Coffee');
    expect(surfaces('Coffee filters block pipes very quickly.')).not.toContain('Coffee');
    expect(surfaces('Mud pumps clog drains very quickly.')).not.toContain('Mud');
    expect(surfaces('Paper filters clog drains overnight.')).not.toContain('Paper');
  });

  it('does not take an abbreviation dot for the sentence end', () => {
    // No final terminator: the dots in `e.g.` must not complete the sentence.
    expect(surfaces('Chloroplast converts sunlight e.g. energy in plants')).not.toContain('Chloroplast');
    expect(surfaces('Chloroplast converts sunlight, e.g. energy-rich sugars in leaves')).not.toContain(
      'Chloroplast',
    );
    expect(surfaces("Chloroplast converts sunlight in Dr. Lee's leaf cells")).not.toContain('Chloroplast');
    expect(surfaces('Chloroplast converts sunlight e.g. energy vs. heat in plants')).not.toContain('Chloroplast');
    expect(surfaces('Mitochondria produce energy, i.e. ATP, during respiration')).not.toContain('Mitochondria');
    // With a real final terminator the same shape blanks its subject again.
    expect(surfaces('Chloroplast converts sunlight e.g. energy in plants.')).toContain('Chloroplast');
    expect(surfaces('Chloroplast converts sunlight into vitamin C.')).toContain('Chloroplast');
  });

  it('still starts a new sentence after a single letter or "etc."', () => {
    // The abbreviation rule belongs to the bare-subject check only. Applied to
    // every note, it ran these sentences together and lost both answers.
    const scurvy = surfaces('Scurvy is caused by a lack of vitamin C. Sailors ate citrus fruit to prevent scurvy.');
    expect(scurvy).toContain('vitamin C');
    expect(scurvy).toContain('citrus fruit');
    expect(surfaces('Cells use ATP, NADH, etc. Enzymes lower activation energy.')).toContain('activation energy');
  });

  it('marks the promoted candidate in analyze output', () => {
    const analysis = analyzeCandidates({ sourceMarkdown: BARE_SUBJECT, difficulty: 85 });
    const promoted = analysis.candidates.find((c) => c.surface === 'Chloroplast');
    expect(promoted?.eligible).toBe(true);
    expect(promoted?.reasons).toContain('bare-subject-term');
  });
});

describe('D7: spaceless scripts explain themselves', () => {
  it('warns SPACELESS_SCRIPT with the learner message for the Chinese note', () => {
    const result = generateCloze({ sourceMarkdown: CHINESE, difficulty: 85 });
    expect(result.blanks).toEqual([]);
    const warning = result.warnings.find((w) => w.code === 'SPACELESS_SCRIPT');
    expect(warning).toBeDefined();
    expect(warning?.message).toBe(SPACELESS_MESSAGE);
    // No answer text leaks into the warning.
    expect(warning?.message).not.toContain('叶绿体');
    expect(warning?.message).not.toContain('光合作用');
  });

  it('warns for Japanese and Thai spaceless runs too', () => {
    const japanese = '光合成は植物が葉緑体で太陽光を化学エネルギーに変換する過程です';
    const thai = 'การสังเคราะห์ด้วยแสงเปลี่ยนแสงแดดเป็นพลังงานเคมีในพืช';
    for (const source of [japanese, thai]) {
      const result = generateCloze({ sourceMarkdown: source, difficulty: 85 });
      expect(result.warnings.map((w) => w.code)).toContain('SPACELESS_SCRIPT');
      expect(result.blanks).toEqual([]);
    }
  });

  it('keeps long spaceless runs ineligible as candidates', () => {
    const analysis = analyzeCandidates({ sourceMarkdown: CHINESE, difficulty: 85 });
    expect(analysis.candidates.length).toBeGreaterThan(0);
    expect(analysis.candidates.every((c) => !c.eligible)).toBe(true);
    expect(analysis.warnings.map((w) => w.code)).toContain('SPACELESS_SCRIPT');
  });

  it('does not warn for spaced prose or mostly-Latin blocks', () => {
    const english = generateCloze({
      sourceMarkdown: 'The mitochondria produce ATP in plant cells during respiration.',
      difficulty: 85,
    });
    expect(english.warnings.map((w) => w.code)).not.toContain('SPACELESS_SCRIPT');

    const mixed = generateCloze({
      sourceMarkdown:
        '光合作用是植物通过叶绿体将阳光转化为化学能的过程。Photosynthesis converts sunlight into chemical energy in plant cells every day.',
      difficulty: 85,
    });
    expect(mixed.warnings.map((w) => w.code)).not.toContain('SPACELESS_SCRIPT');
  });

  it('is deterministic: identical input yields identical output', () => {
    const first = generateCloze({ sourceMarkdown: CHINESE, difficulty: 85 });
    const second = generateCloze({ sourceMarkdown: CHINESE, difficulty: 85 });
    expect(second).toEqual(first);
    const bareFirst = generateCloze({ sourceMarkdown: BARE_SUBJECT, difficulty: 85 });
    const bareSecond = generateCloze({ sourceMarkdown: BARE_SUBJECT, difficulty: 85 });
    expect(bareSecond).toEqual(bareFirst);
  });
});
