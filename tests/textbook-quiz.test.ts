import { expect, test } from "@playwright/test";
import chapter06 from "../chapters/06.json";
import chapter07 from "../chapters/07.json";
import { ChapterSchema } from "../src/lib/chapters/schema";
import { convertJapaneseInput } from "../src/lib/japanese/input";
import { smartShuffleItems } from "../src/lib/study/smart-shuffle";
import { buildConjugationKanjiIndex, gradeTextbookQuestion } from "../src/lib/study/textbook-quiz";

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

test("Chapter 07 includes all worksheet groups and checks て-form spelling", () => {
  const chapter = ChapterSchema.parse(chapter07);
  const sections = chapter.teFormQuiz ?? [];
  expect(chapter.vocabulary).toHaveLength(74);
  expect(sections.map((section) => section.questions.length)).toEqual([23, 17, 5]);
  const questions = sections.flatMap((section) => section.questions);
  const kanaOnlyQuestions = [];
  for (const question of questions) {
    if (question.type !== "conjugation") throw new Error(`Unexpected question type in ${question.id}`);
    expect(question.answers.some((answer) => /^[\p{Script=Hiragana}ー]+$/u.test(answer)), question.id).toBe(true);
    if (!question.answers.some((answer) => /\p{Script=Han}/u.test(answer))) kanaOnlyQuestions.push(question.id);
    for (const answer of question.answers) {
      for (const mode of ["hiragana", "katakana", "kanji"] as const) {
        expect(gradeTextbookQuestion(question, [convertJapaneseInput(answer, mode)]), `${question.id}: ${answer} (${mode})`).toEqual([true]);
      }
    }
  }
  expect(kanaOnlyQuestions).toEqual(["te-form-3-01", "te-form-3-04"]);

  for (const [prompt, correct, incorrect] of [
    ["{行|い}きます", ["行って", "いって", "itte"], "いきて"],
    ["{泳|およ}ぎます", ["泳いで", "およいで", "oyoide"], "およいて"],
    ["{起|お}きます", ["起きて", "おきて", "okite"], "おいて"],
    ["{来|き}ます", ["来て", "きて", "kite"], "きって"],
    ["コピーします", ["コピーして", "こぴーして", "kopi-shite"], "コピーしている"],
  ] as const) {
    const question = questions.find((item) => item.prompt === prompt);
    if (!question) throw new Error(`Conjugation question is missing for ${prompt}`);
    for (const answer of correct) expect(gradeTextbookQuestion(question, [answer])).toEqual([true]);
    expect(gradeTextbookQuestion(question, [incorrect])).toEqual([false]);
    expect(gradeTextbookQuestion(question, [""])).toEqual([false]);
  }
});

test("looks up kanji candidates by a complete て-form reading without merging homophones in grading", () => {
  const sections = ChapterSchema.parse(chapter07).teFormQuiz ?? [];
  const questions = sections.flatMap((section) => section.questions);
  const candidates = buildConjugationKanjiIndex(questions);
  expect(candidates.get("かい")).toBeUndefined();
  expect(candidates.get("かいて")).toEqual([{ japanese: "書いて", reading: "かいて" }]);
  expect(candidates.get("よんで")).toEqual([{ japanese: "読んで", reading: "よんで" }, { japanese: "呼んで", reading: "よんで" }]);
  expect(candidates.get("して")).toBeUndefined();
  expect(candidates.get("こぴーして")).toBeUndefined();

  const read = questions.find((question) => question.id === "te-form-1-08");
  if (!read) throw new Error("The question for 読みます is missing.");
  expect(gradeTextbookQuestion(read, ["呼んで"])).toEqual([false]);
});

test("Smart Shuffle puts missed and due questions ahead of new ones", () => {
  const questions = ["unseen", "missed", "due"];
  const previousAnswer = { difficult: false, mastered: false, lastStudied: null, streak: 0 };
  const order = smartShuffleItems(questions, {
    missed: { ...previousAnswer, correct: 0, incorrect: 1, nextReview: null },
    due: { ...previousAnswer, correct: 1, incorrect: 0, nextReview: "2000-01-01" },
  }, (question) => question);

  expect(order).toEqual(["missed", "due", "unseen"]);
  expect(questions).toEqual(["unseen", "missed", "due"]);
});
