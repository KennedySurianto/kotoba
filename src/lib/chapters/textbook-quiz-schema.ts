import { z } from "zod";

const text = z.string().min(1);
const positiveInteger = z.number().int().positive();
const base = z.object({
  id: text,
  prompt: text,
  cue: text.optional(),
  image: z.object({
    src: z.string().startsWith("/textbook/"),
    alt: text,
    width: positiveInteger,
    height: positiveInteger,
  }).optional(),
});
const choices = z.array(text).min(2).refine((items) => new Set(items).size === items.length, "Choices must be unique.");
const acceptedAnswers = z.array(text).min(1);
const answers = z.array(acceptedAnswers).min(1);
const grammarBlank = z.object({ answers: acceptedAnswers, choices: choices.optional() }).refine(
  (blank) => !blank.choices || blank.answers.every((answer) => blank.choices?.includes(answer)),
  "Selectable answers must come from this blank's choices.",
);

const question = z.discriminatedUnion("type", [
  base.extend({ type: z.literal("choice"), choices, correctIndex: z.number().int().nonnegative() }),
  base.extend({ type: z.literal("word-bank"), choices, answers: z.array(text).min(1) }),
  base.extend({ type: z.literal("grammar"), blanks: z.array(grammarBlank).min(1) }),
  base.extend({ type: z.literal("conjugation"), answers: acceptedAnswers }),
  base.extend({ type: z.literal("meaning"), answers }),
  base.extend({ type: z.literal("reading"), answers }),
  base.extend({ type: z.literal("kanji"), answers, readings: z.array(z.array(text).min(1)).min(1) }),
]).refine((item) => {
  if (item.type === "choice") return item.correctIndex < item.choices.length;
  if (item.type === "meaning") return item.answers.length === 1;
  if (item.type === "conjugation") return true;
  const targetCount = Array.from(item.prompt.matchAll(/【[^】]+】/gu)).length;
  if (item.type === "grammar") return item.blanks.length === targetCount;
  if (item.answers.length !== targetCount) return false;
  if (item.type === "word-bank") return item.answers.every((answer) => item.choices.includes(answer));
  return item.type !== "kanji" || item.readings.length === item.answers.length;
}, "Exercise answers must match the choices or answer blanks.");

export const TextbookQuizSchema = z.array(z.object({
  id: text,
  page: positiveInteger,
  title: text,
  instruction: text,
  questions: z.array(question).min(1),
})).min(1).refine((sections) => {
  const questionIds = sections.flatMap((section) => section.questions.map((item) => item.id));
  return new Set(sections.map((section) => section.id)).size === sections.length &&
    new Set(questionIds).size === questionIds.length;
}, "Textbook Quiz section and question IDs must be unique.");

export type TextbookQuestion = z.infer<typeof question>;
export type TextbookSection = z.infer<typeof TextbookQuizSchema>[number];
