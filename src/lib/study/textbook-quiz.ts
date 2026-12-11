import { toHiragana } from "wanakana";
import type { TextbookQuestion } from "../chapters/textbook-quiz-schema";
import { matchesMeaning, matchesReading, normalizeReading } from "../japanese";

export function buildConjugationKanjiIndex(questions: readonly TextbookQuestion[]) {
  const index = new Map<string, { japanese: string; reading: string }[]>();

  for (const question of questions) {
    if (question.type !== "conjugation") continue;
    const readings = question.answers.filter((answer) => /^[\p{Script=Hiragana}\p{Script=Katakana}ー]+$/u.test(answer));
    const spellings = question.answers.filter((answer) => /\p{Script=Han}/u.test(answer));
    if (spellings.length === 0) continue;

    for (const answer of readings) {
      const reading = normalizeReading(answer);
      const options = index.get(reading) ?? [];
      for (const japanese of spellings) {
        if (!options.some((option) => option.japanese === japanese)) options.push({ japanese, reading });
      }
      index.set(reading, options);
    }
  }

  return index;
}

export function textbookTargets(prompt: string) {
  return Array.from(prompt.matchAll(/【([^】]+)】/gu), (match) => match[1]);
}

export function gradeTextbookQuestion(question: TextbookQuestion, answers: string[]) {
  if (question.type === "choice") return [answers[0] === String(question.correctIndex)];
  if (question.type === "word-bank") return question.answers.map((expected, index) => answers[index] === expected);
  if (question.type === "conjugation") {
    const answer = normalizeGrammarAnswer(answers[0] ?? "");
    return [answer.length > 0 && question.answers.some((accepted) => normalizeGrammarAnswer(accepted) === answer)];
  }
  if (question.type === "grammar") {
    return question.blanks.map((blank, index) => {
      const answer = answers[index] ?? "";
      if (blank.choices) return blank.answers.includes(answer);
      const normalized = normalizeGrammarAnswer(answer);
      return normalized.length > 0 && blank.answers.some((accepted) => normalizeGrammarAnswer(accepted) === normalized);
    });
  }

  return question.answers.map((accepted, index) => {
    const answer = answers[index] ?? "";
    if (question.type === "meaning") return matchesMeaning(answer, accepted);
    if (question.type === "reading") return matchesReading(answer, accepted);
    return accepted.some((value) => answer.normalize("NFKC").trim() === value.normalize("NFKC"));
  });
}

function normalizeGrammarAnswer(value: string) {
  const text = value.normalize("NFKC").replace(/[\s、。,.!?…]/gu, "").replace(/-/g, "ー");
  return toHiragana(text, { convertLongVowelMark: false });
}
