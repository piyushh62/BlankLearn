import { useMemo, useState } from 'react';
import { deckStore, type Deck } from '../decks';
import type { StudyModeId } from '../modes';
import { notePreview, noteStore, noteTitle, type Note } from '../notes';
import { dueCount, quizDueCount } from '../progress';
import { loadProgress } from '../studyStore';
import type { Quiz } from '../quizzes';
import { quizStore } from '../quizzes';
import { quizToCards } from '../studyNav';
import type { RecentQuiz } from '../recent';
import { LIBRARY_SORTS, readLibrarySort, sortLibrary, type LibrarySort } from '../librarySort';
import EmptyState from './EmptyState';
import NavIcon, { type IconName } from './NavIcon';
import { StudyChips } from './StudyStrip';
import '../styles/study.css';

/**
 * A proper home for one kind of thing (#/notes, #/sets, #/quizzes,
 * #/presentations): the same shape everywhere — title and count, the one
 * New action for the kind, search and sort, then every item with its meta
 * and its quick actions. Library stays the everything-and-folders view.
 */

export type ContentKind = 'note' | 'set' | 'quiz' | 'deck';

const KIND_META: Record<
  ContentKind,
  { title: string; singular: string; plural: string; icon: IconName; color: string; about: string; emptyAction: string }
> = {
  note: {
    title: 'Notes',
    singular: 'note', plural: 'notes',
    icon: 'note',
    color: 'c-amber',
    about: 'Notes are what you write or paste in. Turn any note into a study set whenever you want to learn from it.',
    emptyAction: 'New note'
  },
  set: {
    title: 'Flashcards',
    singular: 'set', plural: 'sets',
    icon: 'flashcards',
    color: 'c-cobalt',
    about: 'A flashcard set is one topic as term-and-definition cards. Study it five ways, or drill it as a game.',
    emptyAction: 'New set'
  },
  quiz: {
    title: 'Quizzes',
    singular: 'quiz', plural: 'quizzes',
    icon: 'test',
    color: 'c-mint',
    about: 'A quiz is multiple-choice questions graded at the end. Any quiz can also become flashcards to study from.',
    emptyAction: 'New quiz'
  },
  deck: {
    title: 'Presentations',
    singular: 'presentation', plural: 'presentations',
    icon: 'slides',
    color: 'c-violet',
    about: 'A presentation is slides you present or edit. Study the slides as flashcards when you want them to stick.',
    emptyAction: 'New presentation'
  }
};

function formatDate(updatedAt: number): string {
  const day = 24 * 60 * 60 * 1000;
  const startOfToday = new Date().setHours(0, 0, 0, 0);
  if (updatedAt >= startOfToday) return 'Today';
  if (updatedAt >= startOfToday - day) return 'Yesterday';
  return new Date(updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

type Props = {
  kind: ContentKind;
  sets: readonly RecentQuiz[];
  day: number;
  onOpenNote: (id: string) => void;
  onOpenSet: (id: string) => void;
  onOpenQuiz: (id: string) => void;
  onOpenDeck: (id: string) => void;
  onOpenDeckMode: (deck: Deck, mode: StudyModeId) => void;
  onOpenSetMode: (setId: string, mode: StudyModeId) => void;
  onOpenNoteMode: (note: Note, mode: StudyModeId) => void;
  onOpenQuizMode: (quiz: Quiz, mode: StudyModeId) => void;
  onNewNote: () => void;
  onNewSet: () => void;
  onImport: () => void;
  onNewDeck: () => void;
  onNewQuiz: () => void;
  onGoAsk: () => void;
  onTrySample: () => void;
};

export default function ContentHome(props: Props) {
  const { kind } = props;
  const meta = KIND_META[kind];
  const notes = noteStore.useAll();
  const quizzes = quizStore.useAll();
  const decks = deckStore.useAll();
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<LibrarySort>(() => readLibrarySort());

  const setMeta = (set: RecentQuiz): string => {
    const progress = loadProgress(set.id);
    const mastered = Object.values(progress.mastery).filter((level) => level === 3).length;
    const due = dueCount(progress, props.day);
    return [
      formatDate(set.updatedAt),
      progress.cardCount === null ? null : `${progress.cardCount} cards`,
      progress.cardCount ? `${mastered} mastered` : null,
      due ? `${due} due` : null,
      progress.testBest === null ? null : `test ${progress.testBest}%`
    ]
      .filter(Boolean)
      .join(' · ');
  };
  const noteMeta = (note: Note): string =>
    [formatDate(note.updatedAt), notePreview(note) || null, note.setId ? 'has a study set' : null].filter(Boolean).join(' · ');
  const quizMeta = (quiz: Quiz): string =>
    [
      `${quiz.questions.length} question${quiz.questions.length === 1 ? '' : 's'}`,
      quiz.best ? `best ${quiz.best.correct}/${quiz.best.total}` : null,
      quizDueCount(quiz, props.day) ? `${quizDueCount(quiz, props.day)} due` : null,
      formatDate(quiz.updatedAt)
    ]
      .filter(Boolean)
      .join(' · ');
  const deckMeta = (deck: Deck): string =>
    [`${deck.slides.length} slide${deck.slides.length === 1 ? '' : 's'}`, formatDate(deck.updatedAt)].filter(Boolean).join(' · ');

  const needle = search.trim().toLowerCase();
  const matches = (title: string) => !needle || title.toLowerCase().includes(needle);
  const bySort = <T extends { title: string; updatedAt: number }>(items: T[]): T[] => {
    if (sort === 'az') return [...items].sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base', numeric: true }));
    return [...items].sort((a, b) => b.updatedAt - a.updatedAt);
  };

  const shownSets = useMemo(
    () => sortLibrary(props.sets.filter((set) => matches(set.title)), sort, props.day),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [props.sets, needle, sort, props.day]
  );
  const shownNotes = useMemo(
    () => bySort(notes.filter((note) => matches(noteTitle(note)))).map((note) => note),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [notes, needle, sort]
  );
  const shownQuizzes = useMemo(
    () => bySort(quizzes.filter((quiz) => matches(quiz.title))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [quizzes, needle, sort]
  );
  const shownDecks = useMemo(
    () => bySort(decks.filter((deck) => matches(deck.title))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [decks, needle, sort]
  );

  const count =
    kind === 'note' ? notes.length : kind === 'set' ? props.sets.length : kind === 'quiz' ? quizzes.length : decks.length;
  const newAction =
    kind === 'note' ? (
      <button type="button" className="btn btn-primary" onClick={props.onNewNote}>
        New note
      </button>
    ) : kind === 'set' ? (
      <>
        <button type="button" className="btn btn-primary" onClick={props.onNewSet}>
          New set
        </button>
        <button type="button" className="btn btn-outline" onClick={props.onImport}>
          Import cards
        </button>
      </>
    ) : kind === 'quiz' ? (
      <>
        <button type="button" className="btn btn-primary" onClick={props.onNewQuiz}>
          New quiz
        </button>
        <button type="button" className="btn btn-outline" onClick={props.onGoAsk}>
          Ask AI to make a quiz
        </button>
      </>
    ) : (
      <button type="button" className="btn btn-primary" onClick={props.onNewDeck}>
        New presentation
      </button>
    );

  const headingId = `content-home-${kind}-heading`;
  return (
    <section className="content-home" aria-labelledby={headingId}>
      <div className="content-home-head">
        <h1 className="page-title" id={headingId}>
          {meta.title}
        </h1>
        <span className="meta">
          {count} {count === 1 ? meta.singular : meta.plural}
        </span>
      </div>
      <p className="hero-sub">{meta.about}</p>
      <div className="content-home-tools">
        {newAction}
        {(count > 3 || needle) && (
          <>
            <label className="sr-only" htmlFor={`content-home-${kind}-search`}>
              Search {meta.plural}
            </label>
            <input
              id={`content-home-${kind}-search`}
              className="text-input"
              type="search"
              value={search}
              placeholder={`Search ${meta.plural}`}
              onChange={(event) => setSearch(event.target.value)}
            />
          </>
        )}
        <label className="sort-pick">
          <span className="meta">Sort</span>
          <select className="model-picker" value={sort} onChange={(event) => setSort(event.target.value as LibrarySort)}>
            {LIBRARY_SORTS.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {count === 0 ? (
        <EmptyState
          icon={meta.icon}
          title={`No ${meta.plural} yet`}
          actions={
            <>
              {newAction}
              {kind === 'set' && (
                <button type="button" className="btn btn-outline" onClick={props.onTrySample}>
                  Try the sample
                </button>
              )}
              {kind !== 'quiz' && (
                <button type="button" className="btn btn-outline" onClick={props.onGoAsk}>
                  Ask AI to make one
                </button>
              )}
            </>
          }
        >
          {meta.about} Ask AI can make one for you too, from a topic you give it.
        </EmptyState>
      ) : needle && count > 0 && (kind === 'note' ? shownNotes : kind === 'set' ? shownSets : kind === 'quiz' ? shownQuizzes : shownDecks).length === 0 ? (
        <p className="meta">
          Nothing matches “{search.trim()}”.{' '}
          <button type="button" className="btn btn-link" onClick={() => setSearch('')}>
            Clear search
          </button>
        </p>
      ) : (
        <ul className="lead-list lib-items" aria-label={meta.title}>
          {kind === 'set' &&
            shownSets.map((set) => (
              <li key={set.id} className="library-row lib-row">
                  <button type="button" className="lead" onClick={() => props.onOpenSet(set.id)}>
                    <span className={`lib-type-icon ${meta.color}`} aria-hidden="true">
                      <NavIcon name={meta.icon} />
                    </span>
                    <span className="lead-title">{set.title}</span>
                    <span className="lead-dots" aria-hidden="true" />
                    <span className="lead-meta">{setMeta(set)}</span>
                    <span className="lead-go" aria-hidden="true">
                      Open
                    </span>
                  </button>
                  <div className="content-item-chips">
                    <StudyChips cards={[]} cardsUnknown onOpen={(mode) => props.onOpenSetMode(set.id, mode)} label={`Study ${set.title}`} />
                  </div>
              </li>
            ))}
          {kind === 'note' &&
            shownNotes.map((note) => (
              <li key={note.id} className="library-row lib-row">
                  <button type="button" className="lead" onClick={() => props.onOpenNote(note.id)}>
                    <span className={`lib-type-icon ${meta.color}`} aria-hidden="true">
                      <NavIcon name={meta.icon} />
                    </span>
                    <span className="lead-title">{noteTitle(note)}</span>
                    <span className="lead-dots" aria-hidden="true" />
                    <span className="lead-meta">{noteMeta(note)}</span>
                    <span className="lead-go" aria-hidden="true">
                      Open
                    </span>
                  </button>
                  <div className="content-item-chips">
                    <StudyChips cards={[]} cardsUnknown onOpen={(mode) => props.onOpenNoteMode(note, mode)} label={`Study ${noteTitle(note)}`} />
                  </div>
              </li>
            ))}
          {kind === 'quiz' &&
            shownQuizzes.map((quiz) => (
              <li key={quiz.id} className="library-row lib-row">
                  <button type="button" className="lead" onClick={() => props.onOpenQuiz(quiz.id)}>
                    <span className={`lib-type-icon ${meta.color}`} aria-hidden="true">
                      <NavIcon name={meta.icon} />
                    </span>
                    <span className="lead-title">{quiz.title}</span>
                    <span className="lead-dots" aria-hidden="true" />
                    <span className="lead-meta">{quizMeta(quiz)}</span>
                    <span className="lead-go" aria-hidden="true">
                      Take quiz
                    </span>
                  </button>
                  <div className="content-item-chips">
                    <StudyChips cards={quizToCards(quiz)} onOpen={(mode) => props.onOpenQuizMode(quiz, mode)} label={`Study ${quiz.title} as flashcards`} />
                  </div>
              </li>
            ))}
          {kind === 'deck' &&
            shownDecks.map((deck) => (
              <li key={deck.id} className="library-row lib-row">
                  <button type="button" className="lead" onClick={() => props.onOpenDeck(deck.id)}>
                    <span className={`lib-type-icon ${meta.color}`} aria-hidden="true">
                      <NavIcon name={meta.icon} />
                    </span>
                    <span className="lead-title">{deck.title}</span>
                    <span className="lead-dots" aria-hidden="true" />
                    <span className="lead-meta">{deckMeta(deck)}</span>
                    <span className="lead-go" aria-hidden="true">
                      Present
                    </span>
                  </button>
                  <div className="content-item-chips">
                    <button type="button" className="btn btn-outline" onClick={() => props.onOpenDeckMode(deck, 'flashcards')}>
                      Study these slides
                    </button>
                  </div>
              </li>
            ))}
        </ul>
      )}
    </section>
  );
}
