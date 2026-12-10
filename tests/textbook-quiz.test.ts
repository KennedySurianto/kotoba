import { expect, test } from "@playwright/test";
import chapter06 from "../chapters/06.json";
import { ChapterSchema } from "../src/lib/chapters/schema";
import { convertJapaneseInput } from "../src/lib/japanese/input";
import { gradeTextbookQuestion } from "../src/lib/study/textbook-quiz";

function findGrammarQuestion(id: string) {
  const sections = ChapterSchema.parse(chapter06).bunpouNottoQuiz;
  const question = sections?.flatMap((section) => section.questions).find((item) => item.id === id);
  if (question?.type !== "grammar") throw new Error(`Grammar question ${id} is missing.`);
  return question;
}

test("accepts the picture answer with its long vowel mark in kana and romaji", () => {
  const sections = ChapterSchema.parse(chapter06).kotobaNottoQuiz;
  const question = sections?.flatMap((section) => section.questions).find(({ id }) => id === "p22-pictures-4");
  if (!question) throw new Error("The ramen picture question is missing.");

  for (const answer of ["ラーメン", "らーめん", "ra-men"]) {
    expect(gradeTextbookQuestion(question, [convertJapaneseInput(answer, "hiragana")])).toEqual([true]);
  }
  expect(gradeTextbookQuestion(question, [convertJapaneseInput("ramen", "hiragana")])).toEqual([false]);
});

test("grades each particle blank independently and treats × as an explicit answer", () => {
  const question = findGrammarQuestion("p35-3");
  expect(gradeTextbookQuestion(question, ["が", "×"])).toEqual([true, true]);
  expect(gradeTextbookQuestion(question, ["が", "が"])).toEqual([true, false]);
  expect(gradeTextbookQuestion(question, ["が"])).toEqual([true, false]);
});

test("accepts kana, kanji, and romaji phrases while checking the verb form", () => {
  const question = findGrammarQuestion("p36-1-1");
  const convertedAnswers = ["nomi ni ikimasen ka?", "arubaito ga arimasu kara"].map((answer) => convertJapaneseInput(answer, "hiragana"));
  expect(gradeTextbookQuestion(question, convertedAnswers)).toEqual([true, true]);
  expect(gradeTextbookQuestion(question, ["飲みに行きませんか", "アルバイトがありますから"])).toEqual([true, true]);
  expect(gradeTextbookQuestion(question, ["飲みに行きますか", "あるばいとがありますから"])).toEqual([false, true]);
});
