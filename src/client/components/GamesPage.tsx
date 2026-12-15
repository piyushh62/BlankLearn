import { useMemo } from 'react';
import { modeShortfall } from '../games';
import { GAME_MODE_IDS, type StudyModeId } from '../modes';
import { noteStore, type Note } from '../notes';
import { loadProgress } from '../studyStore';
import type { Quiz } from '../quizzes';
import { quizStore } from '../quizzes';
import type { RecentQuiz } from '../recent';
import { SAMPLE_MARKDOWN } from '../sample';
import { bestGameLabel } from '../studyNav';
import { MakeYourOwn, sampleFor, useStudyChoice } from './StudyHub';
import ModeTiles from './ModeTiles';
import { StudyItemChooser, useItemCards } from './StudyStrip';

type Props = {
  sets: readonly RecentQuiz[];
  openSetId: string | null;
  day: number;
  onOpenSetMode: (setId: string, mode: StudyModeId) => void;
  onOpenNoteMode: (note: Note, mode: StudyModeId) => void;
  onOpenQuizMode: (quiz: Quiz, mode: StudyModeId) => void;
  onGoStudy: () => void;
  onGoHome: () => void;
  onGoAsk: () => void;
};

/** The Games home (#/games): every game for one item, with the learner's best scores. */
export default function GamesPage(props: Props) {
  const notes = noteStore.useAll();
  const quizzes = quizStore.useAll();
  const [choice, setChoice] = useStudyChoice(props.sets, notes, quizzes, props.openSetId, props.day);
  const sample = sampleFor(props.sets);
  const cards = useItemCards(choice, sample ? [...props.sets, sample] : props.sets, notes, quizzes);
  const sampleId = (sample ?? props.sets.find((set) => set.sourceMarkdown === SAMPLE_MARKDOWN))?.id;
  const locked = cards && choice.id !== sampleId ? GAME_MODE_IDS.filter((mode) => modeShortfall(mode, cards)).length : 0;
  const progresses = useMemo(() => props.sets.map((set) => loadProgress(set.id)), [props.sets]);
  const open = (mode: StudyModeId) => {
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
      {empty && <p className="meta study-sample-note">No cards of your own yet, so every game opens with sample biology cards.</p>}
      <StudyItemChooser sets={props.sets} notes={notes} quizzes={quizzes} sample={sample} value={choice} onChange={setChoice} id="games-item" label="Playing with" />
      {locked > 0 && sampleId && (
        <p className="meta study-locked">
          {locked === GAME_MODE_IDS.length ? 'The games need' : locked === 1 ? 'One game needs' : `${locked} games need`} more cards than this has.{' '}
          <button type="button" className="btn btn-link" onClick={() => setChoice({ kind: 'set', id: sampleId })}>
            Play with sample cards
          </button>
        </p>
      )}
      <ModeTiles
        kind="game"
        onOpen={open}
        stateOf={(mode) => ({ shortfall: cards === null ? 'Loading cards…' : modeShortfall(mode, cards), stat: bestGameLabel(mode, progresses) })}
      />
      {empty && <MakeYourOwn onGoHome={props.onGoHome} onGoAsk={props.onGoAsk} />}
      <div className="study-link-row">
        <button type="button" className="btn btn-link" onClick={props.onGoStudy}>
          Back to studying
        </button>
      </div>
    </section>
  );
}
