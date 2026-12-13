import { clientStorage } from './clientStorage';

export const REPO_URL = 'https://github.com/tverma101/BlankLearn';

const STAR_ASK_KEY = 'blanklearn:star-ask:v1';

/** Days studied in the last four weeks before the dashboard asks, once, for a GitHub star. */
export const STAR_ASK_AFTER_DAYS = 3;

/** True once the learner answered the ask either way. Unreadable storage counts as answered, so it never nags. */
export function starAskDone(): boolean {
  try {
    return clientStorage.getItem(STAR_ASK_KEY) !== null;
  } catch {
    return true;
  }
}

export function markStarAskDone(): void {
  try {
    clientStorage.setItem(STAR_ASK_KEY, '1');
  } catch {
    // Best effort: at worst the ask shows again on a later visit.
  }
}
