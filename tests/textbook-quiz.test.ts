import { expect, test } from "@playwright/test";
import chapter06 from "../chapters/06.json";
import { ChapterSchema } from "../src/lib/chapters/schema";
import { convertJapaneseInput } from "../src/lib/japanese/input";
import { gradeTextbookQuestion } from "../src/lib/study/textbook-quiz";

test("accepts the picture answer with its long vowel mark in kana and romaji", () => {
  const sections = ChapterSchema.parse(chapter06).kotobaNottoQuiz;
  const question = sections?.flatMap((section) => section.questions).find(({ id }) => id === "p22-pictures-4");
  if (!question) throw new Error("The ramen picture question is missing.");

  for (const answer of ["ラーメン", "らーめん", "ra-men"]) {
    expect(gradeTextbookQuestion(question, [convertJapaneseInput(answer, "hiragana")])).toEqual([true]);
  }
  expect(gradeTextbookQuestion(question, [convertJapaneseInput("ramen", "hiragana")])).toEqual([false]);
});
