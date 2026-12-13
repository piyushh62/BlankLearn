// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../../src/client/App';
import { saveSession } from '../../src/client/storage';
import { GENERATION_INPUT, makeGenerateResponse } from './fixtures';

// The set screen's chunk can't be fetched: offline, or pruned by a newer deploy.
vi.mock('../../src/client/components/SetPage', () => {
  throw new Error('chunk missing');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('opening a set whose screen cannot load', () => {
  it('says so and offers Reload instead of a blank page', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200, text: async () => '{"status":"ok"}' }) as Response));
    saveSession({
      sourceMarkdown: GENERATION_INPUT.sourceMarkdown,
      difficulty: 70,
      generationInput: GENERATION_INPUT,
      exercise: makeGenerateResponse(),
      answers: {},
      answersBySet: {},
      draftMarkdown: '',
      grade: null,
      retryBlankIds: []
    });
    history.replaceState(null, '', '/');
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'This page could not be loaded' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Reload page' })).toBeTruthy();
  });
});
