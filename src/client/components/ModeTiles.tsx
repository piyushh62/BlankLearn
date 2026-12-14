import { MODES, MODE_COLOR } from '../modeInfo';
import { GAME_GROUPS, STUDY_MODE_IDS, type StudyModeId } from '../modes';
import NavIcon from './NavIcon';
import '../styles/tiles.css';

/**
 * The mode tiles on a set's page, the Study hub and the Games page: five study
 * modes in a row, or the nine games in three labelled columns. One component,
 * so a mode looks and sits the same wherever it is offered.
 */
export type TileState = {
  /** Why the mode cannot run yet; null when it can. */
  shortfall: string | null;
  /** Where the learner stands: best score, cards known. */
  stat?: string | null;
  /** Replaces the mode's own line. */
  blurb?: string;
};
type Props = { kind: 'study' | 'game'; stateOf: (mode: StudyModeId) => TileState; onOpen: (mode: StudyModeId) => void };

export default function ModeTiles({ kind, stateOf, onOpen }: Props) {
  const tile = (id: StudyModeId) => {
    const mode = MODES.find((m) => m.id === id)!;
    const { shortfall, stat, blurb } = stateOf(id);
    // "Memory needs 3 pairs…; this set has 1": the tile already names the game and the page names the set.
    const needs = shortfall && / needs /.test(shortfall) ? shortfall.replace(/^.*? needs /, 'Needs ').replace(/;.*$/, '') : null;
    return (
      <button
        key={id}
        type="button"
        className={`mode-card ${MODE_COLOR[id]}${shortfall ? ' is-disabled' : ''}`}
        disabled={shortfall !== null}
        aria-label={shortfall ? `${mode.label}: ${shortfall}` : undefined}
        title={`${mode.method}. ${mode.why}`}
        onClick={() => onOpen(id)}
      >
        <span className="mode-block" aria-hidden="true">
          <NavIcon name={id} />
        </span>
        <span className="mode-card-text">
          <span className="mode-card-title">{mode.label}</span>
          <span className="mode-card-blurb">{needs ?? blurb ?? mode.blurb}</span>
          {!shortfall && stat && <span className="mode-card-stat">{stat}</span>}
        </span>
      </button>
    );
  };
  if (kind === 'study') {
    return (
      <nav className="mode-tiles is-study" aria-label="Study modes">
        {STUDY_MODE_IDS.map(tile)}
      </nav>
    );
  }
  return (
    <nav className="mode-tiles is-games" aria-label="Games">
      {GAME_GROUPS.map((group) => (
        <div key={group.id} className="mode-col" role="group" aria-labelledby={`games-${group.id}`}>
          <h3 className="mode-col-title" id={`games-${group.id}`}>
            {group.title}
          </h3>
          <p className="mode-col-about">{group.about}</p>
          {group.modes.map(tile)}
        </div>
      ))}
    </nav>
  );
}
