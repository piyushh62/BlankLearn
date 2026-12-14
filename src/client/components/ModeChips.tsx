import type { StudyModeId } from '../modes';
import { MODES, MODE_COLOR } from './StudySet';
import NavIcon from './NavIcon';
import '../styles/study.css';

/**
 * The bare row of mode chips. Home renders it on the first screen, so it
 * imports no card conversion or game rules: StudyStrip's StudyChips adds the
 * per-mode readiness check (shortfallOf) on item pages and the hubs.
 */
type Props = {
  modes?: readonly StudyModeId[];
  onOpen: (mode: StudyModeId) => void;
  /** Why a mode cannot run yet; null when it can. Omitted: every chip is enabled. */
  shortfallOf?: (mode: StudyModeId) => string | null;
  /** Sideways-scrolling row (the phone Home chips) instead of wrapping. */
  scroll?: boolean;
  label?: string;
};

/** One compact row of mode chips: every mode, in view, never hidden. */
export default function ModeChips({ modes, onOpen, shortfallOf, scroll, label = 'Study' }: Props) {
  const list = MODES.filter((mode) => !modes || modes.includes(mode.id));
  return (
    <div className={`study-chips${scroll ? ' is-scroll' : ''}`} role="group" aria-label={label}>
      {list.map((mode) => {
        const shortfall = shortfallOf ? shortfallOf(mode.id) : null;
        return (
          <button
            key={mode.id}
            type="button"
            className={`study-chip ${MODE_COLOR[mode.id]}`}
            disabled={shortfall !== null}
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
