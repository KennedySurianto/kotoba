import type { TextbookQuestion } from "../chapters/textbook-quiz-schema";
import { matchesMeaning, matchesReading } from "../japanese";

export function textbookTargets(prompt: string) {
  return Array.from(prompt.matchAll(/【([^】]+)】/gu), (match) => match[1]);
}

export function gradeTextbookQuestion(question: TextbookQuestion, answers: string[]) {
  if (question.type === "choice") return [answers[0] === String(question.correctIndex)];
  if (question.type === "word-bank") return question.answers.map((expected, index) => answers[index] === expected);

  return question.answers.map((accepted, index) => {
    const answer = answers[index] ?? "";
    if (question.type === "meaning") return matchesMeaning(answer, accepted);
    if (question.type === "reading") return matchesReading(answer, accepted);
    return accepted.some((value) => answer.normalize("NFKC").trim() === value.normalize("NFKC"));
  });
}
