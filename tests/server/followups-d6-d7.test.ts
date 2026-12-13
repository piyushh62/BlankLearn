import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildServer } from '../../src/server/app.js';

/**
 * D6/D7 over the real HTTP layer (real core, no mocks): the determiner-less
 * subject sentence answers 200 with a blank, and the spaceless Chinese
 * note answers with the NO_ELIGIBLE_CANDIDATES problem carrying the
 * SPACELESS_SCRIPT warning and no answer text in it.
 */

const D6_TARGET = 'Chloroplast converts sunlight into chemical energy in plants.';
const D7_ZH =
  '光合作用是植物通过叶绿体将阳光转化为化学能的过程，线粒体负责呼吸作用，细胞产生能量。';

let app: FastifyInstance;

beforeAll(async () => {
  app = await buildServer();
});

afterAll(async () => {
  await app.close();
});

async function postGenerate(sourceMarkdown: string) {
  const reply = await app.inject({
    method: 'POST',
    url: '/api/generate',
    payload: { sourceMarkdown, difficulty: 85 },
  });
  return { status: reply.statusCode, body: reply.json() as Record<string, unknown> };
}

describe('D6/D7 over HTTP', () => {
  it('returns a blank for the determiner-less subject sentence', async () => {
    const { status, body } = await postGenerate(D6_TARGET);
    expect(status).toBe(200);
    const blanks = body.blanks as unknown[];
    expect(blanks.length).toBeGreaterThanOrEqual(1);
  });

  it('returns SPACELESS_SCRIPT with no blanks for the Chinese note', async () => {
    const { status, body } = await postGenerate(D7_ZH);
    expect(status).toBe(422);
    expect(body.code).toBe('NO_ELIGIBLE_CANDIDATES');
    const warnings = body.warnings as Array<{ code: string; message: string }>;
    expect(warnings.map((warning) => warning.code)).toContain('SPACELESS_SCRIPT');
    expect(JSON.stringify(warnings)).not.toMatch(
      /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/u,
    );
  });
});
