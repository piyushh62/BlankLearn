// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import SetPage from '../../src/client/components/SetPage';
import { generateCloze } from '../../src/core/generate';
import { makeGenerateResponse } from './fixtures';

/**
 * D7 learner message: a SPACELESS_SCRIPT warning from the core (fed through
 * the real generator, so the test holds whether the words live in the core
 * message or in a client-side code mapping) shows the plain-language
 * sentence on the set's blanks page. Only the first sentence is pinned;
 * a trailing sentence about selecting words may follow.
 */

const ZH =
  '光合作用是植物通过叶绿体将阳光转化为化学能的过程，线粒体负责呼吸作用，细胞产生能量。';
const FIRST_SENTENCE =
  /Blanks need spaces between words, so Chinese, Japanese and Thai text can.t be blanked automatically yet\./;

function renderBlanksPage(exercise: ComponentProps<typeof SetPage>['exercise']) {
  const props = {
    mode: 'blanks',
    quizTitle: 'Spaceless notes',
    modeLabel: 'Fill in blanks',
    study: {
      setId: 'set-spaceless',
      cards: [],
      progress: { mastery: {}, testBest: null },
    },
    exercise,
    generationInput: { sourceMarkdown: ZH, difficulty: 85 },
    blanks: [],
    answers: {},
    gradeByBlankId: new Map(),
    grade: null,
    retryIds: [],
    answeredCount: 0,
    isGenerating: false,
    isGrading: false,
    editingSource: false,
    setEditingSource: () => {},
    source: ZH,
    setSource: () => {},
    words: 1,
    feedbackEdited: false,
    notice: null,
    setNotice: () => {},
    regenerateOpenSet: async () => true,
    openSaved: undefined,
    openExam: undefined,
    changeOpenExam: () => {},
    moveSets: () => {},
    hasAi: false,
    askAi: () => {},
    openCreate: () => {},
    openSetId: null,
    ai: {},
    openMode: () => {},
    openReview: () => {},
    editingBlanks: false,
    setEditingBlanks: () => {},
    blankText: '',
    setBlankText: () => {},
    blankMessage: null,
    setBlankMessage: () => {},
    blankUndo: [],
    blankPhrase: () => {},
    applyOverrides: async () => {},
    changeLevel: async () => {},
    handleGrade: async () => {},
    handleRetryIncorrect: () => {},
    handleRetryAll: () => {},
    handleCopyAnki: async () => {},
    handleDownloadAnki: () => {},
    exportStatus: null,
    scoreRef: { current: null },
    handleAnswerChange: () => {},
    handleEnterNext: () => {},
  } as unknown as ComponentProps<typeof SetPage>;
  return render(<SetPage {...props} />);
}

afterEach(cleanup);

describe('D7 SPACELESS_SCRIPT learner message', () => {
  it('shows the plain-language sentence for the Chinese note', () => {
    const generated = generateCloze({ sourceMarkdown: ZH, difficulty: 85 });
    const warning = generated.warnings.find(
      (entry) => (entry.code as string) === 'SPACELESS_SCRIPT',
    );
    expect(warning, 'core should emit SPACELESS_SCRIPT for the Chinese note').toBeDefined();

    renderBlanksPage(generated);
    const warnings = screen.getByLabelText('Generation warnings');
    expect(warnings.textContent).toMatch(FIRST_SENTENCE);
  });

  it('shows no spaceless sentence when there is no such warning', () => {
    renderBlanksPage(
      makeGenerateResponse({
        blanks: [],
        clozeMarkdown: ZH,
        warnings: [],
        stats: { wordCount: 1, candidateCount: 0, selectedCount: 0, protectedSpanCount: 0 },
      }),
    );
    expect(screen.queryByLabelText('Generation warnings')).toBeNull();
  });
});
