import { useLayoutEffect, useMemo, useRef, useState, type ChangeEvent, type CompositionEvent, type KeyboardEvent, type RefObject } from "react";
import type { KanjiSuggestion } from "@/components/study/kanji-suggestions";
import { normalizeReading } from "@/lib/japanese";
import { convertJapaneseInput, editJapaneseInput, type JapaneseInputMode, type JapaneseInputRange } from "@/lib/japanese/input";

type Target = JapaneseInputRange & { value: string; questionId: string };
type Picker = Target & { mode: JapaneseInputMode; explicit: boolean };
type Typing = Target & { pending?: JapaneseInputRange };

const kanaSuffix = /[\p{Script=Hiragana}\p{Script=Katakana}ー]+[nN]?$/u;
const containsKanji = /\p{Script=Han}/u;

function uniqueKana(readings: readonly string[], mode: JapaneseInputMode) {
  return [...new Set(readings.map((reading) => convertJapaneseInput(reading, mode)))];
}

export function useJapaneseAnswerInput({ input, value, questionId, mode, enabled, onModeChange, onChange, findKanji, findReadings }: {
  input: RefObject<HTMLInputElement | null>;
  value: string;
  questionId: string;
  mode: JapaneseInputMode;
  enabled: boolean;
  onModeChange: (mode: JapaneseInputMode) => void;
  onChange: (value: string, reading?: string) => void;
  findKanji: (reading: string) => readonly KanjiSuggestion[];
  findReadings: (japanese: string) => readonly string[];
}) {
  const [picker, setPicker] = useState<Picker | null>(null);
  const [activeIndex, setActiveIndex] = useState(-1);
  const typing = useRef<Typing | null>(null);
  const pointerSelection = useRef<Target | null>(null);
  const nextSelection = useRef<Target | null>(null);
  const composing = useRef<string | null>(null);

  const target = enabled && picker?.value === value && picker.questionId === questionId && picker.mode === mode ? picker : null;
  const query = target ? value.slice(target.start, target.end) : "";
  const readingPicker = Boolean(target && target.mode !== "kanji");
  const candidates = useMemo(() => !target ? [] : readingPicker
    ? uniqueKana(findReadings(query), target.mode).map((japanese) => ({ japanese, reading: convertJapaneseInput(japanese, "hiragana") }))
    : findKanji(normalizeReading(convertJapaneseInput(query, "hiragana"))), [target, readingPicker, query, findKanji, findReadings]);
  const isOpen = Boolean(target && (target.explicit || candidates.length > 0));

  useLayoutEffect(() => {
    const selection = nextSelection.current;
    if (selection?.value === value && selection.questionId === questionId) {
      input.current?.setSelectionRange(selection.start, selection.end);
    }
    nextSelection.current = null;
  }, [input, questionId, value]);

  function readSelection(): Target | null {
    const element = input.current;
    if (!element) return null;
    return { value, questionId, start: element.selectionStart ?? value.length, end: element.selectionEnd ?? value.length };
  }

  function closePicker() {
    setPicker(null);
    setActiveIndex(-1);
  }

  function commit(text: string, range: JapaneseInputRange, reading?: string) {
    if (input.current?.value === text) input.current.setSelectionRange(range.start, range.end);
    else nextSelection.current = { ...range, value: text, questionId };
    onChange(text, reading);
  }

  function replace(range: Target, text: string, keepSelected: boolean, reading?: string) {
    const end = range.start + text.length;
    input.current?.focus({ preventScroll: true });
    commit(value.slice(0, range.start) + text + value.slice(range.end), { start: keepSelected ? range.start : end, end }, reading);
  }

  function switchMode(next: JapaneseInputMode, selected = readSelection()) {
    if (!enabled || composing.current !== null) return;
    typing.current = null;
    closePicker();
    onModeChange(next);
    input.current?.focus({ preventScroll: true });
    if (!selected || selected.start === selected.end) return;

    const text = value.slice(selected.start, selected.end);
    if (next === "kanji" || containsKanji.test(text)) {
      const readings = next === "kanji" ? [] : uniqueKana(findReadings(text), next);
      if (readings.length === 1) replace(selected, readings[0], true);
      else {
        input.current?.setSelectionRange(selected.start, selected.end);
        setPicker({ ...selected, mode: next, explicit: true });
      }
    } else replace(selected, convertJapaneseInput(text, next), true);
  }

  function applyEdit(element: HTMLInputElement, previous: string, event?: InputEvent) {
    if (previous === element.value) return;
    const run = typing.current?.value === previous && typing.current.questionId === questionId ? typing.current : null;
    const edit = editJapaneseInput(previous, element.value, element.selectionStart ?? element.value.length, mode, {
      pending: run?.pending,
      data: event?.data,
      convert: !!event && !event.inputType?.startsWith("history") && !event.inputType?.startsWith("delete"),
    });
    const start = run?.end === edit.start && edit.start === edit.oldEnd ? run.start : edit.start;
    typing.current = edit.inserted ? { start, end: edit.caret, value: edit.value, questionId, pending: edit.pending } : null;
    closePicker();
    const reading = mode === "kanji" && edit.inserted ? edit.value.slice(start, edit.caret).match(kanaSuffix)?.[0] : undefined;
    if (reading) setPicker({ start: edit.caret - reading.length, end: edit.caret, value: edit.value, questionId, mode, explicit: false });
    commit(edit.value, { start: edit.caret, end: edit.caret });
  }

  function choose(candidate: KanjiSuggestion) {
    if (!target) return;
    const wholeAnswer = target.start === 0 && target.end === value.length;
    typing.current = null;
    replace(target, candidate.japanese, target.explicit, wholeAnswer && !readingPicker ? candidate.reading : undefined);
    closePicker();
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (composing.current !== null || event.nativeEvent.isComposing) {
      if (event.key === "Enter") event.preventDefault();
      return;
    }
    if (!enabled) return;
    if (event.altKey && !event.ctrlKey && !event.metaKey) {
      const digit = event.code.startsWith("Digit") ? event.code.slice(-1) : event.key;
      const next = digit === "1" ? "hiragana" : digit === "2" ? "katakana" : digit === "3" ? "kanji" : undefined;
      if (next) {
        event.preventDefault();
        event.stopPropagation();
        switchMode(next);
      }
      return;
    }
    if (!isOpen) return;
    if (event.key === "Escape") closePicker();
    else if ((event.key === "ArrowDown" || event.key === "ArrowUp") && candidates.length) {
      const direction = event.key === "ArrowDown" ? 1 : -1;
      setActiveIndex((index) => index < 0 ? direction === 1 ? 0 : candidates.length - 1
        : (index + direction + candidates.length) % candidates.length);
    } else if (event.key === "Enter" && candidates[activeIndex]) choose(candidates[activeIndex]);
    else return;
    event.preventDefault();
    event.stopPropagation();
  }

  return {
    candidates, activeIndex, choose, isOpen, readingPicker,
    rememberSelection() { pointerSelection.current = readSelection(); },
    switchMode(next: JapaneseInputMode) {
      const saved = pointerSelection.current;
      pointerSelection.current = null;
      switchMode(next, saved?.value === value && saved.questionId === questionId ? saved : readSelection());
    },
    onChange(event: ChangeEvent<HTMLInputElement>) {
      const native = event.nativeEvent as InputEvent;
      if (composing.current !== null || native.isComposing) onChange(event.currentTarget.value);
      else applyEdit(event.currentTarget, value, native);
    },
    onCompositionStart(event: CompositionEvent<HTMLInputElement>) {
      composing.current = event.currentTarget.value;
      typing.current = null;
      closePicker();
    },
    onCompositionEnd(event: CompositionEvent<HTMLInputElement>) {
      const previous = composing.current;
      composing.current = null;
      applyEdit(event.currentTarget, previous ?? value);
    },
    onBlur() { typing.current = null; closePicker(); },
    onKeyDown,
  };
}
