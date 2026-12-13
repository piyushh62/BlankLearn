import { useMemo, useState } from 'react';
import { GAME_MODE_IDS, STUDY_MODE_IDS, type StudyModeId } from '../modes';
import { noteStore, type Note } from '../notes';
import { dueCount } from '../progress';
import { loadProgress } from '../studyStore';
import type { Quiz } from '../quizzes';
import { quizStore } from '../quizzes';
import type { RecentQuiz } from '../recent';
import { pickDefaultSetId } from '../studyNav';
import { MODES } from './StudySet';
import { StudyChips, StudyItemChooser, StudyModeCards, useItemCards, type StudyItemChoice } from './StudyStrip';

/**
 * Which item the hubs study: the learner's pick while it still exists, else
 * the set being studied now, else the most recently studied set, else the
 * first note or quiz.
 */
export function useStudyChoice(
  sets: readonly RecentQuiz[],
  notes: readonly Note[],
  quizzes: readonly Quiz[],
  openSetId: string | null,
  day: number
): [StudyItemChoice | null, (choice: StudyItemChoice) => void] {
  const [picked, setPicked] = useState<StudyItemChoice | null>(null);
  const exists = (choice: StudyItemChoice | null): boolean =>
    choice !== null &&
    (choice.kind === 'set'
      ? sets.some((set) => set.id === choice.id)
      : choice.kind === 'note'
        ? notes.some((note) => note.id === choice.id)
        : quizzes.some((quiz) => quiz.id === choice.id));
  const fallback = useMemo(() => {
    const setId = pickDefaultSetId(
      sets,
      openSetId,
      (id) => loadProgress(id),
      (id) => dueCount(loadProgress(id), day)
    );
    if (setId) return { kind: 'set', id: setId } as StudyItemChoice;
    if (notes.length) return { kind: 'note', id: notes[0].id } as StudyItemChoice;
    if (quizzes.length) return { kind: 'quiz', id: quizzes[0].id } as StudyItemChoice;
    return null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sets, notes, quizzes, openSetId, day]);
  return [exists(picked) ? picked : fallback, setPicked];
}

type Props = {
  sets: readonly RecentQuiz[];
  openSetId: string | null;
  day: number;
  totalDue: number;
  onOpenSetMode: (setId: string, mode: StudyModeId) => void;
  onOpenNoteMode: (note: Note, mode: StudyModeId) => void;
  onOpenQuizMode: (quiz: Quiz, mode: StudyModeId) => void;
  onGoReview: () => void;
  onGoGames: () => void;
  onTrySample: () => void;
  onGoAsk: () => void;
  onGoHome: () => void;
};

/** The Study hub (#/study): due first, then the five study modes for one item. */
export default function StudyHub(props: Props) {
  const notes = noteStore.useAll();
  const quizzes = quizStore.useAll();
  const [choice, setChoice] = useStudyChoice(props.sets, notes, quizzes, props.openSetId, props.day);
  const cards = useItemCards(choice, props.sets, notes, quizzes);
  const open = (mode: StudyModeId) => {
    if (!choice) return;
    if (choice.kind === 'set') props.onOpenSetMode(choice.id, mode);
    else if (choice.kind === 'note') {
      const note = notes.find((n) => n.id === choice.id);
      if (note) props.onOpenNoteMode(note, mode);
    } else {
      const quiz = quizzes.find((q) => q.id === choice.id);
      if (quiz) props.onOpenQuizMode(quiz, mode);
    }
  };
  const statOf = (mode: StudyModeId): string | null => {
    if (mode !== 'flashcards' || choice?.kind !== 'set') return null;
    const progress = loadProgress(choice.id);
    const known = Object.values(progress.mastery).filter((level) => level === 3).length;
    return progress.cardCount ? `${known} of ${progress.cardCount} known` : null;
  };
  const empty = !props.sets.length && !notes.length && !quizzes.length;
  return (
    <section aria-labelledby="study-heading">
      <div className="page-head-row">
        <h1 className="page-title" id="study-heading">
          Study
        </h1>
      </div>
      <p className="hero-sub">How do you want to study? Pick a set, note or quiz, then a way in.</p>

      <div className="study-due">
        <p className="study-due-text">
          {props.totalDue > 0 ? `${props.totalDue} card${props.totalDue === 1 ? '' : 's'} due for review` : 'Nothing due right now'}
          <span className="meta">
            {props.totalDue > 0 ? 'Spaced review across every set, hardest first.' : 'New and mastered cards come back here when they are due.'}
          </span>
        </p>
        <button type="button" className="btn btn-primary" onClick={props.onGoReview}>
          Review due cards
        </button>
      </div>

      {empty ? (
        <>
          <p className="meta">Nothing to study yet. Make something first, then every way in opens on it.</p>
          <StudyModeCards cards={[]} modes={STUDY_MODE_IDS} onOpen={open} unavailable="Add a set, note or quiz first" label="Study modes" />
          <div className="study-empty-start">
            <button type="button" className="btn btn-primary" onClick={props.onTrySample}>
              Try the sample
            </button>
            <button type="button" className="btn btn-outline" onClick={props.onGoHome}>
              Paste notes
            </button>
            <button type="button" className="btn btn-outline" onClick={props.onGoAsk}>
              Ask AI to make one
            </button>
          </div>
        </>
      ) : (
        <>
          <StudyItemChooser sets={props.sets} notes={notes} quizzes={quizzes} value={choice} onChange={setChoice} />
          <h2 className="study-section-title">Study modes</h2>
          <StudyModeCards cards={cards} modes={STUDY_MODE_IDS} onOpen={open} statOf={statOf} label="Study modes" />
          <h2 className="study-section-title">Or play a game</h2>
          <StudyChips cards={cards} modes={GAME_MODE_IDS} onOpen={open} label="Games" />
        </>
      )}

      <div className="study-link-row">
        <button type="button" className="btn btn-link" onClick={props.onGoGames}>
          All {MODES.filter((mode) => mode.kind === 'game').length} games, with your best scores
        </button>
      </div>
    </section>
  );
}
