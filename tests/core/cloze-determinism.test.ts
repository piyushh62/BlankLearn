import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { generateCloze } from '../../src/core/generate.js';
import { sha256Hex } from '../../src/core/hash.js';

const DIFFICULTIES = [25, 50, 75, 100] as const;

/**
 * Golden hashes captured from main `96d0155`, before the explicit-card
 * ownership pass. The pass must not change seeded cloze output. Update these
 * only after reviewing an intentional generation change.
 *
 * v39 removes bare infinitives from selection and bumps ALGORITHM_VERSION,
 * which is part of the hashed response. The bin-by-bin blank surfaces were
 * compared before and after on all 32 fixture/difficulty pairs and are
 * identical; only the version and derived exercise id changed.
 *
 * The object-seed spacing pass changes five bins: cell-energy d50,
 * spanish-preterite d50/d75/d100 and thermodynamics d25 each add the direct
 * object of a definition whose subject term was already blank (`protons`,
 * `completed actions`, `activation energy`). A word-level diff of all 32
 * pairs shows only those additions; no blank moved or disappeared.
 *
 * v40 lets compound and hyphenated card terms outrank sub-threshold refill
 * prose, and accepts a card term whose exact span the extractor already
 * proved instead of re-proving its predicate. The 32-pair surface diff adds
 * `Estates-General` (french d50), `sorted array` (binary-search every bin),
 * `stationary point` (derivatives d25/d50), `Regular -ar verbs` (spanish d50
 * and above), `equivalence point` (acid-base d25) and one more
 * `electron transport chain` (cell-energy d75). Several equally weak refill
 * blanks are replaced rather than kept alongside them (`current bounds` by
 * `sorted array`+`elements` at binary d50, `outer derivative` by
 * `stationary point` at derivatives d50, `Stem-changing verbs` by
 * `preterite tense`/`imperfect tense` at spanish d25). The expected-fact gate
 * confirms every labelled definition still has an answer at d50. Every hash
 * changed because ALGORITHM_VERSION is part of the hashed response.
 *
 * The copula-complement pass reads the answer side of a definition whose
 * predicate is `is`/`was`/`became` and whose subject is a card term. The
 * 32-pair surface diff changes ten bins: binary-search d25 adds `average`
 * and `high bounds`; french-revolution d25 adds `representative assembly`,
 * `three estates`, `royal authority` and `revolutionary tribunals`, while
 * d50/d75/d100 add those plus `mass executions` (the longer `symbol of royal
 * authority` is kept); neural-synapse d25 adds `membrane voltage` and every
 * bin adds `rapid change`; thermodynamics d25 adds `total heat content` and
 * `constant pressure`. No blank moved or disappeared. The expected-fact gate
 * stays at answer precision 1.000 with 60/60 answer hits.
 *
 * v41 stops blanking narrative prose and gives every card-evidence term the
 * definition gap object seeds already use. The 32-pair surface diff removes
 * only staging words from the anecdote blocks (`flask`, `endpoint`,
 * `whiteboard`, `editor`, `room temperature`, `clear result`, `sample`,
 * `tutor`, `graph`, `board`, `Paris`, `lecture`, `short timeline`,
 * `portraits`, `discussion`, `arrows`, `parts`, `quiz`, `short story`,
 * `small beaker`, `thermometer`, `readings`, `thirty`) and adds two real
 * terms: `catalyst` (thermodynamics d50 and above) and
 * `electron transport chain` (cell-energy d100, where it had fallen out).
 * No subject-matter blank disappeared: key-fact recall rises 119 -> 123/138.
 * Every hash changed because ALGORITHM_VERSION is part of the hashed
 * response.
 *
 * v42 (ENG-7) gives the slider named levels — Gentle/Focused/Demanding/
 * Expert add numbers at 45 and math/no-hints at 75 — ramps the safe pool by
 * per-level share after every refill pool (coverage-first trim), excludes
 * narrative terms before the ramp, and warns TARGET_CLAMPED when an Expert
 * pool is exhausted. At d50 the Demanding share now trims
 * spanish-preterite's `habitual past actions` (its paired cue
 * `imperfect tense` still covers the fact, so expected-fact recall at d50
 * stays 1.000) and french-revolution's `symbol of royal authority`
 * (returns at d75); neural-synapse gains a key fact at d50, so aggregate
 * key-fact recall at difficulty >= 50 stays 123/138. Every hash changed because
 * ALGORITHM_VERSION and the new `level`/`includeNumbers` resolution fields
 * are part of the hashed response. See docs/QUALITY_BENCHMARK.md.
 *
 * v43 keeps Gentle from collapsing to an empty exercise on phrase-heavy
 * notes: fact seeds apply the structural noun proof directly rather than
 * depending on extractor phrase rows Gentle never emits, and fill-only
 * fact-card subjects may use that proof as the one multiword exception at
 * Gentle. The d25-d100 blank surfaces are unchanged; every hash changed
 * because ALGORITHM_VERSION is part of the hashed response.
 *
 * v44 makes definition cards from plain `Term: definition` lines. No quality
 * fixture has such lines: with the version held at v43 all 32 hashes match, so
 * every hash changed only because ALGORITHM_VERSION is part of the response.
 *
 * v45 stops a phrase blank at a line break, so consecutive
 * `Term: definition` lines no longer give `oxygen⏎Chlorophyll`. The 32-pair
 * surface diff is empty: no fixture blank crossed a line. Every hash
 * changed because ALGORITHM_VERSION is part of the hashed response.
 *
 * v46 lets a capitalised subject with no determiner ("Kidney filters blood
 * plasma") become a blank. The 32-pair surface diff is empty: no fixture
 * has such a sentence, and v45 with only its version string changed gives
 * these same hashes.
 */
const GOLDEN: Record<string, string[]> = {
  "acid-base": [
    "070d9805d701498e",
    "61f69b7369d7d9df",
    "3a25e28b219ebbad",
    "893c9883293121c7"
  ],
  "binary-search": [
    "5ae2265602d4a6d2",
    "204424f625eff3df",
    "7432ffa1c0364697",
    "86c36d4cbf1b65a4"
  ],
  "cell-energy": [
    "cd2d262df9932a54",
    "ba4bdc3b22dc9f75",
    "67eaf781b2d97d82",
    "503ab6d1ad993552"
  ],
  "derivatives": [
    "72b4795ee12ff715",
    "a2874b0c6a72d9bd",
    "8ecc658803ac12ad",
    "6323b3e22de8ad86"
  ],
  "french-revolution": [
    "02c6da4e7a688a82",
    "4bd6d92acda81b2f",
    "1f6e3b2078d0f334",
    "c26812909703e74b"
  ],
  "neural-synapse": [
    "4c6f8e2a9f4ca89c",
    "bd5815f071defce2",
    "2a6fda5b5dce85bd",
    "3dc2449be3d5af15"
  ],
  "spanish-preterite": [
    "740abe49efe03c67",
    "55b4d32009b42849",
    "fe1fcf05f565060d",
    "c228dd8370665815"
  ],
  "thermodynamics": [
    "0487c85ac703b109",
    "a656ee56b687584f",
    "17edfa1d9cd7a6db",
    "c57646a624d4a193"
  ]
};

describe('deterministic cloze output', () => {
  it('keeps every quality fixture byte-identical at each difficulty', () => {
    for (const [id, hashes] of Object.entries(GOLDEN)) {
      const source = readFileSync(
        new URL(`../quality/fixtures/${id}.md`, import.meta.url),
        'utf8',
      );
      expect(hashes).toHaveLength(DIFFICULTIES.length);
      DIFFICULTIES.forEach((difficulty, index) => {
        const result = generateCloze({ sourceMarkdown: source, difficulty });
        expect(
          sha256Hex(JSON.stringify(result)).slice(0, 16),
          `${id} at difficulty ${difficulty}`,
        ).toBe(hashes[index]);
      });
    }
  });
});
