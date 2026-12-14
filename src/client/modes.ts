/**
 * Every study mode a set has. The route parser, the AI's open_screen tool and
 * tappable choices all accept exactly these, so a new mode is added here once.
 */
export const SET_MODE_IDS = [
  'blanks',
  'flashcards',
  'learn',
  'test',
  'recall',
  'match',
  'memory',
  'arcade',
  'blocks',
  'bonds',
  'crossword',
  'helix',
  'truefalse',
  'assemble'
] as const;

export type StudyModeId = (typeof SET_MODE_IDS)[number];

/** The five ways to study a set; the other nine are games. */
export const STUDY_MODE_IDS: readonly StudyModeId[] = ['blanks', 'flashcards', 'learn', 'test', 'recall'];
/**
 * The nine games, sorted by what the learner does in them. The Games page,
 * the set page and every Study menu list them in this order.
 */
export const GAME_GROUPS: ReadonlyArray<{ id: string; title: string; about: string; modes: readonly StudyModeId[] }> = [
  { id: 'pairs', title: 'Match pairs', about: 'Put each term with its meaning.', modes: ['match', 'memory', 'bonds'] },
  { id: 'pick', title: 'Pick the answer', about: 'Spot the right answer among the wrong ones.', modes: ['arcade', 'blocks', 'truefalse'] },
  { id: 'build', title: 'Type or build it', about: 'Produce the term yourself.', modes: ['crossword', 'helix', 'assemble'] }
];
export const GAME_MODE_IDS: readonly StudyModeId[] = GAME_GROUPS.flatMap((group) => group.modes);

/**
 * Games whose best score is kept in SetProgress.gameBest, where a bigger
 * score wins. (Match and Memory keep fastest times; Arcade and Blocks have
 * their own older fields.)
 */
export const SCORED_GAMES = ['bonds', 'crossword', 'helix', 'truefalse', 'assemble'] as const;
export type ScoredGameId = (typeof SCORED_GAMES)[number];

export const isScoredGame = (id: string): id is ScoredGameId => (SCORED_GAMES as readonly string[]).includes(id);

/** A game time kept in tenths of a second, as learners read it ("4.2s"). */
export const formatTenths = (tenths: number) => `${(tenths / 10).toFixed(1)}s`;

/** In-app addresses the AI may open (open_screen) or put on a choice button. */
export const IN_APP_HREF = new RegExp(
  `^#\\/(?:library|study|games|notes|sets|quizzes|presentations|review|dashboard|ask|create|settings(?:\\/(?:general|study|data|ai|about))?|folder\\/[a-z0-9]{1,40}|note\\/[a-z0-9]{1,40}|quiz\\/[a-z0-9]{1,40}|deck\\/[a-z0-9]{1,40}|set\\/[0-9a-z]{1,40}(?:\\/(?:${SET_MODE_IDS.join('|')}))?)?$`
);
