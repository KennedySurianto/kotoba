import { notFound, redirect } from "next/navigation";
import { StudySession } from "@/components/study/study-session";
import { TextbookQuiz } from "@/components/study/textbook-quiz";
import { getChapters } from "@/lib/chapters/loader";
import { japaneseInputCandidates, studyItems } from "@/lib/study/types";

export async function generateStaticParams() {
  const chapters = await getChapters();
  return chapters.flatMap((chapter) => ["vocabulary", "kanji"].flatMap((subject) => {
    const modes = ["learn", "flashcards", "quiz"];
    if (subject === "kanji" && chapter.textbookQuiz) modes.push("textbook-quiz");
    if (subject === "vocabulary" && chapter.kotobaNottoQuiz) modes.push("kotoba-notto-quiz");
    if (subject === "vocabulary" && chapter.bunpouNottoQuiz) modes.push("bunpou-notto-quiz");
    if (subject === "vocabulary" && chapter.teFormQuiz) modes.push("te-form-quiz");
    return modes.map((mode) => ({ chapterId: chapter.id, subject, mode }));
  }));
}
export const dynamicParams = false;

export default async function StudyPage({ params }: { params: Promise<{ chapterId: string; subject: string; mode: string }> }) {
  const { chapterId, subject, mode } = await params;
  if (subject !== "vocabulary" && subject !== "kanji") notFound();
  const chapters = await getChapters();
  const chapter = chapters.find((item) => item.id === chapterId);
  if (!chapter) notFound();
  if (mode === "textbook-quiz") {
    if (subject !== "kanji" || !chapter.textbookQuiz) notFound();
    return <TextbookQuiz chapterId={chapterId} subject={subject} title="Textbook Quiz" sections={chapter.textbookQuiz} japaneseCandidates={japaneseInputCandidates(chapters)} />;
  }
  if (mode === "kotoba-notto-quiz") {
    if (subject !== "vocabulary" || !chapter.kotobaNottoQuiz) notFound();
    return <TextbookQuiz chapterId={chapterId} subject={subject} title="Kotoba Notto Quiz" sections={chapter.kotobaNottoQuiz} japaneseCandidates={japaneseInputCandidates(chapters)} />;
  }
  if (mode === "bunpou-notto-quiz") {
    if (subject !== "vocabulary" || !chapter.bunpouNottoQuiz) notFound();
    return <TextbookQuiz chapterId={chapterId} subject={subject} title="Bunpou Notto Quiz" sections={chapter.bunpouNottoQuiz} japaneseCandidates={japaneseInputCandidates(chapters)} />;
  }
  if (mode === "te-form-quiz") {
    if (subject !== "vocabulary" || !chapter.teFormQuiz) notFound();
    return <TextbookQuiz chapterId={chapterId} subject={subject} title="て-form Quiz" sections={chapter.teFormQuiz}
      japaneseCandidates={[]} reviewId={mode} backToChapter />;
  }
  if (mode !== "learn" && mode !== "flashcards" && mode !== "quiz") notFound();
  if (subject === "kanji" && chapter.kanji.length === 0) redirect(`/chapter/${chapter.id}`);
  return <StudySession chapterId={chapter.id} chapterTitle={chapter.title} subject={subject} mode={mode} initialItems={studyItems(chapter, subject)} japaneseCandidates={japaneseInputCandidates(chapters)} />;
}
