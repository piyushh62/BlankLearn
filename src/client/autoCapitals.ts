import type { FocusEvent, FormEvent, KeyboardEvent } from 'react';
import { capitalAt } from './autoCapital';

type Field = HTMLInputElement | HTMLTextAreaElement;
type Typing = {
  /** The text at the last edit, to tell an undone capital from any other change. */
  text: string;
  /** The last edit was a typed letter, so the word at the caret is the learner's own. */
  typed: boolean;
  /** Words already given a capital, by place. One put back to lowercase stays that way. */
  done: Set<string>;
};

const fields = new WeakMap<Field, Typing>();

/** The text field an event came from; search, number and other special inputs are not for prose. */
function fieldOf(target: EventTarget): Field | null {
  if (target instanceof HTMLTextAreaElement) return target;
  return target instanceof HTMLInputElement && target.type === 'text' ? target : null;
}

/** The one letter whose case is all that differs between two texts, or -1. */
function caseChange(before: string, after: string): number {
  if (before.length !== after.length) return -1;
  let at = 0;
  while (at < after.length && before[at] === after[at]) at += 1;
  if (at === after.length || before[at].toLowerCase() !== after[at].toLowerCase()) return -1;
  return before.slice(at + 1) === after.slice(at + 1) ? at : -1;
}

/**
 * Capitalise the word just finished, when it starts a line or sentence. The
 * capital goes in as its own edit, so one undo takes back it and nothing else.
 */
function capitalise(el: Field, typing: Typing, at: number): void {
  if (at === -1) return;
  const key = `${at}:${/^[\p{L}'’-]*/u.exec(el.value.slice(at))![0]}`;
  if (typing.done.has(key)) return;
  typing.done.add(key);
  const caret = el.selectionStart ?? el.value.length;
  const capital = el.value[at].toUpperCase();
  el.setSelectionRange(at, at + 1);
  if (document.activeElement !== el || !document.execCommand?.('insertText', false, capital)) {
    el.setRangeText(capital, at, at + 1);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }
  el.setSelectionRange(caret, caret);
}

function onInput(event: FormEvent): void {
  const el = fieldOf(event.target);
  if (!el) return;
  const input = event.nativeEvent as InputEvent;
  const typing = fields.get(el) ?? { text: '', typed: false, done: new Set<string>() };
  fields.set(el, typing);
  const before = typing.text;
  typing.text = el.value;
  typing.typed = input.inputType === 'insertText' && !input.isComposing && input.data?.length === 1;
  if (!el.value) typing.done.clear();

  // Both wait until React is done with this event: a capital fires an input event of its own.
  if (input.inputType === 'historyUndo' || input.inputType === 'historyRedo') {
    // The browser leaves the changed letter selected; put the caret back after the word.
    const at = caseChange(before, el.value);
    if (at === -1) return;
    const caret = at + /^\S*\s?/.exec(el.value.slice(at))![0].length;
    queueMicrotask(() => el.setSelectionRange(caret, caret));
  } else if ((typing.typed && input.data === ' ') || input.inputType === 'insertLineBreak') {
    queueMicrotask(() => capitalise(el, typing, capitalAt(el.value, el.selectionStart ?? 0)));
  }
}

/** Leaving a field, or pressing Enter in a one-line one, finishes its last word too. */
function finish(target: EventTarget): void {
  const el = fieldOf(target);
  const typing = el && fields.get(el);
  if (!el || !typing?.typed) return;
  typing.typed = false;
  const caret = el.selectionStart ?? 0;
  if (/^\S/.test(el.value.slice(caret))) return;
  capitalise(el, typing, capitalAt(`${el.value.slice(0, caret)} `, caret + 1));
}

/**
 * Sentence capitals while typing, for a text field or anything that holds
 * some. Spread onto the element; the field's own onChange sees every edit.
 */
export const autoCapitals = {
  onInput,
  onBlurCapture: (event: FocusEvent) => finish(event.target),
  onKeyDownCapture: (event: KeyboardEvent) => {
    if (event.key === 'Enter' && !event.nativeEvent.isComposing && event.target instanceof HTMLInputElement) finish(event.target);
  }
};
