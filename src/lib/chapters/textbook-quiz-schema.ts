import { z } from "zod";

const text = z.string().min(1);
const base = z.object({ id: text, prompt: text });
const answers = z.array(z.array(text).min(1)).min(1);

const question = z.discriminatedUnion("type", [
  base.extend({ type: z.literal("choice"), choices: z.array(text).min(2), correctIndex: z.number().int().nonnegative() }),
  base.extend({ type: z.literal("meaning"), answers }),
  base.extend({ type: z.literal("reading"), answers }),
  base.extend({ type: z.literal("kanji"), answers, readings: z.array(z.array(text).min(1)).min(1) }),
]).refine((item) => {
  if (item.type === "choice") return item.correctIndex < item.choices.length && new Set(item.choices).size === item.choices.length;
  if (item.type === "meaning") return item.answers.length === 1;
  if (item.answers.length !== Array.from(item.prompt.matchAll(/【[^】]+】/gu)).length) return false;
  return item.type !== "kanji" || item.readings.length === item.answers.length;
}, "Exercise answers must match the choices or answer blanks.");

export const TextbookQuizSchema = z.array(z.object({
  id: text,
  page: z.number().int().positive(),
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
