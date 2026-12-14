import { useEffect, useState } from 'react';
import { fetchCards } from '../api';
import { modeShortfall, type ModeCard } from '../games';
import { MODES, MODE_COLOR } from './StudySet';
import type { StudyModeId } from '../modes';
import type { Note } from '../notes';
import { noteMarkdown, noteTitle } from '../notes';
import { loadProgress } from '../studyStore';
import type { Quiz } from '../quizzes';
import type { RecentQuiz } from '../recent';
import { quizToCards } from '../studyNav';
import NavIcon from './NavIcon';
import '../styles/study.css';

/**
 * The shared study affordances used on every item page and both hubs:
 * compact mode chips/cards that stay visible (disabled, with the reason,
 * when an item cannot run a mode yet) instead of hiding modes behind a
 * set page.
 */

export type StudyItemChoice =
  | { kind: 'set'; id: string }
  | { kind: 'note'; id: string }
  | { kind: 'quiz'; id: string };

export const choiceKey = (choice: StudyItemChoice): string => `${choice.kind}:${choice.id}`;

export function parseChoiceKey(key: string): StudyItemChoice | null {
  const [kind, id] = key.split(':');
  if ((kind === 'set' || kind === 'note' || kind === 'quiz') && id) return { kind: kind as 'set' | 'note' | 'quiz', id };
  return null;
}

/**
 * The cards an item would study with, for readiness checks: a set's own
 * cards (with saved edits), a note's cards without making the set yet, or
 * a quiz converted to cards. Null while a set's cards are still loading.
 */
export function useItemCards(
  choice: StudyItemChoice | null,
  sets: readonly RecentQuiz[],
  notes: readonly Note[],
  quizzes: readonly Quiz[]
): ModeCard[] | null {
  const set = choice?.kind === 'set' ? sets.find((s) => s.id === choice.id) ?? null : null;
  const note = choice?.kind === 'note' ? notes.find((n) => n.id === choice.id) ?? null : null;
  const quiz = choice?.kind === 'quiz' ? quizzes.find((q) => q.id === choice.id) ?? null : null;
  const setCards = useSetCards(set);
  const noteCards = useNoteCards(note, sets);
  if (choice?.kind === 'quiz') return quiz ? quizToCards(quiz) : [];
  if (choice?.kind === 'note') return noteCards;
  if (choice?.kind === 'set') return setCards;
  return [];
}

function useSetCards(set: RecentQuiz | null): ModeCard[] | null {
  const [cards, setCards] = useState<ModeCard[] | null>(null);
  const sourceMarkdown = set?.sourceMarkdown ?? null;
  const setId = set?.id ?? null;
  useEffect(() => {
    if (!set || !sourceMarkdown || !setId) {
      setCards([]);
      return;
    }
    let cancelled = false;
    setCards(null);
    fetchCards({ sourceMarkdown, edits: loadProgress(setId).edits })
      .then((result) => {
        if (!cancelled) setCards(result.cards.map((card) => ({ id: card.id, term: card.term, definition: card.definition })));
      })
      .catch(() => {
        if (!cancelled) setCards([]);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setId, sourceMarkdown]);
  return cards;
}

function useNoteCards(note: Note | null, sets: readonly RecentQuiz[]): ModeCard[] | null {
  // The note's set, by its current or pre-#276 id. A link to a set that was
  // since deleted counts as no link: the note's own text decides readiness.
  const linked = note?.setId ? sets.find((s) => s.id === note.setId || s.legacyId === note.setId) ?? null : null;
  const linkedCards = useSetCards(linked);
  const [ownCards, setOwnCards] = useState<ModeCard[] | null>(null);
  const markdown = note ? noteMarkdown(note) : '';
  const noteId = note?.id ?? null;
  useEffect(() => {
    if (!note || linked || !markdown.trim()) {
      setOwnCards([]);
      return;
    }
    let cancelled = false;
    setOwnCards(null);
    fetchCards({ sourceMarkdown: markdown })
      .then((result) => {
        if (!cancelled) setOwnCards(result.cards.map((card) => ({ id: card.id, term: card.term, definition: card.definition })));
      })
      .catch(() => {
        if (!cancelled) setOwnCards([]);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [noteId, markdown, Boolean(linked)]);
  if (!note) return [];
  if (linked) return linkedCards;
  return ownCards;
}

type ChipsProps = {
  /** Cards deciding readiness; null while loading. */
  cards: ModeCard[] | null;
  modes?: readonly StudyModeId[];
  onOpen: (mode: StudyModeId) => void;
  /** Readiness unknown (cards not loaded here): chips stay enabled and the mode screen answers. */
  cardsUnknown?: boolean;
  /** Sideways-scrolling row (the phone Home chips) instead of wrapping. */
  scroll?: boolean;
  label?: string;
};

/** One compact row of mode chips: every mode, in view, never hidden. */
export function StudyChips({ cards, modes, onOpen, cardsUnknown, scroll, label = 'Study' }: ChipsProps) {
  const list = MODES.filter((mode) => !modes || modes.includes(mode.id));
  return (
    <div className={`study-chips${scroll ? ' is-scroll' : ''}`} role="group" aria-label={label}>
      {list.map((mode) => {
        const shortfall = cardsUnknown ? null : cards === null ? 'Loading cards…' : modeShortfall(mode.id, cards);
        const disabled = shortfall !== null;
        return (
          <button
            key={mode.id}
            type="button"
            className={`study-chip ${MODE_COLOR[mode.id]}`}
            disabled={disabled}
            title={shortfall ?? undefined}
            aria-label={shortfall ? `${mode.label}: ${shortfall}` : mode.label}
            onClick={() => onOpen(mode.id)}
          >
            <NavIcon name={mode.id} />
            <span>{mode.label}</span>
            {shortfall && <span className="sr-only"> — {shortfall}</span>}
          </button>
        );
      })}
    </div>
  );
}

type CardsProps = {
  cards: ModeCard[] | null;
  modes?: readonly StudyModeId[];
  onOpen: (mode: StudyModeId) => void;
  /** Extra line per mode (best score, progress), shown under the blurb. */
  statOf?: (mode: StudyModeId) => string | null;
  /** When set (no item to study yet), every card is disabled with this reason. */
  unavailable?: string;
  label?: string;
};

/** Compact mode cards for the hubs: icon, name, one-line blurb, method. */
export function StudyModeCards({ cards, modes, onOpen, statOf, unavailable, label = 'Study modes' }: CardsProps) {
  const list = MODES.filter((mode) => !modes || modes.includes(mode.id));
  return (
    <ul className="study-cards" aria-label={label}>
      {list.map((mode) => {
        const shortfall = unavailable ?? (cards === null ? 'Loading cards…' : modeShortfall(mode.id, cards));
        const disabled = shortfall !== null;
        const stat = statOf?.(mode.id) ?? null;
        return (
          <li key={mode.id}>
            <button
              type="button"
              className={`study-card ${MODE_COLOR[mode.id]}${disabled ? ' is-disabled' : ''}`}
              disabled={disabled}
              aria-label={shortfall ? `${mode.label}: ${shortfall}` : undefined}
              onClick={() => onOpen(mode.id)}
            >
              <span className="study-card-top">
                <span className="mode-block" aria-hidden="true">
                  <NavIcon name={mode.id} />
                </span>
              </span>
              <span className="study-card-name">{mode.label}</span>
              <span className="study-card-method">{mode.method}</span>
              <span className="study-card-blurb">{mode.blurb}</span>
              {shortfall ? (
                <span className="study-card-stat is-short">{shortfall}</span>
              ) : stat ? (
                <span className="study-card-stat">{stat}</span>
              ) : null}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

type ChooserProps = {
  sets: readonly RecentQuiz[];
  notes: readonly Note[];
  quizzes: readonly Quiz[];
  value: StudyItemChoice | null;
  onChange: (choice: StudyItemChoice) => void;
  id?: string;
};

/** Which set, note or quiz to study, as one labelled list. */
export function StudyItemChooser({ sets, notes, quizzes, value, onChange, id = 'study-item' }: ChooserProps) {
  return (
    <div className="study-chooser">
      <label className="meta" htmlFor={id}>
        Studying
      </label>
      <select
        id={id}
        className="model-picker study-chooser-select"
        value={value ? choiceKey(value) : ''}
        onChange={(event) => {
          const next = parseChoiceKey(event.target.value);
          if (next) onChange(next);
        }}
      >
        {sets.length > 0 && (
          <optgroup label="Flashcard sets">
            {sets.map((set) => (
              <option key={set.id} value={`set:${set.id}`}>
                {set.title}
              </option>
            ))}
          </optgroup>
        )}
        {notes.length > 0 && (
          <optgroup label="Notes">
            {notes.map((note) => (
              <option key={note.id} value={`note:${note.id}`}>
                {noteTitle(note)}
              </option>
            ))}
          </optgroup>
        )}
        {quizzes.length > 0 && (
          <optgroup label="Quizzes">
            {quizzes.map((quiz) => (
              <option key={quiz.id} value={`quiz:${quiz.id}`}>
                {quiz.title}
              </option>
            ))}
          </optgroup>
        )}
      </select>
    </div>
  );
}
