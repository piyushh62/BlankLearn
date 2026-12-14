// @vitest-environment jsdom
import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { autoCapitals } from '../../src/client/autoCapitals';

afterEach(cleanup);

function Form({ start = '', onSave = () => {} }: { start?: string; onSave?: (term: string) => void }) {
  const [term, setTerm] = useState(start);
  const [search, setSearch] = useState('');
  return (
    <form {...autoCapitals} onSubmit={(event) => { event.preventDefault(); onSave(term); }}>
      <input aria-label="Term" value={term} onChange={(event) => setTerm(event.target.value)} />
      <input type="search" aria-label="Search" value={search} onChange={(event) => setSearch(event.target.value)} />
    </form>
  );
}

const field = (name: string) => screen.getByLabelText(name) as HTMLInputElement;

/** Type letter by letter, as a keyboard does, letting each edit settle. */
async function type(el: HTMLInputElement, text: string) {
  el.focus();
  for (const data of text) {
    fireEvent.input(el, { target: { value: el.value + data }, inputType: 'insertText', data });
    await Promise.resolve();
  }
}

describe('autoCapitals', () => {
  it('capitalises a finished word and leaves the caret at the end', async () => {
    render(<Form />);
    await type(field('Term'), 'light reactions');
    expect(field('Term').value).toBe('Light reactions');
    expect(field('Term').selectionStart).toBe(15);
  });

  it('finishes a one-word field on leaving it, and on Enter before the form saves', async () => {
    const saved: string[] = [];
    render(<Form onSave={(term) => saved.push(term)} />);
    const term = field('Term');
    await type(term, 'glucose');
    fireEvent.blur(term);
    expect(term.value).toBe('Glucose');
    fireEvent.input(term, { target: { value: '' }, inputType: 'deleteContentBackward' });
    await type(term, 'ribosome');
    fireEvent.keyDown(term, { key: 'Enter' });
    fireEvent.submit(term.form!);
    expect(saved).toEqual(['Ribosome']);
  });

  it('leaves untouched text, pasted text, search boxes and a capital the learner took back alone', async () => {
    render(<Form start="perro" />);
    const term = field('Term');
    fireEvent.blur(term);
    expect(term.value).toBe('perro');
    fireEvent.input(term, { target: { value: 'pasted' }, inputType: 'insertFromPaste' });
    fireEvent.blur(term);
    expect(term.value).toBe('pasted');

    fireEvent.input(term, { target: { value: '' }, inputType: 'deleteContentBackward' });
    await type(term, 'gato');
    fireEvent.blur(term);
    expect(term.value).toBe('Gato');
    fireEvent.input(term, { target: { value: 'gato' }, inputType: 'insertText', data: 'g' });
    fireEvent.blur(term);
    expect(term.value).toBe('gato');

    await type(field('Search'), 'light reactions');
    expect(field('Search').value).toBe('light reactions');
  });
});
