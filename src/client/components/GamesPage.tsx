import { useMemo } from 'react';
import { GAME_MODE_IDS, type StudyModeId } from '../modes';
import { noteStore, type Note } from '../notes';
import { loadProgress } from '../studyStore';
import type { Quiz } from '../quizzes';
import { quizStore } from '../quizzes';
import type { RecentQuiz } from '../recent';
import { bestGameLabel } from '../studyNav';
import { useStudyChoice } from './StudyHub';
import { StudyItemChooser, StudyModeCards, useItemCards } from './StudyStrip';

type Props = {
  sets: readonly RecentQuiz[];
  openSetId: string | null;
  day: number;
  onOpenSetMode: (setId: string, mode: StudyModeId) => void;
  onOpenNoteMode: (note: Note, mode: StudyModeId) => void;
  onOpenQuizMode: (quiz: Quiz, mode: StudyModeId) => void;
  onGoStudy: () => void;
  onTrySample: () => void;
  onGoHome: () => void;
  onGoAsk: () => void;
};

/** The Games home (#/games): every game for one item, with the learner's best scores. */
export default function GamesPage(props: Props) {
  const notes = noteStore.useAll();
  const quizzes = quizStore.useAll();
  const [choice, setChoice] = useStudyChoice(props.sets, notes, quizzes, props.openSetId, props.day);
  const cards = useItemCards(choice, props.sets, notes, quizzes);
  const progresses = useMemo(() => props.sets.map((set) => loadProgress(set.id)), [props.sets]);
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
  const empty = !props.sets.length && !notes.length && !quizzes.length;
  return (
    <section aria-labelledby="games-heading">
      <div className="page-head-row">
        <h1 className="page-title" id="games-heading">
          Games
        </h1>
      </div>
      <p className="hero-sub">Nine ways to drill the same cards, against the clock or at your own pace.</p>
      {empty ? (
        <>
          <p className="meta">Nothing to play yet. Make a set first; every game below opens on it.</p>
          <StudyModeCards cards={[]} modes={GAME_MODE_IDS} onOpen={open} unavailable="Add a set, note or quiz first" label="Games" />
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
          <StudyItemChooser sets={props.sets} notes={notes} quizzes={quizzes} value={choice} onChange={setChoice} id="games-item" />
          <h2 className="study-section-title">Games</h2>
          <StudyModeCards
            cards={cards}
            modes={GAME_MODE_IDS}
            onOpen={open}
            statOf={(mode) => bestGameLabel(mode, progresses)}
            label="Games"
          />
        </>
      )}
      <div className="study-link-row">
        <button type="button" className="btn btn-link" onClick={props.onGoStudy}>
          Back to studying — Study
        </button>
      </div>
    </section>
  );
}
