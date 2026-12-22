"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { JapaneseInputModes } from "@/components/study/japanese-input-modes";
import { KanjiSuggestions, type KanjiSuggestion } from "@/components/study/kanji-suggestions";
import { QuizDropdown } from "@/components/study/quiz-dropdown";
import { SmartShuffleOptions } from "@/components/study/smart-shuffle-options";
import { useJapaneseAnswerInput } from "@/components/study/use-japanese-answer-input";
import { useQuizHomeExitGuard } from "@/components/study/use-quiz-home-exit-guard";
import type { TextbookQuestion, TextbookSection } from "@/lib/chapters/textbook-quiz-schema";
import { normalizeReading } from "@/lib/japanese";
import { convertJapaneseInput, type JapaneseInputMode } from "@/lib/japanese/input";
import { loadProgress, recordAnswer } from "@/lib/storage/progress";
import { smartShuffleItems } from "@/lib/study/smart-shuffle";
import { buildConjugationKanjiIndex, gradeTextbookQuestion, textbookTargets } from "@/lib/study/textbook-quiz";
import type { JapaneseInputCandidate } from "@/lib/study/types";
import { playUiSound } from "@/lib/ui-sound";

type Exercise = { section: TextbookSection; question: TextbookQuestion };
type CheckedAnswer = Record<string, boolean[]>;
function correctAnswerText(question: TextbookQuestion) {
  if (question.type === "choice") return question.choices[question.correctIndex];
  if (question.type === "grammar") return question.blanks.map((blank) => blank.answers.join(" / ")).join(" · ");
  if (question.type === "conjugation") return question.answers.join(" / ");
  if (question.type === "word-bank") return question.answers.join(" · ");
  return question.answers.map((answers, index) => question.type === "kanji"
    ? `${answers.join(" / ")} (${question.readings[index].join(" / ")})`
    : answers.join(" / ")).join(" · ");
}
type ConjugationInput = {
  mode: JapaneseInputMode;
  onModeChange: (mode: JapaneseInputMode) => void;
  candidates: ReadonlyMap<string, readonly KanjiSuggestion[]>;
};

export function TextbookQuiz({ chapterId, subject, title, sections, japaneseCandidates, reviewId, backToChapter }: {
  chapterId: string;
  subject: "kanji" | "vocabulary";
  title: string;
  sections: TextbookSection[];
  japaneseCandidates: JapaneseInputCandidate[];
  reviewId?: string;
  backToChapter?: boolean;
}) {
  const exercises = useMemo(() => sections.flatMap((section) => section.questions.map((question) => ({ section, question }))), [sections]);
  const candidates = useMemo(() => addTextbookCandidates(exercises, japaneseCandidates), [exercises, japaneseCandidates]);
  const conjugationCandidates = useMemo(() => buildConjugationKanjiIndex(exercises.map(({ question }) => question)), [exercises]);
  const [conjugationMode, setConjugationMode] = useState<JapaneseInputMode>("hiragana");
  const [run, setRun] = useState<Exercise[] | null>(() => reviewId ? null : exercises);
  const [smartShuffle, setSmartShuffle] = useState(true);
  const [position, setPosition] = useState(0);
  const [results, setResults] = useState<CheckedAnswer>({});
  useQuizHomeExitGuard(() => {
    const hasMistakes = Boolean(run) && Object.values(results).some((verdict) => !verdict.every(Boolean));
    const ongoing = Boolean(run?.[position]);
    return (!ongoing && !hasMistakes) || window.confirm("Do you really want to quit this quiz?");
  });
  const entry = run?.[position];

  function reviewKey({ question }: Exercise) {
    return `${chapterId}:quiz:${reviewId}:${question.id}`;
  }

  function start(nextRun: Exercise[]) {
    setRun(reviewId && smartShuffle ? smartShuffleItems(nextRun, loadProgress().cards, reviewKey) : nextRun);
    setPosition(0);
    setResults({});
  }

  function saveAnswer(verdict: boolean[]) {
    if (!entry || results[entry.question.id]) return;
    const correct = verdict.every(Boolean);
    setResults((previous) => ({ ...previous, [entry.question.id]: verdict }));
    if (reviewId) {
      try {
        recordAnswer(reviewKey(entry), correct);
      } catch {
        // The current quiz can continue when browser storage is unavailable.
      }
    }
    playUiSound(correct ? "correct" : "incorrect");
  }

  const missed = run && !entry ? run.filter(({ question }) => !results[question.id]?.every(Boolean)) : [];
  const backPath = backToChapter ? `/chapter/${chapterId}` : `/chapter/${chapterId}/${subject}`;
  const subjectLabel = subject === "kanji" ? "Kanji" : "Vocabulary";

  return (
    <main className="study-shell focus-mode textbook-quiz" data-subject={subject} aria-label={title}>
      <div className="study-topline">
        <Link href={backPath} className="study-exit"><ArrowLeft size={15} /><span>Chapter {chapterId}{!backToChapter && <> <i>/</i> {subjectLabel}</>}</span></Link>
        <span className="study-mode-label">{title.toUpperCase()}</span>
        <span className="study-mode-right"><Link href={backPath}>EXIT <span>x</span></Link></span>
      </div>
      {!run ? (
        <section className="quiz-resume-prompt" aria-labelledby="textbook-setup-title">
          <h1 id="textbook-setup-title">{title}</h1>
          <p>{exercises.length} questions · {sections.length} verb groups</p>
          <SmartShuffleOptions enabled={smartShuffle} onChange={setSmartShuffle} />
          <div><button type="button" className="button button-dark" onClick={() => start(exercises)}>Start quiz <ArrowRight size={15} /></button></div>
        </section>
      ) : entry ? (
        <>
          <div className="session-progress textbook-progress">
            <span>{position + 1} <i>/</i> {run.length}</span>
            <div role="progressbar" aria-label="Quiz progress" aria-valuemin={0} aria-valuemax={run.length} aria-valuenow={position + Number(Boolean(results[entry.question.id]))}>
              <i style={{ width: `${100 * (position + Number(Boolean(results[entry.question.id]))) / run.length}%` }} />
            </div>
          </div>
          <QuestionCard key={entry.question.id} entry={entry} candidates={candidates} verdict={results[entry.question.id]}
            conjugation={{ mode: conjugationMode, onModeChange: setConjugationMode, candidates: conjugationCandidates }}
            onCheck={saveAnswer} onNext={() => setPosition(position + 1)} last={position === run.length - 1} />
        </>
      ) : (
        <section className="results-view" aria-labelledby="textbook-results-title">
          <h1 id="textbook-results-title">{title} <em>results</em></h1>
          <p className="results-copy">{run.length - missed.length} of {run.length} correct</p>
          <ul className="textbook-section-scores">
            {sections.map((section) => {
              const attempts = run.filter((item) => item.section.id === section.id);
              if (!attempts.length) return null;
              const correct = attempts.filter(({ question }) => results[question.id]?.every(Boolean)).length;
              return <li key={section.id}><span>{section.title}</span><strong>{correct} / {attempts.length}</strong></li>;
            })}
          </ul>
          {missed.length > 0 && <section className="results-review"><h2>Answers to review</h2>{missed.map(({ question }) =>
            <div key={question.id}><strong className="correct-answer-text">{correctAnswerText(question)}</strong></div>)}</section>}
          <div className="results-actions">
            {missed.length > 0 && <button type="button" className="button button-dark" onClick={() => start(missed)}>Retry missed questions <ArrowRight size={15} /></button>}
            <button type="button" className="button button-outline" onClick={() => reviewId ? setRun(null) : start(exercises)}>Start again <RotateCcw size={14} /></button>
          </div>
        </section>
      )}
    </main>
  );
}

function addTextbookCandidates(exercises: Exercise[], chapterCandidates: JapaneseInputCandidate[]) {
  const bySpelling = new Map<string, Set<string>>();
  function add(japanese: string, readings: string[]) {
    const known = bySpelling.get(japanese) ?? new Set<string>();
    readings.forEach((reading) => known.add(normalizeReading(reading)));
    bySpelling.set(japanese, known);
  }
  chapterCandidates.forEach(({ japanese, readings }) => add(japanese, readings));
  for (const { question } of exercises) {
    if (question.type === "kanji") {
      question.answers.forEach((answers, index) => answers.forEach((answer) => add(answer, question.readings[index])));
    }
  }
  return Array.from(bySpelling, ([japanese, readings]) => ({ japanese, readings: Array.from(readings) }));
}

function TextbookPrompt({ prompt, singleWord = false }: { prompt: string; singleWord?: boolean }) {
  const parts = prompt.split(/(【[^】]+】|\{[^{}|]+\|[^{}]+\})/gu);
  const isWord = singleWord || (parts.length === 1 && prompt.length <= 10);
  let blank = 0;
  return (
    <p className={isWord ? "prompt-japanese textbook-word" : "textbook-sentence"} lang="ja">
      {parts.map((part, index) => {
        if (part.startsWith("【")) return <span className="textbook-target" key={index}><u>{part.slice(1, -1)}</u><sup>{++blank}</sup></span>;
        if (part.startsWith("{")) {
          const [text, reading] = part.slice(1, -1).split("|");
          return <ruby key={index}>{text}<rt>{reading}</rt></ruby>;
        }
        return part;
      })}
    </p>
  );
}

function shuffledChoiceIndices(count: number) {
  const order = Array.from({ length: count }, (_, index) => index);
  for (let index = order.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [order[index], order[other]] = [order[other], order[index]];
  }
  return order;
}

function QuestionCard({ entry, candidates, conjugation, verdict, onCheck, onNext, last }: {
  entry: Exercise;
  candidates: JapaneseInputCandidate[];
  conjugation: ConjugationInput;
  verdict?: boolean[];
  onCheck: (verdict: boolean[]) => void;
  onNext: () => void;
  last: boolean;
}) {
  const { question, section } = entry;
  const { image } = question;
  const [answers, setAnswers] = useState(() => {
    if (question.type === "choice" || question.type === "conjugation") return [""];
    const blanks = question.type === "grammar" ? question.blanks : question.answers;
    return blanks.map(() => "");
  });
  const [choiceOrder, setChoiceOrder] = useState<number[]>([]);
  const card = useRef<HTMLElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const nextButton = useRef<HTMLButtonElement>(null);
  const targets = textbookTargets(question.prompt);
  const choiceCount = question.type === "choice" ? question.choices.length : 0;

  useEffect(() => {
    if (!choiceCount) return;
    // Assign the order in the browser so the first server render can hydrate consistently.
    const frame = requestAnimationFrame(() => {
      const order = shuffledChoiceIndices(choiceCount);
      setChoiceOrder(order);
      setAnswers([String(order[0])]);
    });
    return () => cancelAnimationFrame(frame);
  }, [choiceCount]);

  useEffect(() => {
    if (verdict) {
      nextButton.current?.focus();
      return;
    }
    if (question.type === "grammar") {
      card.current?.focus({ preventScroll: true });
      if (card.current && card.current.getBoundingClientRect().top < 0) window.scrollTo({ top: 0, behavior: "instant" });
      return;
    }
    form.current?.querySelector<HTMLElement>("input, [role='combobox']")?.focus();
  }, [choiceOrder, question.type, verdict]);

  function check(values: string[]) {
    if (verdict || values.some((answer) => !answer.trim())) return;
    onCheck(gradeTextbookQuestion(question, values));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    check(answers);
  }

  function setAnswer(index: number, value: string) {
    setAnswers((previous) => previous.map((answer, position) => position === index ? value : answer));
  }

  const correct = verdict?.every(Boolean);
  return (
    <section ref={card} tabIndex={question.type === "grammar" ? -1 : undefined}
      className="study-card-stage textbook-card" aria-labelledby="textbook-question-heading">
      <div className="study-context"><span>PAGE {section.page}</span><span>QUESTION {section.questions.indexOf(question) + 1} / {section.questions.length}</span></div>
      <div className="study-prompt textbook-prompt">
        {image && <Image src={image.src} alt={image.alt} width={image.width} height={image.height}
          className={question.type === "grammar" ? "textbook-illustration textbook-panel" : "textbook-illustration"}
          sizes={question.type === "grammar" ? "(max-width: 320px) 80vw, 260px" : "(max-width: 480px) 80vw, 340px"} />}
        {question.cue && <p className="textbook-cue">{question.cue}</p>}
        <TextbookPrompt prompt={question.prompt} singleWord={question.type === "conjugation"} />
        <h1 id="textbook-question-heading" className="prompt-meaning">{section.title}</h1>
        <p className="textbook-instruction">{section.instruction}</p>
      </div>
      <form ref={form} className="answer-form quiz-answer-area textbook-form" onSubmit={submit}>
        {question.type === "choice" ? (
          <fieldset className="quiz-direction-options textbook-choices" disabled={Boolean(verdict)}>
            <legend className="textbook-sr-only">Answer choices</legend>
            {choiceOrder.map((index) => {
              const choice = question.choices[index];
              const selected = answers[0] === String(index);
              const status = verdict && (index === question.correctIndex ? "correct" : selected ? "incorrect" : undefined);
              return (
                <label className={`quiz-direction-choice textbook-choice${status === "correct" ? " feedback-correct" : status === "incorrect" ? " feedback-wrong" : ""}`} key={choice}>
                  <input type="radio" name={question.id} checked={selected} onChange={() => setAnswers([String(index)])}
                    onKeyDown={(event) => {
                      if (event.key !== "Enter") return;
                      event.preventDefault();
                      const value = [String(index)];
                      setAnswers(value);
                      check(value);
                    }} />
                  <span lang={/\p{Script=Han}|\p{Script=Hiragana}|\p{Script=Katakana}/u.test(choice) ? "ja" : "en"}>{choice}</span>
                  {status && <small>{status === "correct" ? "Correct answer" : "Your answer"}</small>}
                </label>
              );
            })}
          </fieldset>
        ) : question.type === "word-bank" ? (
          <fieldset className="textbook-word-bank">
            <legend className="textbook-sr-only">Word bank</legend>
            <ul lang="ja" aria-label="Available words">
              {question.choices.map((word) => <li key={word}>{word}</li>)}
            </ul>
            <div className="textbook-fields">
              {question.answers.map((expected, index) => (
                <AnswerSelect key={index} id={`${question.id}-answer-${index}`} label={`Blank ${index + 1}`}
                  answer={answers[index]} onChange={(value) => setAnswer(index, value)} options={question.choices}
                  placeholder="Choose a word" correct={verdict?.[index]} expected={expected} />
              ))}
            </div>
          </fieldset>
        ) : question.type === "conjugation" ? (
          <AnswerField id={`${question.id}-answer`} label="て-form" type="grammar" answer={answers[0]} conjugation={conjugation}
            onChange={(value) => setAnswer(0, value)} expected={question.answers[0]} candidates={candidates} correct={verdict?.[0]} />
        ) : question.type === "grammar" ? (
          <div className="textbook-fields">
            {question.blanks.map((blank, index) => {
              const field = {
                id: `${question.id}-answer-${index}`,
                label: `Blank ${index + 1}`,
                answer: answers[index],
                onChange: (value: string) => setAnswer(index, value),
                correct: verdict?.[index],
                expected: blank.answers[0],
              };
              return blank.choices
                ? <AnswerSelect key={index} {...field} options={blank.choices} />
                : <AnswerField key={index} {...field} type="grammar" candidates={candidates} />;
            })}
          </div>
        ) : (
          <div className="textbook-fields">
            {question.answers.map((accepted, index) => (
              <AnswerField key={index} id={`${question.id}-answer-${index}`} type={question.type}
                label={question.type === "meaning" ? "English meaning" : `${index + 1}. ${targets[index]}`}
                answer={answers[index]} onChange={(value) => setAnswer(index, value)}
                candidates={candidates} correct={verdict?.[index]} expected={accepted[0]} />
            ))}
          </div>
        )}
        {verdict ? (
          <div className={`quiz-feedback ${correct ? "feedback-correct" : "feedback-wrong"}`}>
            <div><strong role="status">{correct ? "Correct." : "Review the highlighted answers."}</strong><span>{correctAnswerText(question)}</span></div>
            <button type="button" ref={nextButton} onClick={onNext}>{last ? "See results" : "Continue"} <ArrowRight size={15} /></button>
          </div>
        ) : (
          <button type="submit" className="button button-dark check-button" disabled={answers.some((answer) => !answer.trim())}>Check answer <ArrowRight size={15} /></button>
        )}
      </form>
    </section>
  );
}

type AnswerControlProps = {
  id: string;
  label: string;
  answer: string;
  onChange: (answer: string) => void;
  correct?: boolean;
  expected: string;
};

function AnswerSelect({ id, label, answer, onChange, options, correct, expected, placeholder = "Choose an answer" }: AnswerControlProps & {
  options: string[];
  placeholder?: string;
}) {
  const optionLabel = (option: string) => option === "×" ? "× (no particle)" : option;
  const labelId = `${id}-label`;

  return (
    <div className="textbook-field">
      <label id={labelId} htmlFor={id} lang="en">{label}</label>
      <QuizDropdown id={id} labelId={labelId} value={answer} placeholder={placeholder} onChange={onChange} correct={correct}
        options={options.map((value) => ({ value, label: optionLabel(value), lang: value === "×" ? "en" : "ja" }))} />
      <AnswerFeedback correct={correct} expected={optionLabel(expected)} language={expected === "×" ? "en" : "ja"} />
    </div>
  );
}

function AnswerField({ id, type, label, answer, onChange, candidates, correct, expected, conjugation }: AnswerControlProps & {
  type: "meaning" | "reading" | "kanji" | "grammar";
  candidates: JapaneseInputCandidate[];
  conjugation?: ConjugationInput;
}) {
  const [fieldFocused, setFieldFocused] = useState(false);
  const composing = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const checked = correct !== undefined;
  const kanjiMode = conjugation?.mode === "kanji";
  const conjugationCandidates = conjugation?.candidates;
  const findKanji = useCallback((reading: string) => conjugationCandidates?.get(normalizeReading(reading)) ?? [], [conjugationCandidates]);
  const findReadings = useCallback((text: string) => {
    const options = conjugationCandidates?.values();
    return options ? Array.from(options).flatMap((candidates) => candidates.filter(({ japanese }) => japanese === text).map(({ reading }) => reading)) : [];
  }, [conjugationCandidates]);
  const japaneseInput = useJapaneseAnswerInput({
    input, value: answer, questionId: id, mode: conjugation?.mode ?? "hiragana", enabled: !!conjugation && !checked,
    onModeChange: (mode) => conjugation?.onModeChange(mode), onChange, findKanji, findReadings,
  });
  const popupId = `${id}-suggestions`;
  const combobox = kanjiMode || japaneseInput.isOpen;
  const query = type === "kanji" && fieldFocused && !checked ? normalizeReading(answer) : "";
  const suggestions = query && !/\p{Script=Han}/u.test(query) ? candidates
    .filter(({ readings }) => readings.some((reading) => reading.startsWith(query)))
    .sort((a, b) => Number(!a.readings.includes(query)) - Number(!b.readings.includes(query)))
    .slice(0, 8) : [];

  function update(element: HTMLInputElement) {
    if (type === "meaning" || composing.current) {
      onChange(element.value);
      return;
    }
    const start = convertJapaneseInput(element.value.slice(0, element.selectionStart ?? element.value.length), "hiragana").length;
    const end = convertJapaneseInput(element.value.slice(0, element.selectionEnd ?? element.value.length), "hiragana").length;
    onChange(convertJapaneseInput(element.value, "hiragana"));
    requestAnimationFrame(() => input.current?.setSelectionRange(start, end));
  }

  return (
    <div className={type === "kanji" ? "textbook-field textbook-kanji-field" : "textbook-field"}
      onFocus={() => setFieldFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFieldFocused(false);
      }}>
      <label htmlFor={id} lang={type === "meaning" || type === "grammar" ? "en" : "ja"}>{label}</label>
      <div className={`answer-input-wrap${checked ? correct ? " input-correct" : " input-wrong" : ""}`}>
        <input id={id} ref={input} value={answer} readOnly={checked} lang={type === "meaning" ? "en" : "ja"}
          role={combobox ? "combobox" : undefined} aria-autocomplete={combobox ? "list" : undefined}
          aria-expanded={combobox ? japaneseInput.isOpen : undefined} aria-controls={japaneseInput.isOpen ? popupId : undefined}
          aria-activedescendant={japaneseInput.isOpen && japaneseInput.activeIndex >= 0 ? `${popupId}-${japaneseInput.activeIndex}` : undefined}
          spellCheck={false} autoCapitalize="off" autoComplete="off"
          placeholder={kanjiMode ? "Type in kana, romaji, or kanji" : type === "meaning" ? "Type the meaning" : type === "reading" ? "Type the reading" : type === "grammar" ? "Type the answer" : "Type kanji or its reading"}
          onCompositionStart={conjugation ? japaneseInput.onCompositionStart : () => { composing.current = true; }}
          onCompositionEnd={conjugation ? japaneseInput.onCompositionEnd : (event) => { composing.current = false; update(event.currentTarget); }}
          onBlur={conjugation ? japaneseInput.onBlur : undefined}
          onKeyDown={conjugation ? japaneseInput.onKeyDown : (event) => {
            if (event.key === "Enter" && (composing.current || event.nativeEvent.isComposing)) event.preventDefault();
          }}
          onChange={conjugation ? japaneseInput.onChange : (event) => update(event.currentTarget)} />
      </div>
      {japaneseInput.isOpen && (
        <KanjiSuggestions id={popupId} candidates={japaneseInput.candidates} activeIndex={japaneseInput.activeIndex} onSelect={japaneseInput.choose}
          tabIndex={-1} label={japaneseInput.readingPicker ? "Kana readings" : undefined} showReading={!japaneseInput.readingPicker}
          emptyMessage={japaneseInput.readingPicker ? "No known reading for this selection." : "No matching kanji for this selection."} />
      )}
      {conjugation && (
        <JapaneseInputModes modes={["hiragana", "katakana", "kanji"]} value={conjugation.mode} disabled={checked}
          onChange={japaneseInput.switchMode} onPointerDown={japaneseInput.rememberSelection} />
      )}
      {suggestions.length > 0 && (
        <div className="textbook-candidates" role="group" aria-label="Kanji suggestions">
          {suggestions.map(({ japanese }) => (
            <button type="button" key={japanese} lang="ja" onClick={() => { onChange(japanese); input.current?.focus(); }}>{japanese}</button>
          ))}
        </div>
      )}
      <AnswerFeedback correct={correct} expected={expected} language={type === "meaning" ? "en" : "ja"} />
    </div>
  );
}

function AnswerFeedback({ correct, expected, language = "ja" }: { correct?: boolean; expected: string; language?: "en" | "ja" }) {
  if (correct === undefined) return null;
  return <small className={`textbook-field-feedback ${correct ? "is-correct" : "is-incorrect"}`}>{correct ? "Correct" : <>Expected <strong lang={language}>{expected}</strong></>}</small>;
}
